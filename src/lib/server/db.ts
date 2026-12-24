import "server-only"
import { mkdirSync } from "node:fs"
import { join, resolve } from "node:path"
import { openDatabase, type Database } from "./database"
import { recoverRestore } from "./restore-swap"
import { screenshotFiles, type ScreenshotFiles } from "./screenshot-files"

/** Folder for the database and the screenshots. Mounted as a volume in the container. */
export function dataDirectory(): string {
  // Runtime location, not part of the build output.
  return resolve(/*turbopackIgnore: true*/ process.env.RUNBOOK_DATA_DIR || join(process.cwd(), "data"))
}

const globalStore = globalThis as typeof globalThis & {
  __runbookDb?: Database
  __runbookScreenshots?: ScreenshotFiles
}

/** One connection per server process; survives hot reloads in development. */
export function getDb(): Database {
  if (!globalStore.__runbookDb) {
    const dir = dataDirectory()
    mkdirSync(dir, { recursive: true })
    // An interrupted restore ends entirely old or entirely new before anything is read (PROJ-7 EC-2).
    recoverRestore(dir)
    const db = openDatabase(join(dir, "runbook.db"))
    globalStore.__runbookDb = db
    // Files left behind by an interrupted deletion go on start (PROJ-4 AC-13).
    getScreenshotFiles().sweep(db)
  }
  return globalStore.__runbookDb
}

/** Closes the connection; the next getDb() opens the database again (PROJ-7 restore). */
export function closeDb(): void {
  const db = globalStore.__runbookDb
  globalStore.__runbookDb = undefined
  db?.close()
}

/**
 * Folder of the backups (PROJ-7 AC-7): RUNBOOK_BACKUP_DIR, set at installation, or `backups` inside
 * the data folder.
 */
export function backupDirectory(): { path: string; configured: boolean } {
  const configured = process.env.RUNBOOK_BACKUP_DIR?.trim()
  if (configured) return { path: resolve(/*turbopackIgnore: true*/ configured), configured: true }
  return { path: join(/*turbopackIgnore: true*/ dataDirectory(), "backups"), configured: false }
}

/** Screenshot files in `<data>/screenshots` (PROJ-4). */
export function getScreenshotFiles(): ScreenshotFiles {
  if (!globalStore.__runbookScreenshots) {
    globalStore.__runbookScreenshots = screenshotFiles(join(/*turbopackIgnore: true*/ dataDirectory(), "screenshots"))
  }
  return globalStore.__runbookScreenshots
}

/** After deleting cases, milestones or projects, their image files go too (PROJ-4 AC-13). */
export function removeOrphanScreenshots(): void {
  getScreenshotFiles().sweep(getDb())
}

const exitHook = globalThis as typeof globalThis & { __runbookCloseOnExit?: boolean }

/** Closes the database when the server process ends, e.g. on `docker stop` (#17). Once per process. */
export function closeDbOnExit(): void {
  if (exitHook.__runbookCloseOnExit) return
  exitHook.__runbookCloseOnExit = true
  process.once("exit", () => {
    try {
      closeDb()
    } catch {
      // the process ends anyway; SQLite recovers its journal on the next start
    }
  })
}
