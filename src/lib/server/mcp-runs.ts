import { confirmationToken, page } from "../mcp.rules"
import { checkRun, failuresShownText, RUN_OUTCOME_LABEL, type RunInput, type RunView } from "../runs.rules"
import { nameKey } from "../names.rules"
import { transaction, type Database } from "./database"
import { COMPLETED, changedNumbers, fail, findMilestone, fromFailure, preview, type McpOutcome } from "./mcp-store"
import { deleteRun, latestRuns, recordRun, runByKey, runsOfName, testCount } from "./runs-store"

/**
 * MCP commands for automated runs (PROJ-6): record, list, get and delete. Like every command of
 * PROJ-5 they are scoped to the project ID and read-only milestones refuse changes (AC-16).
 */

const NOT_SAVED = " Nothing was saved."
const NOT_DELETED = " Nothing was deleted."

const runResult = (run: RunView) =>
  run.outcome === "aborted" ? "did-not-finish" : run.outcome

/** A run as list_runs, get_run and record_run return it. */
function runSummary(run: RunView) {
  return {
    key: run.key,
    name: run.name,
    result: runResult(run),
    resultLabel: RUN_OUTCOME_LABEL[run.outcome],
    passed: run.passed,
    failed: run.failed,
    skipped: run.skipped,
    ...(run.aborted
      ? { abortMessage: run.abortMessage, abortMessageTruncated: run.abortMessageTruncated }
      : {}),
    ranAt: run.ranAt,
    durationSeconds: run.durationSeconds,
    version: run.version,
    logUrl: run.logUrl,
  }
}

function runDetails(run: RunView) {
  const shown = failuresShownText(run)
  return {
    ...runSummary(run),
    failures: run.failures.map((t) => ({ name: t.name, message: t.message, ...(t.truncated ? { messageTruncated: true } : {}) })),
    ...(shown ? { failuresNote: shown } : {}),
    passedTests: run.passedTests.map((t) => ({ name: t.name, ...(t.message ? { message: t.message } : {}) })),
    skippedTests: run.skippedTests.map((t) => ({ name: t.name, ...(t.message ? { message: t.message } : {}) })),
  }
}

/** Stores or replaces a run (AC-1 to AC-6, AC-16, EC-1 to EC-3, EC-8). */
export function recordRunOf(
  db: Database,
  input: RunInput & { projectId: string; milestone: string },
  now = new Date(),
): McpOutcome {
  return transaction(db, () => {
    const found = findMilestone(db, input.projectId, input.milestone, NOT_SAVED)
    if (!found.ok) return found.outcome
    if (found.scope.milestone.status === "completed") {
      return fail(`${COMPLETED}${NOT_SAVED}`, { milestone: found.scope.milestone.name })
    }
    const checked = checkRun(input, now)
    if (!checked.ok) return fail(checked.error)
    const stored = recordRun(db, found.scope.milestone.id, checked.run)
    if (!stored.ok) return fromFailure(stored)
    const latest = runsOfName(db, found.scope.milestone.id, checked.run.name)[0]
    const isNewest = latest?.id === stored.value.run.id
    return {
      ok: true,
      value: {
        recorded: true,
        replaced: stored.value.replaced,
        milestone: found.scope.milestone.name,
        run: runSummary(stored.value.run),
        ...(shownNote(stored.value.run) ? { note: shownNote(stored.value.run) } : {}),
        ...(isNewest
          ? {}
          : {
              newestOfName: false,
              hint: `A newer run of “${latest.name}” exists (${latest.ranAt}); this one was stored in its history (EC-2).`,
            }),
      },
    }
  })
}

const shownNote = (run: RunView) => failuresShownText(run)

/** Newest run per name, optionally with history and details, in pages of names (AC-14). */
export function listRunsOf(
  db: Database,
  input: {
    projectId: string
    milestone: string
    name?: string
    includeHistory: boolean
    includeDetails: boolean
    offset: number
    limit: number
  },
): McpOutcome {
  const found = findMilestone(db, input.projectId, input.milestone)
  if (!found.ok) return found.outcome
  const milestoneId = found.scope.milestone.id
  const all = latestRuns(db, milestoneId).filter(
    (r) => input.name === undefined || nameKey(r.name) === nameKey(input.name),
  )
  const { items, ...paging } = page(all, input.offset, input.limit)
  const view = input.includeDetails ? runDetails : runSummary
  return {
    ok: true,
    value: {
      milestone: { name: found.scope.milestone.name, status: found.scope.milestone.status },
      failedNames: all.filter((r) => r.outcome !== "passed").length,
      ...paging,
      runs: items.map((latest) => ({
        ...view(latest),
        olderRuns: latest.olderRuns,
        ...(input.includeHistory
          ? { history: runsOfName(db, milestoneId, latest.name).slice(1).map(view) }
          : {}),
      })),
    },
  }
}

/** One run with all its details. */
export function getRunOf(
  db: Database,
  input: { projectId: string; milestone: string; key: string },
): McpOutcome {
  const found = findMilestone(db, input.projectId, input.milestone)
  if (!found.ok) return found.outcome
  const run = runByKey(db, found.scope.milestone.id, input.key.normalize("NFC").trim())
  if (!run) return runNotFound(input.key, found.scope.milestone.name, " Nothing was read or changed.")
  return {
    ok: true,
    value: {
      milestone: { name: found.scope.milestone.name, status: found.scope.milestone.status },
      run: runDetails(run),
    },
  }
}

const runNotFound = (key: string, milestone: string, nothing: string) =>
  fail(`No run with key “${key.normalize("NFC").trim()}” in milestone “${milestone}”.${nothing}`)

/** Deletes a run in two steps, like delete_cases (AC-15, AC-16). */
export function deleteRunOf(
  db: Database,
  input: { projectId: string; milestone: string; key: string; confirm?: string },
): McpOutcome {
  return transaction(db, (): McpOutcome => {
    const found = findMilestone(db, input.projectId, input.milestone, NOT_DELETED)
    if (!found.ok) return found.outcome
    if (found.scope.milestone.status === "completed") return fail(`${COMPLETED}${NOT_DELETED}`)
    const run = runByKey(db, found.scope.milestone.id, input.key.normalize("NFC").trim())
    if (!run) return runNotFound(input.key, found.scope.milestone.name, NOT_DELETED)
    const counts = { runs: 1, tests: testCount(db, run.id) }
    const token = confirmationToken(
      "delete_run",
      `${input.projectId}/${found.scope.milestone.id}/${run.id}`,
      counts,
    )
    if (input.confirm === undefined) {
      return preview(
        `This permanently deletes the run “${run.name}” (key “${run.key}”, ${run.ranAt}) with ${counts.tests} stored single tests. It cannot be undone. To delete, call delete_run again with confirm set to the confirmation value.`,
        counts,
        token,
        { run: runSummary(run) },
      )
    }
    if (input.confirm !== token) return changedNumbers(counts, token)
    const deleted = deleteRun(db, run.id, found.scope.milestone.id)
    if (!deleted.ok) return fromFailure(deleted)
    return { ok: true, value: { deleted: true, counts, key: run.key, name: run.name } }
  })
}
