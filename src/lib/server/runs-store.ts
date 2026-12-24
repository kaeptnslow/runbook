import {
  runOutcome,
  sortLatestRuns,
  type CheckedRun,
  type LatestRunView,
  type RunTestStatus,
  type RunTestView,
  type RunView,
} from "../runs.rules"
import { nameKey } from "../names.rules"
import { transaction, type Database } from "./database"
import { LATEST_RUNS } from "./milestone-content"
import { requireWritableMilestone, type Result } from "./store"

/**
 * Data access for automated runs (PROJ-6). Runs only arrive via MCP; the UI reads and deletes.
 * Every write checks that the milestone is open inside the same transaction (AC-16). Runs never
 * touch the manual cases (AC-7).
 */

export const RUN_MESSAGES = {
  runGone: "This run no longer exists",
} as const

type RunRow = {
  id: number
  milestone_id: number
  run_key: string
  name: string
  name_key: string
  passed: number
  failed: number
  skipped: number
  aborted: number
  abort_message: string
  abort_truncated: number
  ran_at: string
  received_at: string
  duration_seconds: number | null
  version: string | null
  log_url: string | null
}

const RUN_COLUMNS = `id, milestone_id, run_key, name, name_key, passed, failed, skipped, aborted,
  abort_message, abort_truncated, ran_at, received_at, duration_seconds, version, log_url`

type TestRow = {
  run_id: number
  status: RunTestStatus
  name: string
  message: string
  truncated: number
}

function testsOf(db: Database, runIds: readonly number[]): Map<number, TestRow[]> {
  const map = new Map<number, TestRow[]>()
  if (runIds.length === 0) return map
  const rows = db
    .prepare(
      `SELECT run_id, status, name, message, truncated FROM run_tests
       WHERE run_id IN (SELECT value FROM json_each(?)) ORDER BY run_id, position`,
    )
    .all(JSON.stringify(runIds)) as TestRow[]
  for (const row of rows) {
    const list = map.get(row.run_id) ?? []
    list.push(row)
    map.set(row.run_id, list)
  }
  return map
}

const toTest = (row: TestRow): RunTestView => ({
  name: row.name,
  message: row.message,
  truncated: row.truncated === 1,
})

function toRuns(db: Database, rows: readonly RunRow[]): RunView[] {
  const tests = testsOf(
    db,
    rows.map((r) => r.id),
  )
  return rows.map((row) => {
    const own = tests.get(row.id) ?? []
    const of = (status: RunTestStatus) => own.filter((t) => t.status === status).map(toTest)
    const aborted = row.aborted === 1
    return {
      id: row.id,
      key: row.run_key,
      name: row.name,
      outcome: runOutcome({ aborted, failed: row.failed }),
      passed: row.passed,
      failed: row.failed,
      skipped: row.skipped,
      aborted,
      abortMessage: row.abort_message,
      abortMessageTruncated: row.abort_truncated === 1,
      ranAt: row.ran_at,
      receivedAt: row.received_at,
      durationSeconds: row.duration_seconds,
      version: row.version,
      logUrl: row.log_url,
      failures: of("failed"),
      passedTests: of("passed"),
      skippedTests: of("skipped"),
    }
  })
}

const now = () => new Date().toISOString()

// ---------- Reading ----------

/** The newest run per name with its details, failing names first, then alphabetical (AC-8). */
export function latestRuns(db: Database, milestoneId: number): LatestRunView[] {
  const rows = db
    .prepare(
      `${LATEST_RUNS}
       SELECT ${RUN_COLUMNS},
         (SELECT COUNT(*) - 1 FROM latest o WHERE o.name_key = latest.name_key) AS older
       FROM latest WHERE rank = 1`,
    )
    .all(JSON.stringify([milestoneId])) as (RunRow & { older: number })[]
  const runs = toRuns(db, rows)
  return sortLatestRuns(runs.map((run, i) => ({ ...run, olderRuns: rows[i].older })))
}

/** All runs of one name, newest first (AC-10). The first one is the current run. */
export function runsOfName(db: Database, milestoneId: number, name: string): RunView[] {
  const rows = db
    .prepare(
      `SELECT ${RUN_COLUMNS} FROM automated_runs WHERE milestone_id = ? AND name_key = ?
       ORDER BY ran_at DESC, id DESC`,
    )
    .all(milestoneId, nameKey(name)) as RunRow[]
  return toRuns(db, rows)
}

export function runByKey(db: Database, milestoneId: number, key: string): RunView | null {
  const row = db
    .prepare(`SELECT ${RUN_COLUMNS} FROM automated_runs WHERE milestone_id = ? AND run_key = ?`)
    .get(milestoneId, key) as RunRow | undefined
  return row ? toRuns(db, [row])[0] : null
}

export function runById(db: Database, runId: number): (RunView & { milestoneId: number }) | null {
  const row = db.prepare(`SELECT ${RUN_COLUMNS} FROM automated_runs WHERE id = ?`).get(runId) as
    | RunRow
    | undefined
  return row ? { ...toRuns(db, [row])[0], milestoneId: row.milestone_id } : null
}

/** Number of single tests stored with a run, for the preview before deleting (AC-15). */
export function testCount(db: Database, runId: number): number {
  return (db.prepare("SELECT COUNT(*) AS n FROM run_tests WHERE run_id = ?").get(runId) as { n: number }).n
}

// ---------- Writing ----------

/**
 * Stores a checked run. The same key with the same name replaces the run completely; with another
 * name it is refused (AC-5). The same run twice stays one entry (EC-1).
 */
export function recordRun(
  db: Database,
  milestoneId: number,
  run: CheckedRun,
): Result<{ replaced: boolean; run: RunView }> {
  return transaction(db, () => {
    const writable = requireWritableMilestone(db, milestoneId)
    if (!writable.ok) return writable
    const existing = db
      .prepare("SELECT id, name, name_key FROM automated_runs WHERE milestone_id = ? AND run_key = ?")
      .get(milestoneId, run.key) as { id: number; name: string; name_key: string } | undefined
    if (existing && existing.name_key !== run.nameKey) {
      return {
        ok: false,
        status: 422,
        error: `The key “${run.key}” already belongs to the run “${existing.name}” in this milestone, not to “${run.name}”. Nothing was saved. Use another key for this run, or the name “${existing.name}” to replace that run.`,
      } as const
    }
    if (existing) db.prepare("DELETE FROM automated_runs WHERE id = ?").run(existing.id)
    const inserted = db
      .prepare(
        `INSERT INTO automated_runs (milestone_id, run_key, name, name_key, passed, failed, skipped,
           aborted, abort_message, abort_truncated, ran_at, received_at, duration_seconds, version, log_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        milestoneId,
        run.key,
        run.name,
        run.nameKey,
        run.passed,
        run.failed,
        run.skipped,
        run.aborted ? 1 : 0,
        run.abortMessage,
        run.abortMessageTruncated ? 1 : 0,
        run.ranAt,
        now(),
        run.durationSeconds,
        run.version,
        run.logUrl,
      )
    const runId = Number(inserted.lastInsertRowid)
    const insertTest = db.prepare(
      "INSERT INTO run_tests (run_id, position, status, name, message, truncated) VALUES (?, ?, ?, ?, ?, ?)",
    )
    run.tests.forEach((test, position) =>
      insertTest.run(runId, position, test.status, test.name, test.message, test.truncated ? 1 : 0),
    )
    return { ok: true, value: { replaced: !!existing, run: runById(db, runId)! } }
  })
}

/** Deletes a run with all its details; refused in a completed milestone (AC-15, AC-16). */
export function deleteRun(
  db: Database,
  runId: number,
  milestoneId?: number,
): Result<{ deleted: true; milestoneId: number }> {
  return transaction(db, () => {
    const row = db.prepare("SELECT milestone_id FROM automated_runs WHERE id = ?").get(runId) as
      | { milestone_id: number }
      | undefined
    if (!row || (milestoneId !== undefined && row.milestone_id !== milestoneId)) {
      return { ok: false, status: 404, error: RUN_MESSAGES.runGone } as const
    }
    const writable = requireWritableMilestone(db, row.milestone_id)
    if (!writable.ok) return writable
    db.prepare("DELETE FROM automated_runs WHERE id = ?").run(runId)
    return { ok: true, value: { deleted: true, milestoneId: row.milestone_id } }
  })
}
