/**
 * Rules of PROJ-7 without IO: backup file names, retention, when the daily backup is due and
 * when every page warns. Times of day and calendar weeks use the server's local time.
 */

export const BACKUP_KINDS = ["daily", "manual", "pre-restore"] as const
export type BackupKind = (typeof BACKUP_KINDS)[number]

/** What the list shows; "weekly" is a daily backup that is the first of its calendar week. */
export type BackupLabel = "daily" | "weekly" | "manual" | "pre-restore"

export const LABEL_TEXT: Record<BackupLabel, string> = {
  daily: "Daily",
  weekly: "Weekly",
  manual: "Manual",
  "pre-restore": "Before restore",
}

/** AC-5, AC-6 */
export const RETENTION = { daily: 7, weekly: 4, manual: 5, "pre-restore": 5 } as const

/** AC-1 */
export const DAILY_HOUR = 3
/** AC-11 */
export const WARN_AFTER_MS = 48 * 60 * 60 * 1000
/** Wait after a failed daily backup before the scheduler tries again. */
export const RETRY_AFTER_FAILURE_MS = 30 * 60 * 1000

/** AC-13 */
export const CONFIRM_WORD = "RESTORE"
export const isConfirmed = (typed: string) => typed === CONFIRM_WORD

export const MESSAGES = {
  backupRunning: "A backup is already running. Wait until it has finished.",
  restoreRunning: "Restore in progress. Try again when it has finished.",
  notFound: "This backup no longer exists.",
  confirm: `Type ${CONFIRM_WORD} to confirm.`,
} as const

const NAME = /^runbook-backup-(\d{4})-(\d{2})-(\d{2})T(\d{2})-(\d{2})-(\d{2})\.(\d{3})Z-(daily|manual|pre-restore)\.sqlite$/
const PARTIAL = /^runbook-backup-.+\.sqlite\.partial(-journal)?$/

export type ParsedName = { name: string; kind: BackupKind; createdAt: Date }

/** Only files with exactly this name count as backups; everything else stays untouched (EC-7). */
export function parseBackupName(name: string): ParsedName | null {
  const m = NAME.exec(name)
  if (!m) return null
  const [, y, mo, d, h, mi, s, ms, kind] = m
  const createdAt = new Date(Date.UTC(+y, +mo - 1, +d, +h, +mi, +s, +ms))
  // Rejects impossible dates such as 2026-02-31, which Date would silently roll over.
  if (createdAt.toISOString().replace(/:/g, "-") !== `${y}-${mo}-${d}T${h}-${mi}-${s}.${ms}Z`) return null
  return { name, kind: kind as BackupKind, createdAt }
}

export function backupName(kind: BackupKind, at: Date): string {
  return `runbook-backup-${at.toISOString().replace(/:/g, "-")}-${kind}.sqlite`
}

/** A file this app started writing and never finished (EC-5). */
export const isPartialName = (name: string) => PARTIAL.test(name)

/** Monday 00:00 local time of the calendar week the date falls in. */
export function weekStart(date: Date): number {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const sinceMonday = (d.getDay() + 6) % 7
  d.setDate(d.getDate() - sinceMonday)
  return d.getTime()
}

/** Daily backups that are the first of their calendar week (AC-5). */
export function weeklyNames(backups: readonly ParsedName[]): Set<string> {
  const firstOfWeek = new Map<number, ParsedName>()
  for (const b of backups) {
    if (b.kind !== "daily") continue
    const week = weekStart(b.createdAt)
    const known = firstOfWeek.get(week)
    if (!known || b.createdAt < known.createdAt) firstOfWeek.set(week, b)
  }
  return new Set([...firstOfWeek.values()].map((b) => b.name))
}

export function labelOf(backup: ParsedName, weekly: Set<string>): BackupLabel {
  return backup.kind === "daily" && weekly.has(backup.name) ? "weekly" : backup.kind
}

const newestFirst = (a: ParsedName, b: ParsedName) =>
  b.createdAt.getTime() - a.createdAt.getTime() || b.name.localeCompare(a.name)

export function sortNewestFirst<T extends ParsedName>(backups: readonly T[]): T[] {
  return [...backups].sort(newestFirst)
}

/**
 * Names to delete after a successful backup (AC-5, AC-6): the 7 newest daily, the first daily of
 * the 4 newest calendar weeks, the 5 newest manual and the 5 newest pre-restore backups stay.
 */
export function namesToDelete(backups: readonly ParsedName[]): string[] {
  const keep = new Set<string>()
  const byKind = (kind: BackupKind) => sortNewestFirst(backups.filter((b) => b.kind === kind))
  const daily = byKind("daily")
  for (const b of daily.slice(0, RETENTION.daily)) keep.add(b.name)
  const weekly = weeklyNames(daily)
  for (const b of daily.filter((d) => weekly.has(d.name)).slice(0, RETENTION.weekly)) keep.add(b.name)
  for (const b of byKind("manual").slice(0, RETENTION.manual)) keep.add(b.name)
  for (const b of byKind("pre-restore").slice(0, RETENTION["pre-restore"])) keep.add(b.name)
  return backups.filter((b) => !keep.has(b.name)).map((b) => b.name)
}

/** The most recent 03:00 local time at or before `now`. */
export function lastDailySlot(now: Date): Date {
  const slot = new Date(now.getFullYear(), now.getMonth(), now.getDate(), DAILY_HOUR, 0, 0, 0)
  if (slot > now) slot.setDate(slot.getDate() - 1)
  return slot
}

/**
 * The daily backup is due when there are projects and none was made since the last 03:00 (AC-1).
 * This also covers the catch-up on start (AC-2) and after a skipped slot (EC-4). Without projects
 * nothing is due, so an empty new installation does not push imported backups out (AC-16).
 */
export function isDailyDue(input: {
  now: Date
  hasProjects: boolean
  newestDaily: Date | null
  lastFailedDailyAttempt: Date | null
}): boolean {
  const { now, hasProjects, newestDaily, lastFailedDailyAttempt } = input
  if (!hasProjects) return false
  if (newestDaily && newestDaily >= lastDailySlot(now)) return false
  if (lastFailedDailyAttempt && now.getTime() - lastFailedDailyAttempt.getTime() < RETRY_AFTER_FAILURE_MS) {
    return false
  }
  return true
}

export type BackupFailure = { at: string; kind: BackupKind; reason: string }

export type BackupWarning = { reason: string } | null

/** The hint on every page (AC-11). It disappears with the next successful backup. */
export function backupWarning(input: {
  now: Date
  hasProjects: boolean
  newestBackup: Date | null
  lastFailure: BackupFailure | null
}): BackupWarning {
  const { now, hasProjects, newestBackup, lastFailure } = input
  if (lastFailure) {
    const failedAt = new Date(lastFailure.at)
    if (!newestBackup || failedAt > newestBackup) {
      return { reason: `The last backup failed: ${lastFailure.reason}` }
    }
  }
  if (!hasProjects) return null
  if (!newestBackup) return { reason: "No backup has been made yet." }
  if (now.getTime() - newestBackup.getTime() > WARN_AFTER_MS) {
    return { reason: "No backup has succeeded in the last 48 hours." }
  }
  return null
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  const units = ["KB", "MB", "GB", "TB"]
  let value = bytes / 1024
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit++
  }
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[unit]}`
}
