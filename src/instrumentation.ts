/** Starts the daily backup schedule once per server process (PROJ-7 AC-1, AC-2). */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { startBackupSchedule } = await import("./lib/server/backup-schedule")
  startBackupSchedule()
}
