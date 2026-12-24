import { CASE_STATUS_LABEL, type CaseStatus } from "../case-status"
import {
  caseKeyProblem,
  caseProblems,
  normalizeCaseInput,
  normalizeLine,
  type CaseInput,
  type CaseView,
} from "../cases.rules"
import {
  MCP_ORIGIN,
  caseVersion,
  confirmationToken,
  isReadyForRetest,
  noteProblem,
  page,
} from "../mcp.rules"
import type { upsertCaseSchema } from "../mcp.schema"
import { nameKey, nameProblem, normalizeName } from "../names.rules"
import { normalizeComment, type ResultView } from "../results.rules"
import type { z } from "zod"
import { createCase, getCase, listCases, updateCase, deleteCases as deleteCaseRows } from "./cases-store"
import { transaction, type Database } from "./database"
import { contentOfMilestone, failingRuns, runsStamp } from "./milestone-content"
import { attachmentCounts, caseHistory, recordMcpResult } from "./results-store"
import {
  completeMilestone as completeMilestoneRow,
  createMilestone as createMilestoneRow,
  deleteMilestone as deleteMilestoneRow,
  deleteProject as deleteProjectRow,
  getProject,
  projectDeletionCounts,
  renameMilestone as renameMilestoneRow,
  reopenMilestone as reopenMilestoneRow,
  type Failure,
  type Milestone,
  type MilestoneStatus,
} from "./store"

/**
 * The commands of the MCP access (PROJ-5). Every command names a project ID and only reads and
 * changes content of that project (AC-2, AC-3). Writing goes through the stores of PROJ-2 to
 * PROJ-4, so limits, read-only completed milestones and "instructions changed" apply exactly as in
 * the UI (AC-5, AC-9, AC-20).
 */

export type McpImage = { label: string; token: string }

export type McpOutcome =
  | { ok: true; value: Record<string, unknown>; images?: McpImage[] }
  | { ok: false; error: string; details?: Record<string, unknown> }

export const fail = (error: string, details?: Record<string, unknown>): McpOutcome => ({
  ok: false,
  error,
  details,
})

/** Thrown inside a transaction to roll back everything and report the failure (AC-7, EC-3). */
class Abort extends Error {
  constructor(readonly outcome: McpOutcome) {
    super("aborted")
  }
}

export function fromFailure(failure: Failure, prefix = ""): McpOutcome {
  const { ok: _ok, status: _status, error, ...rest } = failure
  void _ok
  void _status
  return fail(`${prefix}${error}`, Object.keys(rest).length > 0 ? rest : undefined)
}

const NOTHING_CHANGED = " Nothing was changed."

// ---------- Lookups, always scoped to the project (AC-3) ----------

export type MilestoneRow = {
  id: number
  name: string
  status: MilestoneStatus
  created_at: string
  completed_at: string | null
}

function projectExists(db: Database, projectId: string): boolean {
  return !!db.prepare("SELECT 1 FROM projects WHERE id = ?").get(projectId)
}

const unknownProject = (projectId: string) =>
  fail(
    `Unknown project ID “${projectId}”. Nothing was read or changed. Use the project ID shown under “Connect” on the project page in Runbook.`,
  )

function milestonesOf(db: Database, projectId: string): MilestoneRow[] {
  return db
    .prepare(
      `SELECT id, name, status, created_at, completed_at FROM milestones WHERE project_id = ?
       ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, id DESC`,
    )
    .all(projectId) as MilestoneRow[]
}

function existingMilestonesText(db: Database, projectId: string): string {
  const all = milestonesOf(db, projectId)
  if (all.length === 0) return "This project has no milestones yet."
  return `Existing milestones: ${all.map((m) => `“${m.name}” (${m.status})`).join(", ")}.`
}

export type Scope = { projectId: string; milestone: MilestoneRow }

/** Project and milestone by name; the failure names the existing milestones (AC-2, AC-11). */
export function findMilestone(
  db: Database,
  projectId: string,
  name: string,
  nothing = " Nothing was read or changed.",
): { ok: true; scope: Scope } | { ok: false; outcome: McpOutcome } {
  if (!projectExists(db, projectId)) return { ok: false, outcome: unknownProject(projectId) }
  const row = db
    .prepare(
      "SELECT id, name, status, created_at, completed_at FROM milestones WHERE project_id = ? AND name_key = ?",
    )
    .get(projectId, nameKey(name)) as MilestoneRow | undefined
  if (!row) {
    return {
      ok: false,
      outcome: fail(
        `Milestone “${normalizeName(name)}” not found in project “${projectId}”.${nothing} ${existingMilestonesText(db, projectId)}`,
        {
          milestones: milestonesOf(db, projectId).map((m) => ({ name: m.name, status: m.status })),
        },
      ),
    }
  }
  return { ok: true, scope: { projectId, milestone: row } }
}

export const COMPLETED =
  "This milestone is completed and read-only. Reopen it (reopen_milestone) to make changes."

function requireOpen(scope: Scope): McpOutcome | null {
  return scope.milestone.status === "completed"
    ? fail(`${COMPLETED}${NOTHING_CHANGED}`, { milestone: scope.milestone.name })
    : null
}

function caseByKey(db: Database, milestoneId: number, key: string): CaseView | null {
  const row = db
    .prepare("SELECT id FROM test_cases WHERE milestone_id = ? AND case_key = ?")
    .get(milestoneId, normalizeLine(key)) as { id: number } | undefined
  return row ? getCase(db, row.id) : null
}

const caseNotFound = (key: string, milestone: string, nothing = " Nothing was read or changed.") =>
  fail(`No case with key “${normalizeLine(key)}” in milestone “${milestone}”.${nothing}`)

// ---------- Views ----------

function milestoneView(db: Database, row: MilestoneRow | Milestone) {
  const content = contentOfMilestone(db, row.id)
  const completedAt = "completed_at" in row ? row.completed_at : row.completedAt
  return {
    name: row.name,
    status: row.status,
    completedAt,
    counts: {
      cases: content.cases,
      open: content.open,
      passed: content.passed,
      failed: content.failed,
      skipped: content.skipped,
      runs: content.runs,
      failedRuns: content.failedRuns,
    },
  }
}

function resultFields(result: ResultView | null) {
  return {
    status: result?.status ?? "open",
    comment: result?.comment ?? "",
    ratedAt: result?.createdAt ?? null,
    origin: result ? MCP_ORIGIN[result.origin] : null,
    readyForRetest: isReadyForRetest(result),
  }
}

/** A case as list_cases and get_case return it (AC-12). */
function caseSummary(c: CaseView) {
  return {
    key: c.key,
    title: c.title,
    kind: c.kind,
    group: c.group,
    preparation: c.preparation,
    steps: c.steps,
    criterion: c.criterion,
    testAccount: c.testAccount,
    ...resultFields(c.result),
    imageCount: c.result?.screenshots.length ?? 0,
    version: versionOf(c),
  }
}

function versionOf(c: CaseView): string {
  return caseVersion({
    revision: c.revision,
    resultId: c.result?.id ?? null,
    commentRevision: c.result?.commentRevision ?? null,
    images: c.result?.screenshots.length ?? 0,
  })
}

/**
 * Which cases in which state a preview covered (EC-2): IDs, revisions, newest results and image
 * counts. Part of the confirmation value, so swapped content no longer matches even when the
 * numbers stay the same.
 */
function contentStamp(db: Database, caseIds: readonly number[]): string {
  if (caseIds.length === 0) return ""
  const rows = db
    .prepare(
      `SELECT c.id, c.revision,
         (SELECT MAX(r.id) FROM results r WHERE r.case_id = c.id) AS result,
         (SELECT COUNT(*) FROM screenshots s WHERE s.case_id = c.id) AS images
       FROM test_cases c WHERE c.id IN (SELECT value FROM json_each(?)) ORDER BY c.id`,
    )
    .all(JSON.stringify(caseIds)) as { id: number; revision: number; result: number | null; images: number }[]
  return rows.map((r) => `${r.id}:${r.revision}:${r.result ?? 0}:${r.images}`).join(",")
}

// ---------- Milestones (AC-4 to AC-6) ----------

export function listMilestones(db: Database, projectId: string): McpOutcome {
  const project = getProject(db, projectId)
  if (!project) return unknownProject(projectId)
  return {
    ok: true,
    value: {
      project: { id: project.id, name: project.name },
      milestones: milestonesOf(db, projectId).map((m) => milestoneView(db, m)),
    },
  }
}

function checkedName(raw: string): { ok: true; name: string } | { ok: false; outcome: McpOutcome } {
  const name = normalizeName(raw)
  const problem = nameProblem(name)
  return problem ? { ok: false, outcome: fail(`${problem}.${NOTHING_CHANGED}`) } : { ok: true, name }
}

export function createMilestone(db: Database, projectId: string, rawName: string): McpOutcome {
  if (!projectExists(db, projectId)) return unknownProject(projectId)
  const checked = checkedName(rawName)
  if (!checked.ok) return checked.outcome
  const created = createMilestoneRow(db, projectId, checked.name)
  if (!created.ok) {
    // A repeated command (EC-1): there is never a second milestone with this name.
    const existing = findMilestone(db, projectId, checked.name)
    if (existing.ok) {
      const row = existing.scope.milestone
      // Same open milestone, same spelling: the goal is reached, nothing to do.
      if (row.status === "open" && row.name === checked.name) {
        return {
          ok: true,
          value: {
            created: false,
            alreadyExists: true,
            message: `The open milestone “${row.name}” already existed.${NOTHING_CHANGED}`,
            milestone: milestoneView(db, row),
          },
        }
      }
    }
    return fail(
      `${created.error}.${NOTHING_CHANGED}`,
      existing.ok ? { existing: milestoneView(db, existing.scope.milestone) } : undefined,
    )
  }
  return { ok: true, value: { created: true, milestone: milestoneView(db, created.value) } }
}

export function renameMilestone(
  db: Database,
  projectId: string,
  milestone: string,
  rawName: string,
): McpOutcome {
  const found = findMilestone(db, projectId, milestone, NOTHING_CHANGED)
  if (!found.ok) return found.outcome
  const closed = requireOpen(found.scope)
  if (closed) return closed
  const checked = checkedName(rawName)
  if (!checked.ok) return checked.outcome
  const renamed = renameMilestoneRow(db, found.scope.milestone.id, checked.name)
  if (!renamed.ok) return fromFailure({ ...renamed, error: `${renamed.error.replace(/\.$/, "")}.${NOTHING_CHANGED}` })
  return { ok: true, value: { renamed: true, milestone: milestoneView(db, renamed.value) } }
}

export function completeMilestone(
  db: Database,
  projectId: string,
  milestone: string,
  confirm: string | undefined,
): McpOutcome {
  return transaction(db, () => {
    const found = findMilestone(db, projectId, milestone, NOTHING_CHANGED)
    if (!found.ok) return found.outcome
    const row = found.scope.milestone
    if (row.status === "completed") {
      return {
        ok: true,
        value: { completed: true, alreadyCompleted: true, milestone: milestoneView(db, row) },
      }
    }
    const { open, failed, failedRuns } = contentOfMilestone(db, row.id)
    const counts = { open, failed, failedRuns }
    const stamp = runsStamp(db, row.id)
    const failing = failingRuns(db, row.id)
    const unfinished = listCases(db, row.id)
      .filter((c) => c.status === "open" || c.status === "failed")
      .map((c) => c.id)
    // The runs marker is part of the token: a run arriving after the preview stops it (PROJ-6 EC-6).
    const token = confirmationToken(
      "complete_milestone",
      `${projectId}/${row.id}/${contentStamp(db, unfinished)}/runs:${stamp}`,
      counts,
    )
    // A stale confirmation never completes, also when nothing needs confirming any more (PROJ-6 EC-6).
    if ((open + failed + failedRuns > 0 || confirm !== undefined) && confirm !== token) {
      const parts: string[] = []
      if (open + failed > 0) parts.push(`still has ${open} open and ${failed} failed cases`)
      if (failedRuns > 0) {
        parts.push(
          `has failed automated runs: the newest run failed for ${failedRuns === 1 ? "1 name" : `${failedRuns} names`}: ${failing
            .map((r) => `“${r.name}”${r.outcome === "aborted" ? " (did not finish)" : ` (${r.failed} failed)`}`)
            .join(", ")}`,
        )
      }
      const message = `Milestone “${row.name}” ${parts.join(", and ")}.`
      const failedRunList = failing.map((r) => ({
        name: r.name,
        result: r.outcome === "aborted" ? "did-not-finish" : "failed",
        failed: r.failed,
      }))
      if (confirm !== undefined) {
        return fail(
          `The confirmation value does not match the current content: it is wrong, or cases or automated runs changed since the preview. ${message} Nothing was completed. Check the numbers and confirm again with the new confirmation value.`,
          { counts, failedRuns: failedRunList, confirmation: token },
        )
      }
      return {
        ok: true,
        value: {
          completed: false,
          needsConfirmation: true,
          message: `${message} To complete it anyway, call complete_milestone again with confirm set to the confirmation value.`,
          counts,
          failedRuns: failedRunList,
          confirmation: token,
        },
      }
    }
    const done = completeMilestoneRow(db, row.id, { ...counts, runsStamp: stamp })
    if (!done.ok) return fromFailure(done)
    return { ok: true, value: { completed: true, milestone: milestoneView(db, done.value) } }
  })
}

export function reopenMilestone(db: Database, projectId: string, milestone: string): McpOutcome {
  const found = findMilestone(db, projectId, milestone, NOTHING_CHANGED)
  if (!found.ok) return found.outcome
  const reopened = reopenMilestoneRow(db, found.scope.milestone.id)
  if (!reopened.ok) return fromFailure(reopened)
  return { ok: true, value: { reopened: true, milestone: milestoneView(db, reopened.value) } }
}

// ---------- Cases (AC-7 to AC-11) ----------

type UpsertCase = z.output<typeof upsertCaseSchema>

/** Saves up to 100 cases by key in one unit: all or none (AC-7, AC-8, AC-10, EC-3). */
export function upsertCases(
  db: Database,
  projectId: string,
  milestone: string,
  cases: readonly UpsertCase[],
): McpOutcome {
  const found = findMilestone(db, projectId, milestone, " Nothing was saved.")
  if (!found.ok) return found.outcome
  if (found.scope.milestone.status === "completed") {
    return fail(`${COMPLETED} Nothing was saved.`, { milestone: found.scope.milestone.name })
  }
  const milestoneId = found.scope.milestone.id

  // Checks that need no database first: key present and valid, no key twice (EC-3).
  const seen = new Map<string, number>()
  for (const [index, item] of cases.entries()) {
    const key = normalizeLine(item.key)
    const label = `Case ${index + 1}${key ? ` (key “${key}”)` : ""}`
    if (key === "") return fail(`${label}: key is required for every case. Nothing was saved.`)
    const problem = caseKeyProblem(key)
    if (problem) return fail(`${label}: key: ${problem}. Nothing was saved.`)
    const first = seen.get(key)
    if (first !== undefined) {
      return fail(
        `${label}: the key “${key}” appears twice in this call (cases ${first + 1} and ${index + 1}). Nothing was saved.`,
      )
    }
    seen.set(key, index)
  }

  const created: string[] = []
  const changed: string[] = []
  const unchanged: string[] = []
  try {
    transaction(db, () => {
      for (const [index, item] of cases.entries()) {
        const key = normalizeLine(item.key)
        const label = `Case ${index + 1} (key “${key}”)`
        const existing = caseByKey(db, milestoneId, key)
        if (!existing) {
          if (item.title === undefined || normalizeLine(item.title) === "") {
            throw new Abort(fail(`${label}: title is required for a new case. Nothing was saved.`))
          }
          const input: CaseInput = normalizeCaseInput({
            kind: item.kind ?? "test",
            title: item.title,
            group: item.group ?? "",
            preparation: item.preparation ?? "",
            steps: item.steps ?? [],
            criterion: item.criterion ?? "",
            testAccount: item.testAccount ?? "",
          })
          const problems = Object.entries(caseProblems(input))
          if (problems.length > 0) {
            const [field, message] = problems[0]
            throw new Abort(fail(`${label}: ${field}: ${message}. Nothing was saved.`))
          }
          const result = createCase(db, milestoneId, { ...input, key })
          if (!result.ok) throw new Abort(fromFailure(result, `${label}: `))
          created.push(key)
          continue
        }
        const result = updateCase(db, existing.id, {
          kind: item.kind,
          title: item.title,
          group: item.group,
          preparation: item.preparation,
          steps: item.steps,
          criterion: item.criterion,
          testAccount: item.testAccount,
          expectedRevision: existing.revision,
        })
        if (!result.ok) {
          const fields = "fieldErrors" in result && result.fieldErrors ? result.fieldErrors : {}
          const [field, message] = Object.entries(fields)[0] ?? []
          const reason = field ? `${field}: ${message}` : result.error
          throw new Abort(fail(`${label}: ${reason}. Nothing was saved.`))
        }
        if (result.value.revision === existing.revision) unchanged.push(key)
        else changed.push(key)
      }
    })
  } catch (error) {
    if (error instanceof Abort) return error.outcome
    throw error
  }
  return {
    ok: true,
    value: {
      milestone: found.scope.milestone.name,
      created,
      updated: changed,
      unchanged,
    },
  }
}

export function listCasesOf(
  db: Database,
  input: { projectId: string; milestone: string; status?: CaseStatus; offset: number; limit: number },
): McpOutcome {
  const found = findMilestone(db, input.projectId, input.milestone)
  if (!found.ok) return found.outcome
  const all = listCases(db, found.scope.milestone.id).filter(
    (c) => !input.status || c.status === input.status,
  )
  const { items, ...paging } = page(all, input.offset, input.limit)
  return {
    ok: true,
    value: {
      milestone: { name: found.scope.milestone.name, status: found.scope.milestone.status },
      filter: input.status ?? "all",
      ...paging,
      cases: items.map(caseSummary),
    },
  }
}

/** One case with the images of its current result, optionally with history (AC-13, EC-5). */
export function getCaseDetail(
  db: Database,
  input: { projectId: string; milestone: string; key: string; includeHistory: boolean },
): McpOutcome {
  const found = findMilestone(db, input.projectId, input.milestone)
  if (!found.ok) return found.outcome
  const item = caseByKey(db, found.scope.milestone.id, input.key)
  if (!item) return caseNotFound(input.key, found.scope.milestone.name)
  const images: McpImage[] = []
  const imageRefs = (result: ResultView, where: string) =>
    result.screenshots.map((s, i) => {
      const label = `${where}, image ${i + 1} of ${result.screenshots.length}`
      images.push({ label, token: s.token })
      return { image: label, format: s.mime, bytes: s.bytes }
    })
  const value: Record<string, unknown> = {
    milestone: { name: found.scope.milestone.name, status: found.scope.milestone.status },
    case: {
      ...caseSummary(item),
      images: item.result ? imageRefs(item.result, "Current result") : [],
    },
  }
  if (input.includeHistory) {
    const history = caseHistory(db, item.id)
    if (history.ok) {
      value.history = history.value.map((r, i) => ({
        status: r.status,
        comment: r.comment,
        ratedAt: r.createdAt,
        origin: MCP_ORIGIN[r.origin],
        restoredByUndo: r.restored,
        // The newest entry is the current result; its images are already listed above.
        images: i === 0 ? r.screenshots.map((_, n) => ({ image: `Current result, image ${n + 1} of ${r.screenshots.length}` })) : imageRefs(r, `History entry from ${r.createdAt}`),
      }))
    }
  }
  return { ok: true, value, images }
}

/** Sets a status with a note or reason, refused on a stale version (AC-14 to AC-17, EC-1). */
export function setCaseStatus(
  db: Database,
  input: {
    projectId: string
    milestone: string
    key: string
    status: CaseStatus
    note?: string
    version?: string
  },
): McpOutcome {
  return transaction(db, () => {
    const found = findMilestone(db, input.projectId, input.milestone, NOTHING_CHANGED)
    if (!found.ok) return found.outcome
    const closed = requireOpen(found.scope)
    if (closed) return closed
    const item = caseByKey(db, found.scope.milestone.id, input.key)
    if (!item) return caseNotFound(input.key, found.scope.milestone.name, NOTHING_CHANGED)
    const note = input.note === undefined ? undefined : normalizeComment(input.note)
    const problem = noteProblem(note, input.status === "open" ? "note" : "reason")
    if (problem) return fail(problem)
    const latest = item.result
    // The same command again (EC-1): already the newest entry, so no second one.
    if (
      latest &&
      latest.origin === "mcp" &&
      latest.status === input.status &&
      latest.comment === note
    ) {
      return {
        ok: true,
        value: { set: true, alreadySet: true, case: caseSummary(item) },
      }
    }
    if (input.version === undefined || input.version.trim() === "") {
      return fail(
        `version is required: read the case first (list_cases or get_case) and send its version.${NOTHING_CHANGED}`,
        { current: caseSummary(item) },
      )
    }
    if (input.version !== versionOf(item)) {
      return fail(
        `The case was rated or changed since you read it.${NOTHING_CHANGED} Check the current state and send its version if you still want to set the status.`,
        { current: caseSummary(item) },
      )
    }
    recordMcpResult(db, item.id, input.status, note!)
    const updated = getCase(db, item.id)!
    return {
      ok: true,
      value: {
        set: true,
        status: CASE_STATUS_LABEL[input.status],
        case: caseSummary(updated),
      },
    }
  })
}

// ---------- Deleting (AC-18 to AC-20, EC-2) ----------

export function preview(
  message: string,
  counts: Record<string, number>,
  confirmation: string,
  extra?: Record<string, unknown>,
): McpOutcome {
  return {
    ok: true,
    value: {
      deleted: false,
      needsConfirmation: true,
      message,
      counts,
      ...extra,
      confirmation,
    },
  }
}

export const changedNumbers = (counts: Record<string, number>, confirmation: string) =>
  fail(
    "The confirmation value does not match the current content: it is wrong, or the content changed since the preview. Nothing was deleted. Check the numbers and confirm again with the new confirmation value.",
    { counts, confirmation },
  )

export function deleteCases(
  db: Database,
  input: { projectId: string; milestone: string; keys: readonly string[]; confirm?: string },
  afterDelete: () => void,
): McpOutcome {
  const outcome = transaction(db, (): McpOutcome => {
    const found = findMilestone(db, input.projectId, input.milestone, " Nothing was deleted.")
    if (!found.ok) return found.outcome
    if (found.scope.milestone.status === "completed") {
      return fail(`${COMPLETED} Nothing was deleted.`)
    }
    const keys = [...new Set(input.keys.map(normalizeLine))]
    const items = keys.map((key) => ({ key, item: caseByKey(db, found.scope.milestone.id, key) }))
    const missing = items.filter((x) => !x.item).map((x) => x.key)
    if (missing.length > 0) {
      return fail(
        `No case with ${missing.length === 1 ? "key" : "keys"} ${missing.map((k) => `“${k}”`).join(", ")} in milestone “${found.scope.milestone.name}”. Nothing was deleted.`,
        { missing },
      )
    }
    const ids = items.map((x) => x.item!.id).sort((a, b) => a - b)
    const counts = { cases: ids.length, ...attachmentCounts(db, ids) }
    const token = confirmationToken(
      "delete_cases",
      `${input.projectId}/${found.scope.milestone.id}/${contentStamp(db, ids)}`,
      counts,
    )
    if (input.confirm === undefined) {
      return preview(
        `This permanently deletes ${counts.cases} cases with ${counts.results} results and ${counts.images} images. It cannot be undone. To delete, call delete_cases again with confirm set to the confirmation value.`,
        counts,
        token,
        { keys },
      )
    }
    if (input.confirm !== token) return changedNumbers(counts, token)
    const deleted = deleteCaseRows(db, found.scope.milestone.id, ids)
    if (!deleted.ok) return fromFailure(deleted)
    return { ok: true, value: { deleted: true, counts, keys } }
  })
  if (outcome.ok && outcome.value.deleted === true) afterDelete()
  return outcome
}

export function deleteMilestone(
  db: Database,
  input: { projectId: string; milestone: string; confirm?: string },
  afterDelete: () => void,
): McpOutcome {
  const outcome = transaction(db, (): McpOutcome => {
    const found = findMilestone(db, input.projectId, input.milestone, " Nothing was deleted.")
    if (!found.ok) return found.outcome
    const row = found.scope.milestone
    if (row.status === "completed") return fail(`${COMPLETED} Nothing was deleted.`)
    const content = contentOfMilestone(db, row.id)
    const caseIds = (
      db.prepare("SELECT id FROM test_cases WHERE milestone_id = ?").all(row.id) as { id: number }[]
    ).map((r) => r.id)
    const counts = { cases: content.cases, ...attachmentCounts(db, caseIds), runs: content.runs }
    const token = confirmationToken(
      "delete_milestone",
      `${input.projectId}/${row.id}/${contentStamp(db, caseIds)}`,
      counts,
    )
    if (input.confirm === undefined) {
      return preview(
        `This permanently deletes milestone “${row.name}” with ${counts.cases} cases, ${counts.results} results, ${counts.images} images and ${counts.runs} automated runs. It cannot be undone. To delete, call delete_milestone again with confirm set to the confirmation value.`,
        counts,
        token,
        { milestone: row.name },
      )
    }
    if (input.confirm !== token) return changedNumbers(counts, token)
    const deleted = deleteMilestoneRow(db, row.id, { cases: content.cases, runs: content.runs })
    if (!deleted.ok) return fromFailure(deleted)
    return { ok: true, value: { deleted: true, milestone: row.name, counts } }
  })
  if (outcome.ok && outcome.value.deleted === true) afterDelete()
  return outcome
}

export function deleteProject(
  db: Database,
  input: { projectId: string; confirm?: string; confirmProjectId?: string },
  afterDelete: () => void,
): McpOutcome {
  const outcome = transaction(db, (): McpOutcome => {
    const project = getProject(db, input.projectId)
    if (!project) return unknownProject(input.projectId)
    const totals = projectDeletionCounts(db, project.id)
    const caseIds = (
      db
        .prepare(
          "SELECT c.id FROM test_cases c JOIN milestones m ON m.id = c.milestone_id WHERE m.project_id = ?",
        )
        .all(project.id) as { id: number }[]
    ).map((r) => r.id)
    const counts = {
      milestones: totals.milestones,
      completedMilestones: totals.completed,
      cases: totals.cases,
      ...attachmentCounts(db, caseIds),
      runs: totals.runs,
    }
    const token = confirmationToken(
      "delete_project",
      `${project.id}/${[...project.openMilestones, ...project.completedMilestones].map((m) => `${m.id}:${m.status}`).sort().join(",")}/${contentStamp(db, caseIds)}`,
      counts,
    )
    if (input.confirm === undefined) {
      return preview(
        `This permanently deletes project “${project.name}” with ${counts.milestones} milestones (${counts.completedMilestones} of them completed), ${counts.cases} cases, ${counts.results} results, ${counts.images} images and ${counts.runs} automated runs. It cannot be undone. To delete, call delete_project again with confirm set to the confirmation value and confirmProjectId set to the project ID, typed exactly.`,
        counts,
        token,
        { project: project.name },
      )
    }
    if (input.confirmProjectId !== project.id) {
      return fail(
        "To delete the project, confirmProjectId must repeat the project ID exactly. Nothing was deleted.",
      )
    }
    if (input.confirm !== token) return changedNumbers(counts, token)
    const deleted = deleteProjectRow(db, project.id, {
      confirmId: input.confirmProjectId,
      expected: { milestones: totals.milestones, cases: totals.cases, runs: totals.runs },
    })
    if (!deleted.ok) return fromFailure(deleted)
    return { ok: true, value: { deleted: true, project: project.name, counts } }
  })
  if (outcome.ok && outcome.value.deleted === true) afterDelete()
  return outcome
}
