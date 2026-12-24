/**
 * Shared state of backup and restore (PROJ-7) within the one server process. Lives on globalThis,
 * so it survives hot reloads in development and is the same for every route.
 */

export type Operation = "backup" | "restore"

type State = {
  busy: Operation | null
  locked: WeakSet<object>
  imageHolds: number
}

const holder = globalThis as typeof globalThis & { __runbookMaintenance?: State }

function state(): State {
  holder.__runbookMaintenance ??= { busy: null, locked: new WeakSet(), imageHolds: 0 }
  return holder.__runbookMaintenance
}

export const RESTORE_IN_PROGRESS = "Restore in progress. Nothing was changed."

/** A change arrived while a restore runs (EC-3). */
export class RestoreInProgressError extends Error {
  constructor() {
    super(RESTORE_IN_PROGRESS)
    this.name = "RestoreInProgressError"
  }
}

export const currentOperation = (): Operation | null => state().busy

/** Only one backup or restore at a time (EC-4). Returns null when something else runs. */
export function tryBegin(operation: Operation): (() => void) | null {
  const s = state()
  if (s.busy) return null
  s.busy = operation
  let done = false
  return () => {
    if (done) return
    done = true
    s.busy = null
  }
}

/**
 * While a restore runs, the live database accepts no changes (EC-3): transactions refuse with
 * RestoreInProgressError, and SQLite itself refuses any other write (query_only).
 */
export function lockWrites(db: { exec(sql: string): unknown }): () => void {
  state().locked.add(db)
  db.exec("PRAGMA query_only = ON")
  let done = false
  return () => {
    if (done) return
    done = true
    state().locked.delete(db)
    try {
      db.exec("PRAGMA query_only = OFF")
    } catch {
      // closed meanwhile: a new connection starts writable
    }
  }
}

export const isWriteLocked = (db: object) => state().locked.has(db)

/** True while any restore runs: route handlers answer changes with "Restore in progress". */
export const isRestoring = () => state().busy === "restore"

/**
 * While a backup reads the images of its snapshot, deleted image files stay on disk until the
 * next sweep (EC-8).
 */
export function holdImages(): () => void {
  const s = state()
  s.imageHolds++
  let done = false
  return () => {
    if (done) return
    done = true
    s.imageHolds--
  }
}

export const imagesHeld = () => state().imageHolds > 0
