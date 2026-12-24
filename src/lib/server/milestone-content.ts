import type { Database } from "./database"

/**
 * What a milestone contains. Test cases (PROJ-3/PROJ-4) and automated runs (PROJ-6) do not exist
 * yet, so every number is 0. Those features fill in the counts here; all confirmations
 * (complete, delete) and the progress already read from this one place.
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
  _db: Database,
  milestoneIds: readonly number[],
): Map<number, MilestoneContent> {
  return new Map(milestoneIds.map((id) => [id, { ...EMPTY_CONTENT }]))
}

export function contentOfMilestone(db: Database, milestoneId: number): MilestoneContent {
  return contentOfMilestones(db, [milestoneId]).get(milestoneId) ?? { ...EMPTY_CONTENT }
}
