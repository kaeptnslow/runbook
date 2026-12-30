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
import type { CaseView } from "@/lib/cases.rules"
import { FormError } from "@/features/projects/form-error"
import { count } from "@/features/projects/plural"
import { CASE_STATUS_LABEL } from "@/lib/case-status"
import type { ApiResult } from "@/features/projects/api-client"
import { passOpenCases, rateSelectedCases, type SeenCase } from "./api"

export type RatingOutcome = { status: "passed" | "failed"; rated: number[]; skipped: string[] }

type DialogProps = {
  milestoneId: number
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: (outcome: RatingOutcome) => void
}

function TitleList({ heading, cases }: { heading: string; cases: CaseView[] }) {
  if (cases.length === 0) return null
  return (
    <section className="flex flex-col gap-1">
      <h3 className="text-sm font-medium">
        {heading} ({cases.length})
      </h3>
      <ul className="list-disc pl-5">
        {cases.map((c) => (
          <li key={c.id} className="[overflow-wrap:anywhere]">
            {c.title}
          </li>
        ))}
      </ul>
    </section>
  )
}

/**
 * Names number and titles of the cases, tests and tasks apart; only after confirming they are
 * rated. Cases changed meanwhile stay as they are (AC-14, AC-21, EC-5, EC-10).
 */
function ConfirmRatingDialog({
  status,
  cases,
  title,
  description,
  open,
  onOpenChange,
  onDone,
  send,
}: Omit<DialogProps, "milestoneId"> & {
  status: "passed" | "failed"
  cases: CaseView[]
  title: string
  description: string
  send: (cases: SeenCase[]) => Promise<ApiResult<{ rated: number[]; skipped: number[] }>>
}) {
  const [failure, setFailure] = useState<{ message: string; retry: boolean } | null>(null)
  const [pending, setPending] = useState(false)
  const verb = status === "passed" ? "Pass" : "Fail"

  async function confirm() {
    if (pending) return
    setPending(true)
    setFailure(null)
    const answer = await send(
      cases.map((c) => ({ id: c.id, revision: c.revision, resultId: c.result?.id ?? null })),
    )
    setPending(false)
    if (answer.kind === "ok") {
      const skipped = new Set(answer.data.skipped)
      onDone({
        status,
        rated: answer.data.rated,
        skipped: cases.filter((c) => skipped.has(c.id)).map((c) => c.title),
      })
      return
    }
    if (answer.kind === "failed") return setFailure({ message: answer.message, retry: true })
    setFailure({ message: answer.body.error, retry: false })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <TitleList heading="Tests" cases={cases.filter((c) => c.kind === "test")} />
        <TitleList heading="Tasks" cases={cases.filter((c) => c.kind === "task")} />
        <FormError
          message={failure?.message ?? null}
          onRetry={failure?.retry ? () => void confirm() : undefined}
          pending={pending}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void confirm()} disabled={pending || cases.length === 0}>
            {pending ? "Saving…" : `${verb} ${count(cases.length, "case")}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** "Pass open cases": all open cases of the milestone (AC-14). */
export function PassOpenDialog({
  milestoneId,
  openCases,
  ...props
}: DialogProps & { openCases: CaseView[] }) {
  // What the dialog showed when it opened is what gets confirmed (EC-5).
  const [shown] = useState(openCases)
  return (
    <ConfirmRatingDialog
      {...props}
      status="passed"
      cases={shown}
      title={`Pass ${count(shown.length, "open case")}?`}
      description="These cases are set to Passed. Failed and skipped cases stay as they are."
      send={async (cases) => {
        const answer = await passOpenCases(milestoneId, cases)
        if (answer.kind !== "ok") return answer
        return { kind: "ok", data: { rated: answer.data.passed, skipped: answer.data.skipped } }
      }}
    />
  )
}

/** "Pass selected" / "Fail selected": the ticked cases that do not have the status yet (AC-21, AC-22). */
export function RateSelectedDialog({
  milestoneId,
  status,
  selectedCases,
  ...props
}: DialogProps & { status: "passed" | "failed"; selectedCases: CaseView[] }) {
  const [shown] = useState(selectedCases)
  const label = CASE_STATUS_LABEL[status]
  const cases = shown.filter((c) => c.status !== status)
  const same = shown.length - cases.length
  const already =
    same > 0 ? ` ${count(same, "case")} already ${label} ${same === 1 ? "stays" : "stay"} as ${same === 1 ? "it is" : "they are"}.` : ""
  return (
    <ConfirmRatingDialog
      {...props}
      status={status}
      cases={cases}
      title={`${status === "passed" ? "Pass" : "Fail"} ${count(cases.length, "selected case")}?`}
      description={`These cases are set to ${label}. Earlier results stay in the history.${already}`}
      send={(seen) => rateSelectedCases(milestoneId, status, seen)}
    />
  )
}
