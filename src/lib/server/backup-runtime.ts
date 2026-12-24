import "server-only"
import { backupDirectory, closeDb, dataDirectory, getDb, removeOrphanScreenshots } from "./db"
import type { BackupContext } from "./backups"

/** The live context of PROJ-7: real folders, the shared connection, the clock. */
export function backupContext(): BackupContext {
  const folder = backupDirectory()
  return {
    dataDir: dataDirectory(),
    backupDir: folder.path,
    backupDirConfigured: folder.configured,
    db: getDb,
    closeDb,
    sweepImages: removeOrphanScreenshots,
    now: () => new Date(),
  }
}
