import { createHash, randomBytes } from "node:crypto"
import { closeSync, fsyncSync, mkdirSync, openSync, readSync, renameSync, rmSync, writeFileSync, writeSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { DatabaseSync } from "node:sqlite"
import type { BackupKind } from "../backups.rules"
import { expectedColumns, openDatabase, SCHEMA_VERSION, type Database } from "./database"
import { isScreenshotToken } from "./screenshot-files"

/**
 * One backup is one SQLite file (PROJ-7 AC-1): a consistent copy of the database plus the images
 * as content (`backup_images`) and a few facts about it (`backup_meta`). No path from the file is
 * ever used for writing; image names must be screenshot tokens (EC-9).
 *
 * Since #18 a backup also carries a checksum over all bytes of the file (`backup_meta` key
 * `checksum`, value `<nonce>:<sha256>`). It is computed with the 64 hash characters set to "0"
 * and then written into exactly that place; the length stays the same, so the SQLite structure
 * is unchanged. Any changed byte, also one inside a value, makes the backup unusable. Backups
 * of earlier versions have no checksum and keep their previous check.
 */

export const BACKUP_FORMAT = 1

export type Counts = { projects: number; cases: number; images: number }

export type BackupMeta = {
  format: number
  schema: number
  createdAt: string
  kind: string
  counts: Counts
  imageBytes: number
}

export type Inspection =
  | { usable: true; meta: BackupMeta; counts: Counts }
  | { usable: false; reason: string }

export const UNUSABLE = {
  damaged: "The file is damaged or incomplete and cannot be restored.",
  notBackup: "The file is not a Runbook backup.",
  newerFormat: "This backup was made by a newer version of Runbook. Update Runbook first.",
  newerSchema: (schema: number) =>
    `This backup is from a newer version of Runbook (database version ${schema}, this version supports up to ${SCHEMA_VERSION}). Update Runbook first.`,
  badImage: "The backup contains an image with an invalid name and is rejected.",
  missingImage: "The backup is incomplete: at least one image is missing.",
} as const

/** The `backup_meta` keys of a backup without checksum (before #18). */
const LEGACY_META_KEYS = ["format", "schema", "createdAt", "kind", "projects", "cases", "images", "imageBytes"]
const HASH_LENGTH = 64
const PLACEHOLDER_HASH = "0".repeat(HASH_LENGTH)
const CHECKSUM_VALUE = /^[0-9a-f]{32}:[0-9a-f]{64}$/
const CHUNK = 1 << 20

/** Offsets of every occurrence of `needle` in the file, read in pieces. */
function offsetsOf(path: string, needle: Buffer): number[] {
  const found: number[] = []
  const fd = openSync(path, "r")
  try {
    const buffer = Buffer.alloc(CHUNK + needle.length)
    let carry = 0
    let position = 0
    for (;;) {
      const read = readSync(fd, buffer, carry, CHUNK, position)
      const filled = carry + read
      const start = position - carry
      for (let at = buffer.indexOf(needle, 0); at !== -1 && at + needle.length <= filled; at = buffer.indexOf(needle, at + 1)) {
        found.push(start + at)
      }
      if (read === 0) break
      position += read
      carry = Math.min(needle.length - 1, filled)
      buffer.copy(buffer, 0, filled - carry, filled)
      buffer.fill(0, carry)
    }
  } finally {
    closeSync(fd)
  }
  return found
}

/** SHA-256 of the whole file, with the hash characters at `hashAt` read as "0". */
function fileHash(path: string, hashAt: number): string {
  const hash = createHash("sha256")
  const fd = openSync(path, "r")
  try {
    const buffer = Buffer.alloc(CHUNK)
    for (let position = 0; ; ) {
      const read = readSync(fd, buffer, 0, CHUNK, position)
      if (read === 0) break
      const piece = buffer.subarray(0, read)
      const from = Math.max(hashAt, position) - position
      const to = Math.min(hashAt + HASH_LENGTH, position + read) - position
      if (from < to) piece.fill("0".charCodeAt(0), from, to)
      hash.update(piece)
      position += read
    }
  } finally {
    closeSync(fd)
  }
  return hash.digest("hex")
}

/** Where the hash characters of `value` (`<nonce>:<hash>`) lie in the file; exactly one place. */
function hashOffset(path: string, value: string): number | null {
  const offsets = offsetsOf(path, Buffer.from(value, "utf8"))
  return offsets.length === 1 ? offsets[0] + value.length - HASH_LENGTH : null
}

/** Writes the checksum into the placeholder of a closed backup file (#18). */
function sealBackupFile(path: string, nonce: string) {
  const at = hashOffset(path, `${nonce}:${PLACEHOLDER_HASH}`)
  if (at === null) throw new Error("The checksum of the new backup could not be written.")
  const digest = fileHash(path, at)
  const fd = openSync(path, "r+")
  try {
    writeSync(fd, Buffer.from(digest, "ascii"), 0, HASH_LENGTH, at)
    fsyncSync(fd)
  } finally {
    closeSync(fd)
  }
}

/**
 * The file still has the checksum it was written with. Without a checksum, only the meta keys of
 * earlier versions are allowed, so a changed key name cannot hide one (#18).
 */
function checksumMatches(db: DatabaseSync, path: string): boolean {
  const rows = db.prepare("SELECT key, value FROM backup_meta").all() as { key: unknown; value: unknown }[]
  const checksum = rows.find((r) => r.key === "checksum")
  if (!checksum) return rows.every((r) => typeof r.key === "string" && LEGACY_META_KEYS.includes(r.key))
  if (typeof checksum.value !== "string" || !CHECKSUM_VALUE.test(checksum.value)) return false
  const at = hashOffset(path, checksum.value)
  return at !== null && fileHash(path, at) === checksum.value.slice(-HASH_LENGTH)
}

const hasTable = (db: DatabaseSync, name: string) =>
  Boolean(db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name))

const countOf = (db: DatabaseSync, table: string) =>
  hasTable(db, table) ? Number((db.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n) : 0

/** Projects, cases and images of any Runbook database, also of an older version (AC-12). */
export function countsOf(db: DatabaseSync): Counts {
  return { projects: countOf(db, "projects"), cases: countOf(db, "test_cases"), images: countOf(db, "screenshots") }
}

/** Turns IO and SQLite errors into a reason the operator understands (EC-5). */
export function describeFailure(error: unknown): string {
  const code = (error as { code?: string } | null)?.code
  const text = String((error as Error | null)?.message ?? error)
  if (code === "ENOSPC" || code === "EDQUOT" || /SQLITE_FULL|disk is full/i.test(text)) {
    return "The backup folder is full."
  }
  if (code === "EACCES" || code === "EPERM" || code === "EROFS" || /readonly|read-only|permission/i.test(text)) {
    return "The backup folder is not writable."
  }
  if (code === "ENOENT" || code === "ENOTDIR" || /unable to open/i.test(text)) {
    return "The backup folder does not exist or cannot be reached."
  }
  return text.replace(/\s+/g, " ").trim().slice(0, 300) || "Unknown error."
}

/**
 * Writes a backup of `db` and the images in `screenshotsDir` to `target`. The file is first written
 * under `<target>.partial`, checked (AC-4) and only then renamed; on any error nothing is left
 * behind (EC-5). The caller holds the image files (no deletion) while this runs (EC-8).
 */
export async function writeBackupFile(input: {
  db: Database
  screenshotsDir: string
  target: string
  kind: BackupKind
  createdAt: Date
}): Promise<{ meta: BackupMeta; missingImages: number }> {
  const partial = `${input.target}.partial`
  let out: DatabaseSync | null = null
  try {
    // One step, one consistent state of the whole database (EC-8). Changes may continue.
    snapshot(input.db, partial)
    out = new DatabaseSync(partial)
    out.exec("PRAGMA journal_mode = DELETE; PRAGMA foreign_keys = ON;")
    out.exec("BEGIN")
    out.exec(`
      CREATE TABLE backup_meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL);
      CREATE TABLE backup_images (token TEXT PRIMARY KEY NOT NULL, bytes BLOB NOT NULL);
    `)
    const shots = hasTable(out, "screenshots")
      ? (out.prepare("SELECT id, token FROM screenshots ORDER BY id").all() as { id: number; token: string }[])
      : []
    const insert = out.prepare("INSERT INTO backup_images (token, bytes) VALUES (?, ?)")
    const drop = out.prepare("DELETE FROM screenshots WHERE id = ?")
    let missingImages = 0
    let imageBytes = 0
    for (const shot of shots) {
      let bytes: Buffer | null = null
      if (isScreenshotToken(shot.token)) {
        try {
          bytes = await readFile(join(input.screenshotsDir, shot.token))
        } catch (error) {
          if ((error as { code?: string }).code !== "ENOENT") throw error
        }
      }
      if (!bytes) {
        // Already gone before the backup: no case may point to a missing image (EC-8).
        drop.run(shot.id)
        missingImages++
        continue
      }
      insert.run(shot.token, bytes)
      imageBytes += bytes.length
    }
    const schema = Number((out.prepare("PRAGMA user_version").get() as { user_version: number }).user_version)
    const meta: BackupMeta = {
      format: BACKUP_FORMAT,
      schema,
      createdAt: input.createdAt.toISOString(),
      kind: input.kind,
      counts: countsOf(out),
      imageBytes,
    }
    const putMeta = out.prepare("INSERT INTO backup_meta (key, value) VALUES (?, ?)")
    putMeta.run("format", String(meta.format))
    putMeta.run("schema", String(meta.schema))
    putMeta.run("createdAt", meta.createdAt)
    putMeta.run("kind", meta.kind)
    putMeta.run("projects", String(meta.counts.projects))
    putMeta.run("cases", String(meta.counts.cases))
    putMeta.run("images", String(meta.counts.images))
    putMeta.run("imageBytes", String(meta.imageBytes))
    const nonce = randomBytes(16).toString("hex")
    putMeta.run("checksum", `${nonce}:${PLACEHOLDER_HASH}`)
    out.exec("COMMIT")
    out.close()
    out = null
    sealBackupFile(partial, nonce)

    const check = inspectBackupFile(partial, "full")
    if (!check.usable) throw new Error(`The new backup did not pass its check: ${check.reason}`)

    const fd = openSync(partial, "r")
    try {
      fsyncSync(fd)
    } finally {
      closeSync(fd)
    }
    renameSync(partial, input.target)
    return { meta, missingImages }
  } catch (error) {
    try {
      out?.close()
    } catch {
      // already closed
    }
    rmSync(partial, { force: true })
    rmSync(`${partial}-journal`, { force: true })
    throw error
  }
}

/**
 * VACUUM INTO counts as a write for SQLite's query_only, which guards the live database during a
 * restore (EC-3). Lifting it for this one synchronous statement lets no other change in.
 */
function snapshot(db: Database, target: string) {
  const row = db.prepare("PRAGMA query_only").get() as { query_only: number } | undefined
  const guarded = Boolean(row?.query_only)
  if (guarded) db.exec("PRAGMA query_only = OFF")
  try {
    db.prepare("VACUUM INTO ?").run(target)
  } finally {
    if (guarded) db.exec("PRAGMA query_only = ON")
  }
}

/** Every table and column of that database version is there (EC-1). */
function hasExpectedStructure(db: DatabaseSync, schema: number): boolean {
  for (const [table, columns] of expectedColumns(schema)) {
    if (!hasTable(db, table)) return false
    const present = new Set(
      (db.prepare(`PRAGMA table_info("${table}")`).all() as { name: string }[]).map((c) => String(c.name)),
    )
    for (const column of columns) if (!present.has(column)) return false
  }
  return true
}

function readMeta(db: DatabaseSync): BackupMeta | null {
  if (!hasTable(db, "backup_meta") || !hasTable(db, "backup_images")) return null
  const rows = db.prepare("SELECT key, value FROM backup_meta").all() as { key: string; value: string }[]
  const map = new Map(rows.map((r) => [String(r.key), String(r.value)]))
  const int = (key: string) => {
    const value = map.get(key)
    return value !== undefined && /^\d{1,15}$/.test(value) ? Number(value) : null
  }
  const format = int("format")
  const schema = int("schema")
  const createdAt = map.get("createdAt")
  const projects = int("projects")
  const cases = int("cases")
  const images = int("images")
  const imageBytes = int("imageBytes")
  if (format === null || schema === null || !createdAt || Number.isNaN(Date.parse(createdAt))) return null
  if (projects === null || cases === null || images === null || imageBytes === null) return null
  return { format, schema, createdAt, kind: map.get("kind") ?? "", counts: { projects, cases, images }, imageBytes }
}

/**
 * "quick" reads the facts only (for the list); "full" also checks the whole file and every image
 * (AC-4, before restore, EC-1, EC-6, EC-9). Never throws.
 */
export function inspectBackupFile(path: string, depth: "quick" | "full"): Inspection {
  let db: DatabaseSync
  try {
    db = new DatabaseSync(path, { readOnly: true })
  } catch {
    return { usable: false, reason: UNUSABLE.damaged }
  }
  try {
    if (depth === "full") {
      const rows = db.prepare("PRAGMA integrity_check").all() as Record<string, unknown>[]
      if (rows.length !== 1 || Object.values(rows[0])[0] !== "ok") return { usable: false, reason: UNUSABLE.damaged }
    }
    const meta = readMeta(db)
    if (!meta) return { usable: false, reason: UNUSABLE.notBackup }
    if (meta.format > BACKUP_FORMAT) return { usable: false, reason: UNUSABLE.newerFormat }
    if (meta.schema > SCHEMA_VERSION) return { usable: false, reason: UNUSABLE.newerSchema(meta.schema) }
    if (meta.schema < 1 || !hasExpectedStructure(db, meta.schema)) return { usable: false, reason: UNUSABLE.damaged }
    if (depth === "quick") return { usable: true, meta, counts: meta.counts }

    const images = db.prepare("SELECT token, length(bytes) AS size FROM backup_images").all() as {
      token: string
      size: number
    }[]
    if (images.some((i) => typeof i.token !== "string" || !isScreenshotToken(i.token))) {
      return { usable: false, reason: UNUSABLE.badImage }
    }
    const known = new Set(images.map((i) => i.token))
    if (hasTable(db, "screenshots")) {
      const tokens = db.prepare("SELECT token FROM screenshots").all() as { token: string }[]
      for (const { token } of tokens) {
        if (typeof token !== "string" || !isScreenshotToken(token)) return { usable: false, reason: UNUSABLE.badImage }
        if (!known.has(token)) return { usable: false, reason: UNUSABLE.missingImage }
      }
    }
    const counts = countsOf(db)
    const totalBytes = images.reduce((sum, i) => sum + Number(i.size), 0)
    if (
      images.length !== meta.counts.images ||
      totalBytes !== meta.imageBytes ||
      counts.projects !== meta.counts.projects ||
      counts.cases !== meta.counts.cases ||
      counts.images !== meta.counts.images
    ) {
      return { usable: false, reason: UNUSABLE.damaged }
    }
    if (!checksumMatches(db, path)) return { usable: false, reason: UNUSABLE.damaged }
    return { usable: true, meta, counts }
  } catch {
    return { usable: false, reason: UNUSABLE.damaged }
  } finally {
    try {
      db.close()
    } catch {
      // ignore
    }
  }
}

/**
 * Builds the state of a backup in `stagingDir` (`runbook.db` and `screenshots/`), upgraded to the
 * running version (EC-6). The live data is not touched; the swap happens later (EC-2).
 */
export async function prepareRestore(backupPath: string, stagingDir: string): Promise<void> {
  rmSync(stagingDir, { recursive: true, force: true })
  const imagesDir = join(/*turbopackIgnore: true*/ stagingDir, "screenshots")
  mkdirSync(imagesDir, { recursive: true })
  const dbPath = join(stagingDir, "runbook.db")

  const source = new DatabaseSync(backupPath, { readOnly: true })
  let schema: number
  try {
    const meta = readMeta(source)
    if (!meta) throw new Error(UNUSABLE.notBackup)
    schema = meta.schema
    const images = source.prepare("SELECT token, bytes FROM backup_images").iterate() as Iterable<{
      token: string
      bytes: Uint8Array
    }>
    for (const image of images) {
      // Only plain tokens become file names; nothing can land outside the folder (EC-9).
      if (typeof image.token !== "string" || !isScreenshotToken(image.token)) throw new Error(UNUSABLE.badImage)
      writeFileSync(join(imagesDir, image.token), image.bytes, { flag: "wx" })
    }
    source.prepare("VACUUM INTO ?").run(dbPath)
  } finally {
    source.close()
  }

  const plain = new DatabaseSync(dbPath)
  try {
    plain.exec("DROP TABLE backup_images; DROP TABLE backup_meta;")
    plain.exec(`PRAGMA user_version = ${Math.trunc(schema)}`)
    plain.exec("VACUUM")
  } finally {
    plain.close()
  }
  // Applies the migrations of this release to an older backup (EC-6), then closes cleanly.
  const upgraded = openDatabase(dbPath)
  try {
    upgraded.exec("PRAGMA wal_checkpoint(TRUNCATE)")
  } finally {
    upgraded.close()
  }
}
