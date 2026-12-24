import type { Database } from "./database"

/**
 * What a milestone contains. Manual cases come from PROJ-3; results (PROJ-4) and automated runs
 * (PROJ-6) do not exist yet, so every case is open and runs are 0. All confirmations (complete,
 * delete), the progress and the navigation read from this one place (PROJ-3 AC-11).
 */
export type MilestoneContent = {
  cases: number
  passed: number
  failed: number
  skipped: number
  open: number
  runs: number
}

export const EMPTY_CONTENT: MilestoneContent = {
  cases: 0,
  passed: 0,
  failed: 0,
  skipped: 0,
  open: 0,
  runs: 0,
}

export function contentOfMilestones(
  db: Database,
  milestoneIds: readonly number[],
): Map<number, MilestoneContent> {
  const result = new Map(milestoneIds.map((id) => [id, { ...EMPTY_CONTENT }]))
  if (milestoneIds.length === 0) return result
  const rows = db
    .prepare(
      "SELECT milestone_id AS id, COUNT(*) AS n FROM test_cases WHERE milestone_id IN (SELECT value FROM json_each(?)) GROUP BY milestone_id",
    )
    .all(JSON.stringify(milestoneIds)) as { id: number; n: number }[]
  for (const { id, n } of rows) {
    const content = result.get(id)
    if (content) {
      content.cases = n
      content.open = n
    }
  }
  return result
}

export function contentOfMilestone(db: Database, milestoneId: number): MilestoneContent {
  return contentOfMilestones(db, [milestoneId]).get(milestoneId) ?? { ...EMPTY_CONTENT }
}
