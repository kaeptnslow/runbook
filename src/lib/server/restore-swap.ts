import { existsSync, mkdirSync, renameSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

/**
 * Swapping the live data for a restored state (PROJ-7 EC-2). The new state is prepared in
 * `<data>/.restore/new`. A marker file decides which state wins after an interruption:
 * with the marker the swap is completed, without it the prepared state is discarded. Each step is
 * a rename within the data folder, so there is never a mix of old and new.
 */

const DATABASE = "runbook.db"
const IMAGES = "screenshots"
/** Journal files of the old database go first; they must never meet the new one. */
const JOURNALS = [`${DATABASE}-wal`, `${DATABASE}-shm`]

export const restoreWorkDir = (dataDir: string) => join(/*turbopackIgnore: true*/ dataDir, ".restore")
export const restoreStagingDir = (dataDir: string) => join(restoreWorkDir(dataDir), "new")
const markerOf = (dataDir: string) => join(restoreWorkDir(dataDir), "commit")

function moveAside(dataDir: string, name: string) {
  const from = join(/*turbopackIgnore: true*/ dataDir, name)
  if (!existsSync(from)) return
  const oldDir = join(restoreWorkDir(dataDir), "old")
  mkdirSync(oldDir, { recursive: true })
  const to = join(oldDir, name)
  rmSync(to, { recursive: true, force: true })
  renameSync(from, to)
}

function rollForward(dataDir: string) {
  const staging = restoreStagingDir(dataDir)
  for (const journal of JOURNALS) moveAside(dataDir, journal)
  for (const name of [DATABASE, IMAGES]) {
    const next = join(staging, name)
    if (!existsSync(next)) continue
    moveAside(dataDir, name)
    renameSync(next, join(/*turbopackIgnore: true*/ dataDir, name))
  }
  rmSync(markerOf(dataDir), { force: true })
  rmSync(restoreWorkDir(dataDir), { recursive: true, force: true })
}

/**
 * Makes the prepared state the live one. The database must be closed before. Synchronous on
 * purpose: no request of this process can run in between.
 */
export function commitRestore(dataDir: string): void {
  const marker = markerOf(dataDir)
  writeFileSync(`${marker}.tmp`, new Date().toISOString())
  renameSync(`${marker}.tmp`, marker)
  rollForward(dataDir)
}

/** Drops a prepared state that was never committed (failed restore). */
export function discardRestore(dataDir: string): void {
  if (existsSync(markerOf(dataDir))) return
  rmSync(restoreWorkDir(dataDir), { recursive: true, force: true })
}

/**
 * Runs before the database is opened: finishes a committed swap or discards an unfinished
 * preparation, so the data is entirely old or entirely new (EC-2).
 */
export function recoverRestore(dataDir: string): "none" | "completed" | "discarded" {
  if (!existsSync(restoreWorkDir(dataDir))) return "none"
  if (existsSync(markerOf(dataDir))) {
    rollForward(dataDir)
    return "completed"
  }
  rmSync(restoreWorkDir(dataDir), { recursive: true, force: true })
  return "discarded"
}
