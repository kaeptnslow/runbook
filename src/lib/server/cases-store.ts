import {
  autoCaseKey,
  caseProblems,
  normalizeCaseInput,
  groupKey,
  instructionsChanged,
  sameContent,
  type CaseInput,
  type CaseKind,
  type CaseStep,
  type CaseView,
} from "../cases.rules"
import { transaction, type Database } from "./database"
import { latestResults, recordInstructionsChange } from "./results-store"
import { requireWritableMilestone, type Failure, type Result } from "./store"

/** Data access and rules for manual test cases (PROJ-3). Every rule is enforced here. */

export const CASE_MESSAGES = {
  caseGone: "This case no longer exists",
  keyInUse: "This ID is already used in this milestone",
  stale: "This case was changed in another window. Load the latest version to continue.",
  sameMilestone: "Choose another milestone",
  otherProject: "Cases can only be moved within the same project",
  targetGone: "The target milestone no longer exists",
  requestUsed: "This request was already used for another milestone",
} as const

type CaseRow = {
  id: number
  milestone_id: number
  kind: CaseKind
  title: string
  group_name: string
  preparation: string
  steps: string
  criterion: string
  test_account: string
  case_key: string
  revision: number
  instructions_revision: number
}

const COLUMNS =
  "id, milestone_id, kind, title, group_name, preparation, steps, criterion, test_account, case_key, revision, instructions_revision"

function parseSteps(json: string): CaseStep[] {
  try {
    const value = JSON.parse(json) as unknown
    if (!Array.isArray(value)) return []
    return value.map((s: { action?: unknown; expected?: unknown }) => ({
      action: typeof s?.action === "string" ? s.action : "",
      expected: typeof s?.expected === "string" ? s.expected : "",
    }))
  } catch {
    return []
  }
}

const toCase = (row: CaseRow): CaseView => ({
  id: row.id,
  milestoneId: row.milestone_id,
  kind: row.kind,
  title: row.title,
  group: row.group_name,
  preparation: row.preparation,
  steps: parseSteps(row.steps),
  criterion: row.criterion,
  testAccount: row.test_account,
  key: row.case_key,
  revision: row.revision,
  instructionsRevision: row.instructions_revision,
  status: "open",
  result: null,
  changed: false,
})

/** Adds the newest result of each case: its status, comment and images (PROJ-4). */
function withResults(db: Database, cases: CaseView[]): CaseView[] {
  const latest = latestResults(
    db,
    cases.map((c) => c.id),
  )
  return cases.map((c) => {
    const result = latest.get(c.id) ?? null
    return {
      ...c,
      status: result?.status ?? "open",
      result,
      changed: result?.origin === "change",
    }
  })
}

const caseOf = (db: Database, row: CaseRow) => withResults(db, [toCase(row)])[0]

const now = () => new Date().toISOString()

const caseGone = (): Failure => ({ ok: false, status: 404, error: CASE_MESSAGES.caseGone })
/** One of several selected cases is gone: nothing happened to any of them (EC-2, EC-5). */
const someCaseGone = (done: "moved" | "deleted"): Failure => ({
  ok: false,
  status: 404,
  error: `One of the selected cases no longer exists. Nothing was ${done}.`,
})

function isUniqueViolation(error: unknown, column: string): boolean {
  return (
    error instanceof Error &&
    /UNIQUE constraint failed/i.test(error.message) &&
    error.message.includes(column)
  )
}

function getCaseRow(db: Database, id: number): CaseRow | undefined {
  return db.prepare(`SELECT ${COLUMNS} FROM test_cases WHERE id = ?`).get(id) as CaseRow | undefined
}

export function getCase(db: Database, id: number): CaseView | null {
  const row = getCaseRow(db, id)
  return row ? caseOf(db, row) : null
}

/** All cases of a milestone in the order of creation (AC-7). */
export function listCases(db: Database, milestoneId: number): CaseView[] {
  return withResults(
    db,
    (
      db
        .prepare(`SELECT ${COLUMNS} FROM test_cases WHERE milestone_id = ? ORDER BY id`)
        .all(milestoneId) as CaseRow[]
    ).map(toCase),
  )
}

/** Next free "case-<n>" in the project; skips numbers a custom key already uses (AC-5). */
function nextAutoKey(db: Database, projectId: string): string {
  const { next_case_number: start } = db
    .prepare("SELECT next_case_number FROM projects WHERE id = ?")
    .get(projectId) as { next_case_number: number }
  const used = db.prepare(
    "SELECT 1 FROM test_cases c JOIN milestones m ON m.id = c.milestone_id WHERE m.project_id = ? AND c.case_key = ? LIMIT 1",
  )
  let n = start
  while (used.get(projectId, autoCaseKey(n))) n++
  db.prepare("UPDATE projects SET next_case_number = ? WHERE id = ?").run(n + 1, projectId)
  return autoCaseKey(n)
}

const duplicateKey = (): Failure => ({
  ok: false,
  status: 409,
  code: "duplicate",
  error: CASE_MESSAGES.keyInUse,
  fieldErrors: { key: CASE_MESSAGES.keyInUse },
})

/** Creates a case in an open milestone; the same request ID never creates a second one (EC-3). */
export function createCase(
  db: Database,
  milestoneId: number,
  input: CaseInput & { key: string; requestId?: string },
): Result<CaseView> {
  return transaction(db, () => {
    const writable = requireWritableMilestone(db, milestoneId)
    if (!writable.ok) return writable
    if (input.requestId) {
      const existing = db
        .prepare(`SELECT ${COLUMNS} FROM test_cases WHERE create_token = ?`)
        .get(input.requestId) as CaseRow | undefined
      if (existing && existing.milestone_id === milestoneId) {
        return { ok: true, value: caseOf(db, existing) }
      }
      if (existing) {
        return { ok: false, status: 400, error: CASE_MESSAGES.requestUsed } as const
      }
    }
    const key = input.key !== "" ? input.key : nextAutoKey(db, writable.value.projectId)
    const created = now()
    try {
      const result = db
        .prepare(
          `INSERT INTO test_cases (milestone_id, kind, title, group_name, group_key, preparation, steps,
            criterion, test_account, case_key, create_token, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          milestoneId,
          input.kind,
          input.title,
          input.group,
          groupKey(input.group),
          input.preparation,
          JSON.stringify(input.steps),
          input.criterion,
          input.testAccount,
          key,
          input.requestId ?? null,
          created,
          created,
        )
      return { ok: true, value: caseOf(db, getCaseRow(db, Number(result.lastInsertRowid))!) }
    } catch (error) {
      if (isUniqueViolation(error, "case_key")) return duplicateKey()
      throw error
    }
  })
}

/**
 * Changes everything but the key (AC-13). Without a difference nothing changes (AC-16). A save
 * based on an older revision is refused and returns the current case (EC-1). The instructions
 * revision only rises when preparation, steps or expected results change (AC-14, AC-15).
 */
export function updateCase(
  db: Database,
  caseId: number,
  changes: Partial<CaseInput> & { expectedRevision: number; keepResult?: boolean },
): Result<CaseView> {
  return transaction(db, () => {
    const row = getCaseRow(db, caseId)
    if (!row) return caseGone()
    const writable = requireWritableMilestone(db, row.milestone_id)
    if (!writable.ok) return writable
    const current = caseOf(db, row)
    // Omitted fields keep their value; the merged case must satisfy every limit (AC-4).
    const { expectedRevision, keepResult = false, ...fields } = changes
    const defined = Object.fromEntries(
      Object.entries(fields).filter(([, value]) => value !== undefined),
    ) as Partial<CaseInput>
    const input = normalizeCaseInput({
      kind: defined.kind ?? current.kind,
      title: defined.title ?? current.title,
      group: defined.group ?? current.group,
      preparation: defined.preparation ?? current.preparation,
      steps: defined.steps ?? current.steps,
      criterion: defined.criterion ?? current.criterion,
      testAccount: defined.testAccount ?? current.testAccount,
    })
    const problems = caseProblems(input)
    if (Object.keys(problems).length > 0) {
      return { ok: false, status: 400, error: Object.values(problems)[0], fieldErrors: problems }
    }
    if (sameContent(current, input)) return { ok: true, value: current }
    if (row.revision !== expectedRevision) {
      return { ok: false, status: 409, code: "stale", error: CASE_MESSAGES.stale, current }
    }
    const changed = instructionsChanged(current, input)
    db.prepare(
      `UPDATE test_cases SET kind = ?, title = ?, group_name = ?, group_key = ?, preparation = ?, steps = ?,
        criterion = ?, test_account = ?, revision = revision + 1,
        instructions_revision = instructions_revision + ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      input.kind,
      input.title,
      input.group,
      groupKey(input.group),
      input.preparation,
      JSON.stringify(input.steps),
      input.criterion,
      input.testAccount,
      changed ? 1 : 0,
      now(),
      caseId,
    )
    // A rated case goes back to "Open" unless "Keep result" was chosen (PROJ-3 AC-14, AC-15).
    if (changed && !keepResult) recordInstructionsChange(db, caseId)
    return { ok: true, value: caseOf(db, getCaseRow(db, caseId)!) }
  })
}

/** All requested cases, or a failure when one of them is no longer in the milestone (EC-2). */
function casesInMilestone(db: Database, milestoneId: number, caseIds: readonly number[]) {
  const rows = caseIds.map((id) => getCaseRow(db, id))
  if (rows.some((r) => !r || r.milestone_id !== milestoneId)) return null
  return rows as CaseRow[]
}

/**
 * Moves cases with content, key and everything attached to them into another open milestone of
 * the same project, all or none (AC-17, AC-18, EC-4, EC-5).
 */
export function moveCases(
  db: Database,
  sourceMilestoneId: number,
  caseIds: readonly number[],
  targetMilestoneId: number,
): Result<{ moved: number }> {
  return transaction(db, () => {
    const source = requireWritableMilestone(db, sourceMilestoneId)
    if (!source.ok) return source
    if (targetMilestoneId === sourceMilestoneId) {
      return { ok: false, status: 400, error: CASE_MESSAGES.sameMilestone } as const
    }
    const target = requireWritableMilestone(db, targetMilestoneId)
    if (!target.ok) {
      return target.status === 404
        ? ({ ok: false, status: 404, error: CASE_MESSAGES.targetGone } as const)
        : target
    }
    if (target.value.projectId !== source.value.projectId) {
      return { ok: false, status: 400, error: CASE_MESSAGES.otherProject } as const
    }
    const rows = casesInMilestone(db, sourceMilestoneId, caseIds)
    if (!rows) return caseIds.length === 1 ? caseGone() : someCaseGone("moved")
    const taken = db.prepare("SELECT 1 FROM test_cases WHERE milestone_id = ? AND case_key = ?")
    const conflicts = rows.filter((r) => taken.get(targetMilestoneId, r.case_key))
    if (conflicts.length > 0) {
      return {
        ok: false,
        status: 409,
        code: "conflict",
        error: `${conflicts.length === 1 ? "This case has an ID that already exists" : "These cases have IDs that already exist"} in “${target.value.name}”. Nothing was moved: ${conflicts.map((c) => `${c.title} (${c.case_key})`).join(", ")}`,
        cases: conflicts.map((c) => ({ id: c.id, title: c.title, key: c.case_key })),
      }
    }
    const move = db.prepare("UPDATE test_cases SET milestone_id = ? WHERE id = ?")
    for (const r of rows) move.run(targetMilestoneId, r.id)
    return { ok: true, value: { moved: rows.length } }
  })
}

/** Deletes cases with everything attached to them, all or none (AC-19, EC-5). */
export function deleteCases(
  db: Database,
  milestoneId: number,
  caseIds: readonly number[],
): Result<{ deleted: number }> {
  return transaction(db, () => {
    const writable = requireWritableMilestone(db, milestoneId)
    if (!writable.ok) return writable
    const rows = casesInMilestone(db, milestoneId, caseIds)
    if (!rows) return caseIds.length === 1 ? caseGone() : someCaseGone("deleted")
    const remove = db.prepare("DELETE FROM test_cases WHERE id = ?")
    for (const r of rows) remove.run(r.id)
    return { ok: true, value: { deleted: rows.length } }
  })
}

/** Other open milestones of the project, newest first, as move targets (AC-17, EC-9). */
export function moveTargets(db: Database, projectId: string, exceptMilestoneId: number) {
  return db
    .prepare(
      "SELECT id, name FROM milestones WHERE project_id = ? AND status = 'open' AND id != ? ORDER BY id DESC",
    )
    .all(projectId, exceptMilestoneId)
    .map((row) => ({ id: Number(row.id), name: String(row.name) }))
}
