import { accessSync, constants, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import {
  backupName,
  backupWarning,
  isDailyDue,
  isPartialName,
  labelOf,
  MESSAGES,
  namesToDelete,
  parseBackupName,
  sortNewestFirst,
  weeklyNames,
  type BackupFailure,
  type BackupKind,
  type BackupLabel,
  type BackupWarning,
  type ParsedName,
} from "../backups.rules"
import { countsOf, describeFailure, inspectBackupFile, prepareRestore, writeBackupFile, type Counts, type Inspection } from "./backup-file"
import type { Database } from "./database"
import { currentOperation, holdImages, lockWrites, tryBegin } from "./maintenance"
import { commitRestore, discardRestore, restoreStagingDir } from "./restore-swap"

/** Backup and restore of the whole state (PROJ-7). Route handlers pass the live context. */

export type BackupContext = {
  dataDir: string
  backupDir: string
  /** False: the folder lies inside the data folder (AC-7 hint). */
  backupDirConfigured: boolean
  db(): Database
  closeDb(): void
  /** Removes image files without a database entry (after a backup released them). */
  sweepImages(): void
  now(): Date
}

export type BackupEntry = {
  name: string
  kind: BackupKind
  label: BackupLabel
  createdAt: string
  size: number
  usable: boolean
  reason?: string
}

export type Outcome<T> = { ok: true; value: T } | { ok: false; status: number; error: string }

const busyMessage = () => (currentOperation() === "restore" ? MESSAGES.restoreRunning : MESSAGES.backupRunning)

// ---------------------------------------------------------------------------------------------
// State of the last failure (AC-11), next to the database, untouched by a restore.

const stateFile = (ctx: BackupContext) => join(ctx.dataDir, "backup-state.json")

export function readLastFailure(ctx: BackupContext): BackupFailure | null {
  try {
    const raw = JSON.parse(readFileSync(stateFile(ctx), "utf8")) as { lastFailure?: BackupFailure | null }
    const f = raw.lastFailure
    if (f && typeof f.at === "string" && typeof f.reason === "string" && typeof f.kind === "string") return f
  } catch {
    // no file yet or unreadable: nothing failed that we know of
  }
  return null
}

function writeLastFailure(ctx: BackupContext, failure: BackupFailure | null) {
  try {
    mkdirSync(ctx.dataDir, { recursive: true })
    writeFileSync(stateFile(ctx), JSON.stringify({ lastFailure: failure }, null, 2))
  } catch {
    // A full disk must not hide the original error.
  }
}

// ---------------------------------------------------------------------------------------------
// The folder

function ownFiles(ctx: BackupContext): ParsedName[] {
  // Only regular files: a folder that happens to carry a backup name is not ours to touch (EC-7).
  return readdirSync(ctx.backupDir, { withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => parseBackupName(entry.name))
    .filter((b): b is ParsedName => b !== null)
}

const quickCache = new Map<string, { size: number; mtimeMs: number; result: Inspection }>()

function quickCheck(path: string, size: number, mtimeMs: number): Inspection {
  const known = quickCache.get(path)
  if (known && known.size === size && known.mtimeMs === mtimeMs) return known.result
  const result = inspectBackupFile(path, "quick")
  quickCache.set(path, { size, mtimeMs, result })
  return result
}

/** All backups in the folder, newest first (AC-8, AC-16), unusable ones marked (EC-1). */
export function listBackups(ctx: BackupContext): { backups: BackupEntry[]; folderError: string | null } {
  let files: ParsedName[]
  try {
    files = ownFiles(ctx)
  } catch (error) {
    const code = (error as { code?: string }).code
    if (code === "ENOENT" && !ctx.backupDirConfigured) return { backups: [], folderError: null }
    return { backups: [], folderError: describeFailure(error) }
  }
  const weekly = weeklyNames(files)
  const backups: BackupEntry[] = []
  for (const file of sortNewestFirst(files)) {
    const path = join(ctx.backupDir, file.name)
    let size = 0
    let check: Inspection
    try {
      const stat = statSync(path)
      if (!stat.isFile()) continue
      size = stat.size
      check = quickCheck(path, stat.size, stat.mtimeMs)
    } catch {
      continue
    }
    backups.push({
      name: file.name,
      kind: file.kind,
      label: labelOf(file, weekly),
      createdAt: file.createdAt.toISOString(),
      size,
      usable: check.usable,
      ...(check.usable ? {} : { reason: check.reason }),
    })
  }
  return { backups, folderError: null }
}

const hasProjects = (db: Database) =>
  Boolean(db.prepare("SELECT EXISTS (SELECT 1 FROM projects) AS any").get()!.any)

// ---------------------------------------------------------------------------------------------
// Backing up

/** Writes one backup and cleans up; the caller holds the operation lock. */
async function writeBackup(ctx: BackupContext, kind: BackupKind, keep?: string): Promise<BackupEntry> {
  const createdAt = ctx.now()
  const release = holdImages()
  try {
    if (!ctx.backupDirConfigured) mkdirSync(ctx.backupDir, { recursive: true })
    // Names the real reason (missing vs. not writable) before SQLite reports both alike (EC-5).
    accessSync(ctx.backupDir, constants.W_OK)
    // Leftovers of an interrupted backup of ours (EC-5); foreign files stay (EC-7).
    for (const entry of readdirSync(ctx.backupDir, { withFileTypes: true })) {
      if (entry.isFile() && isPartialName(entry.name)) rmSync(join(ctx.backupDir, entry.name), { force: true })
    }
    const name = backupName(kind, createdAt)
    const target = join(ctx.backupDir, name)
    await writeBackupFile({
      db: ctx.db(),
      screenshotsDir: join(/*turbopackIgnore: true*/ ctx.dataDir, "screenshots"),
      target,
      kind,
      createdAt,
    })
    writeLastFailure(ctx, null)
    cleanUp(ctx, keep)
    return {
      name,
      kind,
      label: labelOf(parseBackupName(name)!, weeklyNames(ownFiles(ctx))),
      createdAt: createdAt.toISOString(),
      size: statSync(target).size,
      usable: true,
    }
  } catch (error) {
    writeLastFailure(ctx, { at: ctx.now().toISOString(), kind, reason: describeFailure(error) })
    throw error
  } finally {
    release()
    try {
      // Image files deleted while the backup ran go now (PROJ-4 AC-13).
      ctx.sweepImages()
    } catch {
      // the next sweep catches up
    }
  }
}

/** AC-5, AC-6: only our own files are ever deleted (EC-7). */
function cleanUp(ctx: BackupContext, keep?: string) {
  for (const name of namesToDelete(ownFiles(ctx))) {
    // The backup about to be restored must survive the safety backup's clean-up (AC-14, AC-16).
    if (name === keep) continue
    rmSync(join(ctx.backupDir, name), { force: true })
    quickCache.delete(join(ctx.backupDir, name))
  }
}

/** "Back up now" (AC-3) and the daily backup (AC-1). */
export async function backUp(ctx: BackupContext, kind: "daily" | "manual"): Promise<Outcome<BackupEntry>> {
  const end = tryBegin("backup")
  if (!end) return { ok: false, status: 409, error: busyMessage() }
  try {
    return { ok: true, value: await writeBackup(ctx, kind) }
  } catch (error) {
    return { ok: false, status: 500, error: `The backup failed: ${describeFailure(error)}` }
  } finally {
    end()
  }
}

// ---------------------------------------------------------------------------------------------
// Overview before restoring (AC-12)

export type RestorePreview = {
  name: string
  createdAt: string
  label: BackupLabel
  usable: boolean
  reason?: string
  backup: Counts | null
  current: Counts
}

function findBackup(ctx: BackupContext, name: string): { parsed: ParsedName; path: string } | null {
  const parsed = parseBackupName(name)
  if (!parsed) return null
  const path = join(ctx.backupDir, parsed.name)
  try {
    if (!statSync(path).isFile()) return null
  } catch {
    return null
  }
  return { parsed, path }
}

export function previewRestore(ctx: BackupContext, name: string): Outcome<RestorePreview> {
  const found = findBackup(ctx, name)
  if (!found) return { ok: false, status: 404, error: MESSAGES.notFound }
  const check = inspectBackupFile(found.path, "full")
  let weekly = new Set<string>()
  try {
    weekly = weeklyNames(ownFiles(ctx))
  } catch {
    // label falls back to the kind
  }
  return {
    ok: true,
    value: {
      name: found.parsed.name,
      createdAt: check.usable ? check.meta.createdAt : found.parsed.createdAt.toISOString(),
      label: labelOf(found.parsed, weekly),
      usable: check.usable,
      ...(check.usable ? {} : { reason: check.reason }),
      backup: check.usable ? check.counts : null,
      current: countsOf(ctx.db()),
    },
  }
}

/** A usable backup file for download (AC-10), or null. */
export function backupForDownload(ctx: BackupContext, name: string): { path: string; name: string; size: number } | null {
  const found = findBackup(ctx, name)
  if (!found) return null
  const stat = statSync(found.path)
  if (!quickCheck(found.path, stat.size, stat.mtimeMs).usable) return null
  return { path: found.path, name: found.parsed.name, size: stat.size }
}

// ---------------------------------------------------------------------------------------------
// Restoring (AC-13 to AC-15, EC-2, EC-3, EC-6)

export async function restore(
  ctx: BackupContext,
  name: string,
): Promise<Outcome<{ restored: string; safetyBackup: string }>> {
  if (!parseBackupName(name)) return { ok: false, status: 404, error: MESSAGES.notFound }
  const end = tryBegin("restore")
  if (!end) return { ok: false, status: 409, error: busyMessage() }
  let unlock = lockWrites(ctx.db())
  try {
    const found = findBackup(ctx, name)
    if (!found) return { ok: false, status: 404, error: MESSAGES.notFound }
    const check = inspectBackupFile(found.path, "full")
    if (!check.usable) return { ok: false, status: 422, error: check.reason }

    let safety: BackupEntry
    try {
      safety = await writeBackup(ctx, "pre-restore", found.parsed.name)
    } catch (error) {
      return {
        ok: false,
        status: 500,
        error: `The current state could not be backed up, so nothing was replaced. Reason: ${describeFailure(error)}`,
      }
    }

    try {
      await prepareRestore(found.path, restoreStagingDir(ctx.dataDir))
    } catch (error) {
      discardRestore(ctx.dataDir)
      return {
        ok: false,
        status: 500,
        error: `The backup could not be restored, nothing was replaced. Reason: ${describeFailure(error)}`,
      }
    }

    // From here on synchronous: no other request runs until the new state is open.
    unlock()
    unlock = () => {}
    ctx.closeDb()
    try {
      commitRestore(ctx.dataDir)
    } finally {
      // Opening completes an interrupted swap, if any (EC-2).
      ctx.db()
    }
    return { ok: true, value: { restored: found.parsed.name, safetyBackup: safety.name } }
  } catch (error) {
    return { ok: false, status: 500, error: `The restore failed: ${describeFailure(error)}` }
  } finally {
    unlock()
    end()
  }
}

// ---------------------------------------------------------------------------------------------
// Hint on every page (AC-11) and the daily schedule (AC-1, AC-2, EC-4)

export function warningOf(ctx: BackupContext): BackupWarning {
  const projects = hasProjects(ctx.db())
  let newest: Date | null = null
  try {
    newest = sortNewestFirst(ownFiles(ctx))[0]?.createdAt ?? null
  } catch (error) {
    const missing = (error as { code?: string }).code === "ENOENT" && !ctx.backupDirConfigured
    if (!missing && projects) return { reason: `The backup folder cannot be read: ${describeFailure(error)}` }
  }
  return backupWarning({ now: ctx.now(), hasProjects: projects, newestBackup: newest, lastFailure: readLastFailure(ctx) })
}

let lastFailedDaily: Date | null = null

/** One look of the scheduler: runs the daily backup when it is due. */
export async function dailyTick(ctx: BackupContext): Promise<"ran" | "failed" | "busy" | "not-due"> {
  if (currentOperation()) return "busy" // retried on the next tick (EC-4)
  let newestDaily: Date | null = null
  try {
    newestDaily = sortNewestFirst(ownFiles(ctx).filter((b) => b.kind === "daily"))[0]?.createdAt ?? null
  } catch {
    // folder missing: the backup itself reports why
  }
  const due = isDailyDue({
    now: ctx.now(),
    hasProjects: hasProjects(ctx.db()),
    newestDaily,
    lastFailedDailyAttempt: lastFailedDaily,
  })
  if (!due) return "not-due"
  const result = await backUp(ctx, "daily")
  if (result.ok) {
    lastFailedDaily = null
    return "ran"
  }
  if (result.status === 409) return "busy"
  lastFailedDaily = ctx.now()
  return "failed"
}

/** For tests: forget the retry pause. */
export function resetScheduler() {
  lastFailedDaily = null
  quickCache.clear()
}
