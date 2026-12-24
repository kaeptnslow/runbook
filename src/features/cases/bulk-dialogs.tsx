"use client"

import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { sendJson } from "@/features/projects/api-client"
import { FormError } from "@/features/projects/form-error"
import { count } from "@/features/projects/plural"

type Failure = { message: string; retry: boolean }

/** Move selected cases to another open milestone of the project (AC-17, AC-18, EC-9). */
export function MoveCasesDialog({
  milestoneId,
  caseIds,
  targets,
  open,
  onOpenChange,
  onMoved,
}: {
  milestoneId: number
  caseIds: number[]
  targets: { id: number; name: string }[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onMoved: () => void
}) {
  const labelId = useId()
  const [target, setTarget] = useState(targets.length === 1 ? String(targets[0].id) : "")
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(false)

  function changeOpen(next: boolean) {
    if (next) {
      setTarget(targets.length === 1 ? String(targets[0].id) : "")
      setFailure(null)
    }
    onOpenChange(next)
  }

  async function confirm() {
    if (pending) return
    if (!target) return setFailure({ message: "Choose a milestone", retry: false })
    setPending(true)
    setFailure(null)
    const result = await sendJson("POST", `/api/milestones/${milestoneId}/cases/move`, {
      caseIds,
      targetMilestoneId: Number(target),
    })
    setPending(false)
    if (result.kind === "ok") return onMoved()
    if (result.kind === "failed") return setFailure({ message: result.message, retry: true })
    setFailure({ message: result.body.error, retry: false })
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Move {count(caseIds.length, "case")}</DialogTitle>
          <DialogDescription>
            {targets.length === 0
              ? "No other open milestone"
              : "The cases keep their content and ID and leave this milestone."}
          </DialogDescription>
        </DialogHeader>
        {targets.length > 0 && (
          <div className="flex flex-col gap-2">
            <span id={labelId} className="text-sm font-medium">
              Target milestone
            </span>
            <RadioGroup
              aria-labelledby={labelId}
              value={target}
              onValueChange={(value) => {
                setTarget(String(value))
                setFailure(null)
              }}
              className="max-h-64 overflow-y-auto"
            >
              {targets.map((t) => (
                <label key={t.id} className="flex min-h-11 items-center gap-2 sm:min-h-8">
                  <RadioGroupItem value={String(t.id)} />
                  <span className="min-w-0 [overflow-wrap:anywhere]">{t.name}</span>
                </label>
              ))}
            </RadioGroup>
          </div>
        )}
        <FormError
          message={failure?.message ?? null}
          onRetry={failure?.retry ? () => void confirm() : undefined}
          pending={pending}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => changeOpen(false)}>
            {targets.length === 0 ? "Close" : "Cancel"}
          </Button>
          {targets.length > 0 && (
            <Button type="button" onClick={() => void confirm()} disabled={pending}>
              {pending ? "Moving…" : "Move"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Names the number and that it is permanent; deletes only after confirmation (AC-19). */
export function DeleteCasesDialog({
  milestoneId,
  caseIds,
  open,
  onOpenChange,
  onDeleted,
}: {
  milestoneId: number
  caseIds: number[]
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const [failure, setFailure] = useState<Failure | null>(null)
  const [pending, setPending] = useState(false)

  function changeOpen(next: boolean) {
    if (next) setFailure(null)
    onOpenChange(next)
  }

  async function confirm() {
    if (pending) return
    setPending(true)
    setFailure(null)
    const result = await sendJson("DELETE", `/api/milestones/${milestoneId}/cases`, { caseIds })
    setPending(false)
    if (result.kind === "ok") return onDeleted()
    if (result.kind === "failed") return setFailure({ message: result.message, retry: true })
    setFailure({ message: result.body.error, retry: false })
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Delete {count(caseIds.length, "case")}?</DialogTitle>
          <DialogDescription>
            This permanently deletes {count(caseIds.length, "case")} with their history. This cannot
            be undone.
          </DialogDescription>
        </DialogHeader>
        <FormError
          message={failure?.message ?? null}
          onRetry={failure?.retry ? () => void confirm() : undefined}
          pending={pending}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => changeOpen(false)}>
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            onClick={() => void confirm()}
            disabled={pending}
          >
            {pending ? "Deleting…" : "Delete permanently"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
