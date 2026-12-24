/**
 * Starts the daily backup schedule once per server process (PROJ-7 AC-1, AC-2) and closes the
 * database cleanly when the process ends (#17). Next.js finishes open requests on SIGTERM and
 * then exits; the exit hook runs synchronously right before that.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { startBackupSchedule } = await import("./lib/server/backup-schedule")
  startBackupSchedule()
  const { closeDbOnExit } = await import("./lib/server/db")
  closeDbOnExit()
}
