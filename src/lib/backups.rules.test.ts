import {
  backupName,
  backupWarning,
  formatBytes,
  isConfirmed,
  isDailyDue,
  isPartialName,
  labelOf,
  lastDailySlot,
  namesToDelete,
  parseBackupName,
  weeklyNames,
  type ParsedName,
} from "./backups.rules"

const daily = (y: number, m: number, d: number, h = 3): ParsedName =>
  parseBackupName(backupName("daily", new Date(y, m - 1, d, h)))!

describe("file names (EC-7, EC-9)", () => {
  it("round-trips kind and time", () => {
    const at = new Date(Date.UTC(2026, 11, 24, 3, 0, 0, 5))
    const name = backupName("pre-restore", at)
    expect(name).toBe("runbook-backup-2026-12-24T03-00-00.005Z-pre-restore.sqlite")
    expect(parseBackupName(name)).toEqual({ name, kind: "pre-restore", createdAt: at })
  })

  it("ignores everything else", () => {
    for (const name of [
      "notes.txt",
      "runbook-backup-2026-12-24T03-00-00.005Z-weekly.sqlite",
      "runbook-backup-2026-02-31T03-00-00.000Z-daily.sqlite",
      "../runbook-backup-2026-12-24T03-00-00.005Z-daily.sqlite",
      "runbook-backup-2026-12-24T03-00-00.005Z-daily.sqlite.partial",
    ]) {
      expect(parseBackupName(name)).toBeNull()
    }
    expect(isPartialName("runbook-backup-2026-12-24T03-00-00.005Z-daily.sqlite.partial")).toBe(true)
    expect(isPartialName("other.sqlite.partial")).toBe(false)
  })
})

describe("retention (AC-5, AC-6)", () => {
  it("keeps the 7 newest daily and the first daily of the 4 newest weeks", () => {
    // 1 Oct 2026 is a Thursday; 35 days, one per day.
    const all = Array.from({ length: 35 }, (_, i) => daily(2026, 10, 1 + i))
    const removed = new Set(namesToDelete(all))
    const kept = all.filter((b) => !removed.has(b.name))
    const newest7 = all.slice(-7).map((b) => b.name)
    for (const name of newest7) expect(kept.map((b) => b.name)).toContain(name)
    const weekly = kept.filter((b) => b.createdAt.getDay() === 1 && !newest7.includes(b.name))
    // Mondays 12, 19, 26 Oct are weekly beyond the newest 7 (Mon 2 Nov is among them).
    expect(weekly.map((b) => b.createdAt.getDate())).toEqual([12, 19, 26])
    expect(kept).toHaveLength(10)
  })

  it("a week's first backup counts as weekly even if it is not on Monday", () => {
    const list = [daily(2026, 12, 23), daily(2026, 12, 24)]
    expect(weeklyNames(list)).toEqual(new Set([list[0].name]))
    expect(labelOf(list[0], weeklyNames(list))).toBe("weekly")
    expect(labelOf(list[1], weeklyNames(list))).toBe("daily")
  })

  it("keeps 5 manual and 5 pre-restore backups each", () => {
    const of = (kind: "manual" | "pre-restore") =>
      Array.from({ length: 7 }, (_, i) => parseBackupName(backupName(kind, new Date(2026, 11, 1 + i)))!)
    const manual = of("manual")
    const pre = of("pre-restore")
    const removed = namesToDelete([...manual, ...pre])
    expect(removed.sort()).toEqual([manual[0].name, manual[1].name, pre[0].name, pre[1].name].sort())
  })
})

describe("daily schedule (AC-1, AC-2, EC-4)", () => {
  const due = (now: Date, newestDaily: Date | null, hasProjects = true, failed: Date | null = null) =>
    isDailyDue({ now, hasProjects, newestDaily, lastFailedDailyAttempt: failed })

  it("is due from 03:00 until a daily backup exists for that slot", () => {
    expect(lastDailySlot(new Date(2026, 11, 24, 2, 59))).toEqual(new Date(2026, 11, 23, 3, 0))
    expect(lastDailySlot(new Date(2026, 11, 24, 3, 0))).toEqual(new Date(2026, 11, 24, 3, 0))
    expect(due(new Date(2026, 11, 24, 3, 0), new Date(2026, 11, 23, 3, 0))).toBe(true)
    expect(due(new Date(2026, 11, 24, 2, 59), new Date(2026, 11, 23, 3, 0))).toBe(false)
    expect(due(new Date(2026, 11, 24, 3, 1), new Date(2026, 11, 24, 3, 0))).toBe(false)
  })

  it("catches up on start when the last one is older than 24 hours or missing", () => {
    expect(due(new Date(2026, 11, 24, 12, 0), new Date(2026, 11, 23, 11, 0))).toBe(true)
    expect(due(new Date(2026, 11, 24, 12, 0), null)).toBe(true)
    expect(due(new Date(2026, 11, 24, 12, 0), null, false)).toBe(false)
  })

  it("waits 30 minutes after a failure", () => {
    const now = new Date(2026, 11, 24, 12, 0)
    expect(due(now, null, true, new Date(now.getTime() - 10 * 60_000))).toBe(false)
    expect(due(now, null, true, new Date(now.getTime() - 31 * 60_000))).toBe(true)
  })
})

describe("warning (AC-11)", () => {
  const now = new Date(2026, 11, 24, 12, 0)
  const hours = (h: number) => new Date(now.getTime() - h * 3600_000)

  it("names the reason of the last failure until a newer success", () => {
    const lastFailure = { at: hours(1).toISOString(), kind: "daily" as const, reason: "The backup folder is full." }
    expect(backupWarning({ now, hasProjects: true, newestBackup: hours(5), lastFailure })).toEqual({
      reason: "The last backup failed: The backup folder is full.",
    })
    expect(backupWarning({ now, hasProjects: true, newestBackup: hours(0.5), lastFailure })).toBeNull()
  })

  it("warns after 48 hours without a backup, only with projects", () => {
    expect(backupWarning({ now, hasProjects: true, newestBackup: hours(47), lastFailure: null })).toBeNull()
    expect(backupWarning({ now, hasProjects: true, newestBackup: hours(49), lastFailure: null })?.reason).toMatch(/48 hours/)
    expect(backupWarning({ now, hasProjects: false, newestBackup: null, lastFailure: null })).toBeNull()
    expect(backupWarning({ now, hasProjects: true, newestBackup: null, lastFailure: null })?.reason).toMatch(/yet/)
  })
})

it("accepts exactly RESTORE (AC-13)", () => {
  expect(isConfirmed("RESTORE")).toBe(true)
  for (const typed of ["restore", "RESTORE ", " RESTORE", "RESTOR", ""]) expect(isConfirmed(typed)).toBe(false)
})

it("formats sizes", () => {
  expect(formatBytes(512)).toBe("512 B")
  expect(formatBytes(2048)).toBe("2.0 KB")
  expect(formatBytes(5 * 1024 * 1024)).toBe("5.0 MB")
  expect(formatBytes(300 * 1024 * 1024)).toBe("300 MB")
})
