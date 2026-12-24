"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { sendJson, type FailingRunInfo } from "./api-client"
import { RunOutcomeBadge } from "@/features/runs/run-outcome"
import { FormError } from "./form-error"
import { count } from "./plural"

type Failure = { message: string; retry: boolean }

/**
 * AC-9: asks only when open or failed cases or failed automated runs exist (PROJ-6 AC-13);
 * EC-4, PROJ-6 EC-6: shows the new state if it changed.
 */
export function CompleteDialog({
  milestoneName,
  counts,
  failingRuns = [],
  notice,
  open,
  onOpenChange,
  onConfirm,
  pending,
  failure,
}: {
  milestoneName: string
  counts: { open: number; failed: number }
  failingRuns?: FailingRunInfo[]
  notice: string | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onConfirm: () => void
  pending: boolean
  failure: Failure | null
}) {
  const casesPending = counts.open + counts.failed > 0
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Complete “{milestoneName}”?</DialogTitle>
          <DialogDescription>
            {casesPending && (
              <>
                {count(counts.open, "case")} still open and {count(counts.failed, "case")} failed.{" "}
              </>
            )}
            {failingRuns.length > 0 && (
              <>
                The newest automated run failed for {count(failingRuns.length, "name")}.{" "}
              </>
            )}
            After completing, the milestone is read-only until you reopen it.
          </DialogDescription>
        </DialogHeader>
        {failingRuns.length > 0 && (
          <ul aria-label="Failed automated runs" className="flex flex-col gap-1 text-sm">
            {failingRuns.map((run) => (
              <li key={run.name} className="flex flex-wrap items-center gap-2">
                <RunOutcomeBadge outcome={run.outcome} />
                <span className="font-medium [overflow-wrap:anywhere]">{run.name}</span>
                {run.outcome === "failed" && (
                  <span className="text-muted-foreground">{count(run.failed, "failed test")}</span>
                )}
              </li>
            ))}
          </ul>
        )}
        {notice && <p className="text-sm font-medium">{notice}</p>}
        <FormError
          message={failure?.message ?? null}
          onRetry={failure?.retry ? onConfirm : undefined}
          pending={pending}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={onConfirm} disabled={pending}>
            {pending ? "Completing…" : "Complete anyway"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** AC-12: empty = simple question; AC-13: numbers and "permanent"; EC-4: new numbers. */
export function DeleteMilestoneDialog({
  milestone,
  open,
  onOpenChange,
  onDeleted,
}: {
  milestone: { id: number; name: string; cases: number; runs: number }
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const [counts, setCounts] = useState({ cases: milestone.cases, runs: milestone.runs })
  const [notice, setNotice] = useState<string | null>(null)
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(false)
  const empty = counts.cases === 0 && counts.runs === 0

  function changeOpen(next: boolean) {
    if (next) {
      setCounts({ cases: milestone.cases, runs: milestone.runs })
      setNotice(null)
      setFailure(null)
    }
    onOpenChange(next)
  }

  async function confirm() {
    if (pending) return
    setPending(true)
    setFailure(null)
    const result = await sendJson("DELETE", `/api/milestones/${milestone.id}`, { expected: counts })
    setPending(false)
    if (result.kind === "ok") return onDeleted()
    if (result.kind === "failed") return setFailure({ message: result.message, retry: true })
    if (result.body.code === "confirm" && result.body.counts) {
      setCounts({ cases: result.body.counts.cases ?? 0, runs: result.body.counts.runs ?? 0 })
      setNotice(result.body.error)
      return
    }
    setFailure({ message: result.body.error, retry: false })
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete “{milestone.name}”?</DialogTitle>
          <DialogDescription>
            {empty
              ? "The milestone is empty."
              : `This permanently deletes ${count(counts.cases, "case")} and ${count(counts.runs, "automated run")}. This cannot be undone.`}
          </DialogDescription>
        </DialogHeader>
        {notice && <p className="text-sm font-medium">{notice}</p>}
        <FormError
          message={failure?.message ?? null}
          onRetry={failure?.retry ? () => void confirm() : undefined}
          pending={pending}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => changeOpen(false)}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={() => void confirm()} disabled={pending}>
            {pending ? "Deleting…" : empty ? "Delete" : "Delete permanently"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
