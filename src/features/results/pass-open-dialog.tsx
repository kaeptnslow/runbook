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
import { passOpenCases } from "./api"

export type PassOutcome = { passed: number; skipped: string[] }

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
 * Names number and titles of the open cases, tests and tasks apart; only after confirming they
 * become "Passed". Cases changed meanwhile stay as they are (AC-14, EC-5).
 */
export function PassOpenDialog({
  milestoneId,
  openCases,
  open,
  onOpenChange,
  onDone,
}: {
  milestoneId: number
  openCases: CaseView[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDone: (outcome: PassOutcome) => void
}) {
  // What the dialog showed when it opened is what gets confirmed (EC-5).
  const [shown] = useState(openCases)
  const [failure, setFailure] = useState<{ message: string; retry: boolean } | null>(null)
  const [pending, setPending] = useState(false)
  const tests = shown.filter((c) => c.kind === "test")
  const tasks = shown.filter((c) => c.kind === "task")

  async function confirm() {
    if (pending) return
    setPending(true)
    setFailure(null)
    const answer = await passOpenCases(
      milestoneId,
      shown.map((c) => ({ id: c.id, revision: c.revision, resultId: c.result?.id ?? null })),
    )
    setPending(false)
    if (answer.kind === "ok") {
      const skipped = new Set(answer.data.skipped)
      onDone({
        passed: answer.data.passed.length,
        skipped: shown.filter((c) => skipped.has(c.id)).map((c) => c.title),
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
          <DialogTitle>Pass {count(shown.length, "open case")}?</DialogTitle>
          <DialogDescription>
            These cases are set to Passed. Failed and skipped cases stay as they are.
          </DialogDescription>
        </DialogHeader>
        <TitleList heading="Tests" cases={tests} />
        <TitleList heading="Tasks" cases={tasks} />
        <FormError
          message={failure?.message ?? null}
          onRetry={failure?.retry ? () => void confirm() : undefined}
          pending={pending}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" onClick={() => void confirm()} disabled={pending || shown.length === 0}>
            {pending ? "Passing…" : `Pass ${count(shown.length, "case")}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
