import "server-only"
import { mkdirSync } from "node:fs"
import { join, resolve } from "node:path"
import { openDatabase, type Database } from "./database"

/** Folder for the database (and later the screenshots). Mounted as a volume in the container. */
export function dataDirectory(): string {
  // Runtime location, not part of the build output.
  return resolve(/*turbopackIgnore: true*/ process.env.RUNBOOK_DATA_DIR || join(process.cwd(), "data"))
}

const globalStore = globalThis as typeof globalThis & { __runbookDb?: Database }

/** One connection per server process; survives hot reloads in development. */
export function getDb(): Database {
  if (!globalStore.__runbookDb) {
    const dir = dataDirectory()
    mkdirSync(dir, { recursive: true })
    globalStore.__runbookDb = openDatabase(join(dir, "runbook.db"))
  }
  return globalStore.__runbookDb
}
