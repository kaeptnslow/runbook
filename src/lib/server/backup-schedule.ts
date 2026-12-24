import { backupContext } from "./backup-runtime"
import { dailyTick } from "./backups"

/** Looks once a minute whether the daily backup is due (PROJ-7 AC-1, AC-2, EC-4). */
const TICK_MS = 60 * 1000

const holder = globalThis as typeof globalThis & { __runbookBackupTimer?: ReturnType<typeof setInterval> }

export function startBackupSchedule(): void {
  if (holder.__runbookBackupTimer) return
  let running = false
  const tick = async () => {
    if (running) return
    running = true
    try {
      const outcome = await dailyTick(backupContext())
      if (outcome === "failed") console.error("Runbook: the daily backup failed; see the Backups page.")
    } catch (error) {
      console.error("Runbook: the daily backup check failed.", error)
    } finally {
      running = false
    }
  }
  holder.__runbookBackupTimer = setInterval(tick, TICK_MS)
  holder.__runbookBackupTimer.unref?.()
}
