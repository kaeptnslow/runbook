import type { Database } from "./database"

/**
 * What a milestone contains. Manual cases come from PROJ-3, their status is the newest result
 * (PROJ-4); automated runs come from PROJ-6. All confirmations (complete, delete), the progress
 * and the navigation read from this one place (PROJ-3 AC-11, PROJ-4 AC-16). The progress only
 * uses the case numbers (PROJ-6 AC-7).
 */
export type MilestoneContent = {
  cases: number
  passed: number
  failed: number
  skipped: number
  open: number
  /** All stored automated runs, including older ones of the same name. */
  runs: number
  /** Names whose newest run failed or did not finish (PROJ-6 AC-11, AC-13). */
  failedRuns: number
}

export const EMPTY_CONTENT: MilestoneContent = {
  cases: 0,
  passed: 0,
  failed: 0,
  skipped: 0,
  open: 0,
  runs: 0,
  failedRuns: 0,
}

export function contentOfMilestones(
  db: Database,
  milestoneIds: readonly number[],
): Map<number, MilestoneContent> {
  const result = new Map(milestoneIds.map((id) => [id, { ...EMPTY_CONTENT }]))
  if (milestoneIds.length === 0) return result
  const rows = db
    .prepare(
      `SELECT c.milestone_id AS id, COALESCE(r.status, 'open') AS status, COUNT(*) AS n
       FROM test_cases c
       LEFT JOIN results r ON r.id = (SELECT MAX(id) FROM results WHERE case_id = c.id)
       WHERE c.milestone_id IN (SELECT value FROM json_each(?))
       GROUP BY c.milestone_id, COALESCE(r.status, 'open')`,
    )
    .all(JSON.stringify(milestoneIds)) as {
    id: number
    status: "passed" | "failed" | "skipped" | "open"
    n: number
  }[]
  for (const { id, status, n } of rows) {
    const content = result.get(id)
    if (content) {
      content.cases += n
      content[status] += n
    }
  }
  const runRows = db
    .prepare(
      `SELECT milestone_id AS id, COUNT(*) AS n FROM automated_runs
       WHERE milestone_id IN (SELECT value FROM json_each(?)) GROUP BY milestone_id`,
    )
    .all(JSON.stringify(milestoneIds)) as { id: number; n: number }[]
  for (const { id, n } of runRows) {
    const content = result.get(id)
    if (content) content.runs = n
  }
  const failedRows = db
    .prepare(
      `${LATEST_RUNS}
       SELECT milestone_id AS id, COUNT(*) AS n FROM latest
       WHERE rank = 1 AND (aborted = 1 OR failed > 0) GROUP BY milestone_id`,
    )
    .all(JSON.stringify(milestoneIds)) as { id: number; n: number }[]
  for (const { id, n } of failedRows) {
    const content = result.get(id)
    if (content) content.failedRuns = n
  }
  return result
}

/**
 * Runs of the given milestones (JSON array as the only parameter), ranked per name: rank 1 is the
 * newest by time of the run, the later entered one wins on the same time (PROJ-6 EC-2, EC-4).
 */
export const LATEST_RUNS = `WITH latest AS (
  SELECT r.*, ROW_NUMBER() OVER (
    PARTITION BY r.milestone_id, r.name_key ORDER BY r.ran_at DESC, r.id DESC
  ) AS rank
  FROM automated_runs r WHERE r.milestone_id IN (SELECT value FROM json_each(?))
)`

export type FailingRun = { name: string; outcome: "failed" | "aborted"; failed: number }

/** Names whose newest run failed or did not finish, alphabetically (PROJ-6 AC-13). */
export function failingRuns(db: Database, milestoneId: number): FailingRun[] {
  const rows = db
    .prepare(
      `${LATEST_RUNS}
       SELECT name, aborted, failed FROM latest
       WHERE rank = 1 AND (aborted = 1 OR failed > 0)`,
    )
    .all(JSON.stringify([milestoneId])) as { name: string; aborted: number; failed: number }[]
  return rows
    .map((r) => ({ name: r.name, outcome: r.aborted ? ("aborted" as const) : ("failed" as const), failed: r.failed }))
    .sort((a, b) => collator.compare(a.name, b.name))
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true })

/**
 * Marker of the runs of a milestone: any new, replaced or deleted run changes it. The confirmation
 * to complete repeats it, so a run that arrives while the question is open stops the completion
 * (PROJ-6 EC-6).
 */
export function runsStamp(db: Database, milestoneId: number): string {
  const row = db
    .prepare("SELECT COUNT(*) AS n, COALESCE(MAX(id), 0) AS top FROM automated_runs WHERE milestone_id = ?")
    .get(milestoneId) as { n: number; top: number }
  return `${row.n}:${row.top}`
}

export const EMPTY_RUNS_STAMP = "0:0"

export function contentOfMilestone(db: Database, milestoneId: number): MilestoneContent {
  return contentOfMilestones(db, [milestoneId]).get(milestoneId) ?? { ...EMPTY_CONTENT }
}
