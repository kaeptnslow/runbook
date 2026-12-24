import "server-only"
import { mkdirSync } from "node:fs"
import { join, resolve } from "node:path"
import { openDatabase, type Database } from "./database"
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
    const db = openDatabase(join(dir, "runbook.db"))
    globalStore.__runbookDb = db
    // Files left behind by an interrupted deletion go on start (PROJ-4 AC-13).
    getScreenshotFiles().sweep(db)
  }
  return globalStore.__runbookDb
}

/** Screenshot files in `<data>/screenshots` (PROJ-4). */
export function getScreenshotFiles(): ScreenshotFiles {
  if (!globalStore.__runbookScreenshots) {
    globalStore.__runbookScreenshots = screenshotFiles(join(dataDirectory(), "screenshots"))
  }
  return globalStore.__runbookScreenshots
}

/** After deleting cases, milestones or projects, their image files go too (PROJ-4 AC-13). */
export function removeOrphanScreenshots(): void {
  getScreenshotFiles().sweep(getDb())
}
