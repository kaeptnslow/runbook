"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { CheckCheckIcon, CircleAlertIcon, HistoryIcon, PencilIcon, PlusIcon, Undo2Icon, XIcon } from "lucide-react"
import { CaseRow } from "@/components/case-row"
import { EmptyState } from "@/components/list-states"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import type { CaseStatus } from "@/lib/case-status"
import { groupCases, groupSuggestions, type CaseView } from "@/lib/cases.rules"
import {
  CASE_FILTERS,
  CHANGED_HINT,
  FAILED_COMMENT_HINT,
  FILTER_LABEL,
  filterCounts,
  matchesFilter,
  nextStatus,
  visibleCases,
  type CaseFilter,
  type RatingStatus,
  type ResultView,
} from "@/lib/results.rules"
import { READY_FOR_RETEST, SET_VIA_MCP, isReadyForRetest, isSetViaMcp } from "@/lib/mcp.rules"
import { LinkedText } from "@/components/linked-text"
import { cn } from "@/lib/utils"
import { count } from "@/features/projects/plural"
import { rateCase, undoRating } from "@/features/results/api"
import { HistoryDialog } from "@/features/results/history-dialog"
import { LocalTime } from "@/features/results/local-time"
import { PassOpenDialog, type PassOutcome } from "@/features/results/pass-open-dialog"
import { ResultPanel } from "@/features/results/result-panel"
import { DeleteCasesDialog, MoveCasesDialog } from "./bulk-dialogs"
import { CaseDetails } from "./case-details"
import { CaseDialog, type CaseDialogMode } from "./case-dialog"

/** Local state of a case until the refreshed page data has caught up (AC-1). */
type Override = { status: CaseStatus; result: ResultView | null; changed: boolean; pending: boolean }
type RowError = { message: string; retry?: CaseStatus }

const NO_PINS: ReadonlySet<number> = new Set()

/**
 * The "Manual" tab: all cases of a milestone on one page, grouped (PROJ-3 AC-7), rated with one
 * click (PROJ-4 AC-1 to AC-4), filtered by status (AC-17), with "Pass open cases" (AC-14) and
 * add, edit, move and delete from PROJ-3. A completed milestone is read-only (AC-19).
 */
export function CaseList({
  milestoneId,
  completed,
  cases,
  moveTargets,
}: {
  milestoneId: number
  completed: boolean
  cases: CaseView[]
  moveTargets: { id: number; name: string }[]
}) {
  const router = useRouter()
  const [chosen, setChosen] = useState<Set<number>>(new Set())
  const [dialog, setDialog] = useState<
    | { kind: "case"; mode: CaseDialogMode }
    | { kind: "move" }
    | { kind: "delete" }
    | { kind: "pass" }
    | { kind: "history"; item: CaseView }
    | null
  >(null)
  const [opening, setOpening] = useState(0)
  const [overrides, setOverrides] = useState<ReadonlyMap<number, Override>>(new Map())
  const [undo, setUndo] = useState<{ caseId: number; resultId: number } | null>(null)
  const [rowErrors, setRowErrors] = useState<ReadonlyMap<number, RowError>>(new Map())
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set())
  const [focus, setFocus] = useState<{ caseId: number; signal: number }>({ caseId: 0, signal: 0 })
  const [filter, setFilter] = useState<CaseFilter>("all")
  const [pinned, setPinned] = useState<ReadonlySet<number>>(NO_PINS)
  const [notice, setNotice] = useState<{ text: string; warning: boolean } | null>(null)

  // Own changes count until the server data shows them or something newer (EC-3).
  const items = useMemo(
    () =>
      cases.map((c) => {
        const own = overrides.get(c.id)
        if (!own || (!own.pending && (own.result?.id ?? 0) <= (c.result?.id ?? 0))) return c
        return { ...c, status: own.status, result: own.result, changed: own.changed }
      }),
    [cases, overrides],
  )
  const counts = useMemo(() => filterCounts(items), [items])
  const shown = useMemo(
    () => visibleCases(items, filter, filter === "all" ? NO_PINS : pinned),
    [items, filter, pinned],
  )
  const sections = useMemo(() => groupCases(shown), [shown])
  const groups = useMemo(() => groupSuggestions(cases), [cases])
  // Cases that vanished after a refresh drop out of the selection.
  const selected = cases.filter((c) => chosen.has(c.id)).map((c) => c.id)
  const allSelected = cases.length > 0 && selected.length === cases.length
  const editable = !completed
  const openCases = items.filter((c) => c.status === "open")

  function open(next: NonNullable<typeof dialog>) {
    setOpening((n) => n + 1)
    setDialog(next)
  }
  const close = () => setDialog(null)
  function done(clearSelection = false) {
    setDialog(null)
    if (clearSelection) setChosen(new Set())
    router.refresh()
  }

  function toggle(id: number, on: boolean) {
    setChosen((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const setOverride = (id: number, value: Override | null) =>
    setOverrides((map) => {
      const next = new Map(map)
      if (value) next.set(id, value)
      else next.delete(id)
      return next
    })
  const setRowError = (id: number, value: RowError | null) =>
    setRowErrors((map) => {
      const next = new Map(map)
      if (value) next.set(id, value)
      else next.delete(id)
      return next
    })
  const setRowOpen = (id: number, on: boolean) =>
    setExpanded((set) => {
      const next = new Set(set)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })

  const fromResult = (result: ResultView | null): Override => ({
    status: result?.status ?? "open",
    result,
    changed: result?.origin === "change",
    pending: false,
  })

  /** Shows the new status at once and saves it; on failure the old status returns (AC-1, EC-1). */
  async function applyStatus(item: CaseView, target: CaseStatus) {
    setRowError(item.id, null)
    setUndo(null)
    setNotice(null)
    setOverride(item.id, { status: target, result: null, changed: false, pending: true })
    const answer = await rateCase(item.id, target)
    if (answer.kind !== "ok") {
      setOverride(item.id, null)
      const gone = answer.kind === "rejected" && (answer.status === 404 || answer.body.code === "completed")
      setRowError(item.id, {
        message: answer.kind === "failed" ? "Could not save the status. Check the connection and try again." : answer.body.error,
        retry: gone ? undefined : target,
      })
      if (gone) router.refresh()
      return
    }
    const result = answer.data.result
    setOverride(item.id, fromResult(result))
    if (result && result.id !== item.result?.id) setUndo({ caseId: item.id, resultId: result.id })
    if (target === "failed") {
      setRowOpen(item.id, true)
      setFocus((f) => ({ caseId: item.id, signal: f.signal + 1 }))
    }
    router.refresh()
  }

  function rate(item: CaseView, chosenStatus: RatingStatus) {
    void applyStatus(item, nextStatus(item.status, chosenStatus))
  }

  /** The state before the last change becomes current again (AC-3). */
  async function runUndo() {
    if (!undo) return
    const { caseId, resultId } = undo
    setUndo(null)
    setRowError(caseId, null)
    const answer = await undoRating(caseId, resultId)
    if (answer.kind === "ok") setOverride(caseId, fromResult(answer.data.result))
    else setRowError(caseId, { message: answer.kind === "failed" ? answer.message : answer.body.error })
    router.refresh()
  }

  function chooseFilter(next: CaseFilter) {
    setFilter(next)
    // Cases that match now stay visible until the filter is chosen again (EC-6).
    setPinned(new Set(items.filter((c) => matchesFilter(c.status, next)).map((c) => c.id)))
  }

  function passed(outcome: PassOutcome) {
    setDialog(null)
    setUndo(null)
    const text =
      `${count(outcome.passed, "case")} passed.` +
      (outcome.skipped.length > 0
        ? ` Left unchanged because ${outcome.skipped.length === 1 ? "it was" : "they were"} changed meanwhile: ${outcome.skipped.join(", ")}.`
        : "")
    setNotice({ text, warning: outcome.skipped.length > 0 })
    router.refresh()
  }

  const addButton = (
    <Button onClick={() => open({ kind: "case", mode: { kind: "create", milestoneId } })}>
      <PlusIcon aria-hidden="true" />
      Add case
    </Button>
  )

  return (
    <div className="flex flex-col gap-4">
      {cases.length === 0 ? (
        <EmptyState message="No cases yet" action={editable ? addButton : undefined} />
      ) : (
        <>
          {editable && (
            <div
              role="toolbar"
              aria-label="Cases"
              className="flex flex-wrap items-center gap-x-4 gap-y-2"
            >
              {addButton}
              <Button
                variant="outline"
                disabled={openCases.length === 0}
                onClick={() => open({ kind: "pass" })}
              >
                <CheckCheckIcon aria-hidden="true" />
                Pass open cases
              </Button>
              <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
                <Checkbox
                  checked={allSelected}
                  indeterminate={selected.length > 0 && !allSelected}
                  onCheckedChange={(on) =>
                    setChosen(on ? new Set(cases.map((c) => c.id)) : new Set())
                  }
                />
                Select all
              </label>
              {selected.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
                    {selected.length} selected
                  </span>
                  <Button variant="outline" onClick={() => open({ kind: "move" })}>
                    Move
                  </Button>
                  <Button
                    variant="outline"
                    className="text-destructive"
                    onClick={() => open({ kind: "delete" })}
                  >
                    Delete
                  </Button>
                </div>
              )}
            </div>
          )}
          <div role="group" aria-label="Filter by status" className="flex flex-wrap gap-2">
            {CASE_FILTERS.map((f) => (
              <Button
                key={f}
                variant="outline"
                size="sm"
                aria-pressed={filter === f}
                onClick={() => chooseFilter(f)}
                className="aria-pressed:border-primary aria-pressed:bg-accent"
              >
                {FILTER_LABEL[f]}
                <span className="text-muted-foreground tabular-nums">{counts[f]}</span>
              </Button>
            ))}
          </div>
          {notice && (
            <div
              role="status"
              className="flex items-start justify-between gap-2 rounded-md border border-border bg-card p-3 text-sm"
            >
              <p className={notice.warning ? "text-skipped" : undefined}>{notice.text}</p>
              <Button variant="ghost" size="icon-sm" aria-label="Dismiss" onClick={() => setNotice(null)}>
                <XIcon aria-hidden="true" />
              </Button>
            </div>
          )}
          {sections.length === 0 && <EmptyState message="No cases match this filter." />}
          {sections.map((section) => {
            const headingId = `cases-${milestoneId}-${section.key}`
            return (
              <section
                key={section.key}
                aria-labelledby={headingId}
                className="flex flex-col gap-2"
              >
                <h3 id={headingId} className="flex items-baseline gap-2 text-base font-semibold">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{section.label}</span>
                  <span className="text-sm font-normal text-muted-foreground tabular-nums">
                    {count(section.cases.length, "case")}
                  </span>
                </h3>
                <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
                  {section.cases.map((item) => {
                    const error = rowErrors.get(item.id)
                    const rated = item.result && item.result.status !== "open" ? item.result : null
                    return (
                      <li key={item.id} data-case-id={item.id}>
                        <CaseRow
                          data={{ title: item.title, status: item.status, steps: [], expected: "" }}
                          ratings={editable}
                          onRate={(status) => rate(item, status)}
                          open={expanded.has(item.id)}
                          onOpenChange={(on) => setRowOpen(item.id, on)}
                          leading={
                            editable ? (
                              <Checkbox
                                className="mt-3.5 sm:mt-0.5 @xl:mt-0"
                                aria-label={`Select “${item.title}”`}
                                checked={chosen.has(item.id)}
                                onCheckedChange={(on) => toggle(item.id, on)}
                              />
                            ) : undefined
                          }
                          badge={<RowHints item={item} />}
                          trailing={
                            editable ? (
                              <div className="flex flex-wrap items-center gap-1 self-end @xl:self-auto">
                                {undo?.caseId === item.id && (
                                  <Button variant="outline" onClick={() => void runUndo()}>
                                    <Undo2Icon aria-hidden="true" />
                                    Undo
                                  </Button>
                                )}
                                <Button
                                  variant="ghost"
                                  aria-label={`Edit “${item.title}”`}
                                  onClick={() => open({ kind: "case", mode: { kind: "edit", item } })}
                                >
                                  <PencilIcon aria-hidden="true" />
                                  Edit
                                </Button>
                              </div>
                            ) : undefined
                          }
                          details={
                            <div>
                              <CaseDetails item={item} />
                              {item.result && isReadyForRetest(item.result) && (
                                <section className="flex min-w-0 flex-col gap-0.5 border-t border-border px-3 py-3">
                                  <h4 className="text-xs text-muted-foreground">
                                    {READY_FOR_RETEST} · note from the project ·{" "}
                                    <LocalTime iso={item.result.createdAt} />
                                  </h4>
                                  <LinkedText text={item.result.comment} />
                                </section>
                              )}
                              {rated && (
                                <div className="border-t border-border px-3 py-3">
                                  <ResultPanel
                                    key={rated.id}
                                    caseTitle={item.title}
                                    result={rated}
                                    editable={editable}
                                    focusSignal={focus.caseId === item.id ? focus.signal : 0}
                                    onChanged={() => router.refresh()}
                                  />
                                </div>
                              )}
                              {item.result && (
                                <div className="px-3 pb-3">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    aria-label={`History of “${item.title}”`}
                                    onClick={() => open({ kind: "history", item })}
                                  >
                                    <HistoryIcon aria-hidden="true" />
                                    History
                                  </Button>
                                </div>
                              )}
                            </div>
                          }
                        />
                        {error && (
                          <div
                            role="alert"
                            className="flex flex-wrap items-center gap-2 border-t border-border bg-card px-3 py-2 text-sm"
                          >
                            <span className="flex items-start gap-1.5 text-destructive">
                              <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                              {error.message}
                            </span>
                            {error.retry && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => void applyStatus(item, error.retry!)}
                              >
                                Try again
                              </Button>
                            )}
                          </div>
                        )}
                      </li>
                    )
                  })}
                </ul>
              </section>
            )
          })}
        </>
      )}
      <CaseDialog
        key={`case-${opening}`}
        mode={dialog?.kind === "case" ? dialog.mode : { kind: "create", milestoneId }}
        open={dialog?.kind === "case"}
        onOpenChange={(next) => !next && close()}
        onSaved={() => done()}
        groups={groups}
      />
      <MoveCasesDialog
        key={`move-${opening}`}
        milestoneId={milestoneId}
        caseIds={selected}
        targets={moveTargets}
        open={dialog?.kind === "move"}
        onOpenChange={(next) => !next && close()}
        onMoved={() => done(true)}
      />
      <DeleteCasesDialog
        key={`delete-${opening}`}
        milestoneId={milestoneId}
        caseIds={selected}
        open={dialog?.kind === "delete"}
        onOpenChange={(next) => !next && close()}
        onDeleted={() => done(true)}
      />
      {dialog?.kind === "pass" && (
        <PassOpenDialog
          key={`pass-${opening}`}
          milestoneId={milestoneId}
          openCases={openCases}
          open
          onOpenChange={(next) => !next && close()}
          onDone={passed}
        />
      )}
      {dialog?.kind === "history" && (
        <HistoryDialog
          key={`history-${opening}`}
          caseId={dialog.item.id}
          caseTitle={dialog.item.title}
          editable={editable}
          open
          onOpenChange={(next) => !next && close()}
          onChanged={() => router.refresh()}
        />
      )}
    </div>
  )
}

/** "Changed since last result", "Pass open cases" with date, or the hint for a failed case. */
function RowHints({ item }: { item: CaseView }) {
  const result = item.result
  if (item.changed) {
    return <span className="text-xs text-muted-foreground">{CHANGED_HINT}</span>
  }
  // Set by a project via MCP (PROJ-5 AC-14, AC-15): label and the note, full text in the details.
  if (result && (isReadyForRetest(result) || isSetViaMcp(result))) {
    const label = isReadyForRetest(result) ? READY_FOR_RETEST : SET_VIA_MCP
    return (
      <span
        data-testid="mcp-hint"
        title={result.comment}
        className="flex min-w-0 max-w-full gap-1 text-xs @xl:max-w-80"
      >
        <span className={cn("shrink-0 font-medium", label === READY_FOR_RETEST ? "text-foreground" : "text-muted-foreground")}>
          {label}
          {result.comment ? ": " : ""}
        </span>
        {result.comment && <span className="truncate text-muted-foreground">{result.comment}</span>}
      </span>
    )
  }
  if (result?.status === "passed" && result.origin === "bulk") {
    return (
      <span className="text-xs text-muted-foreground">
        Passed via Pass open cases · <LocalTime iso={result.createdAt} dateOnly />
      </span>
    )
  }
  if (result?.status === "failed" && result.comment.trim() === "") {
    return <span className="text-xs text-failed">{FAILED_COMMENT_HINT}</span>
  }
  return null
}
