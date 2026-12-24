"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { EllipsisIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { sendJson, type FailingRunInfo } from "./api-client"
import { CompleteDialog, DeleteMilestoneDialog } from "./milestone-dialogs"
import { NameDialog } from "./name-dialog"
import { FormError } from "./form-error"

export type MilestoneActionData = {
  id: number
  projectId: string
  name: string
  status: "open" | "completed"
  cases: number
  runs: number
  open: number
  failed: number
}

/** What the question before completing showed (PROJ-2 AC-9, PROJ-6 AC-13, EC-6). */
type CompleteExpected = { open: number; failed: number; failedRuns: number; runsStamp: string }

export const READ_ONLY_HINT = "This milestone is completed. Reopen it to make changes."
export const DELETE_HINT = "This milestone is completed. Reopen it before deleting it."

/**
 * Rename, Complete / Reopen and Delete for one milestone. `layout="menu"` for list rows,
 * `layout="buttons"` for the milestone page header.
 */
export function MilestoneActions({
  milestone,
  layout,
  afterDelete,
}: {
  milestone: MilestoneActionData
  layout: "menu" | "buttons"
  afterDelete?: string
}) {
  const router = useRouter()
  const [renameOpen, setRenameOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [completeOpen, setCompleteOpen] = useState(false)
  const [completeCounts, setCompleteCounts] = useState<CompleteExpected>({
    open: 0,
    failed: 0,
    failedRuns: 0,
    runsStamp: "0:0",
  })
  const [completeRuns, setCompleteRuns] = useState<FailingRunInfo[]>([])
  const [completeNotice, setCompleteNotice] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<{ message: string; retry: boolean } | null>(null)
  const [statusError, setStatusError] = useState<{ message: string; retry?: () => void } | null>(
    null,
  )
  const completed = milestone.status === "completed"
  const name = milestone.name

  async function complete(expected?: CompleteExpected) {
    if (pending) return
    setPending(true)
    setFailure(null)
    setStatusError(null)
    const result = await sendJson(
      "POST",
      `/api/milestones/${milestone.id}/complete`,
      expected ? { expected } : {},
    )
    setPending(false)
    if (result.kind === "ok") {
      setCompleteOpen(false)
      router.refresh()
      return
    }
    if (result.kind === "rejected" && result.body.code === "confirm" && result.body.counts) {
      setCompleteCounts({
        open: result.body.counts.open ?? 0,
        failed: result.body.counts.failed ?? 0,
        failedRuns: result.body.counts.failedRuns ?? 0,
        runsStamp: result.body.runsStamp ?? "0:0",
      })
      setCompleteRuns(result.body.failingRuns ?? [])
      setCompleteNotice(expected ? result.body.error : null)
      setCompleteOpen(true)
      // The page behind the question shows the new state too (PROJ-6 EC-6).
      if (expected) router.refresh()
      return
    }
    const message = result.kind === "failed" ? result.message : result.body.error
    const retry = result.kind === "failed"
    if (completeOpen) setFailure({ message, retry })
    else setStatusError({ message, retry: () => void complete(expected) })
  }

  async function reopen() {
    if (pending) return
    setPending(true)
    setStatusError(null)
    const result = await sendJson("POST", `/api/milestones/${milestone.id}/reopen`)
    setPending(false)
    if (result.kind === "ok") return router.refresh()
    setStatusError({
      message: result.kind === "failed" ? result.message : result.body.error,
      retry: () => void reopen(),
    })
  }

  /** AC-10, AC-13: a completed milestone refuses changes and says why. */
  function guarded(action: () => void, reason: string) {
    return () => {
      if (!completed) return action()
      setStatusError({ message: reason, retry: undefined })
    }
  }
  const openRename = guarded(() => setRenameOpen(true), READ_ONLY_HINT)
  const openDelete = guarded(() => setDeleteOpen(true), DELETE_HINT)

  const dialogs = (
    <>
      <NameDialog
        mode={{ kind: "rename-milestone", milestoneId: milestone.id, name }}
        open={renameOpen}
        onOpenChange={setRenameOpen}
        onSaved={() => {
          setRenameOpen(false)
          router.refresh()
        }}
      />
      <DeleteMilestoneDialog
        milestone={{ id: milestone.id, name, cases: milestone.cases, runs: milestone.runs }}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        onDeleted={() => {
          setDeleteOpen(false)
          if (afterDelete) router.push(afterDelete)
          router.refresh()
        }}
      />
      <CompleteDialog
        milestoneName={name}
        counts={completeCounts}
        failingRuns={completeRuns}
        notice={completeNotice}
        open={completeOpen}
        onOpenChange={(next) => {
          setCompleteOpen(next)
          if (!next) setFailure(null)
        }}
        onConfirm={() => void complete(completeCounts)}
        pending={pending}
        failure={failure}
      />
    </>
  )

  const errorBox = statusError && (
    <FormError message={statusError.message} onRetry={statusError.retry} pending={pending} />
  )

  if (layout === "buttons") {
    return (
      <div className="flex flex-col items-start gap-2 sm:items-end">
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={openRename}>
            Rename
          </Button>
          {completed ? (
            <Button variant="outline" onClick={() => void reopen()} disabled={pending}>
              Reopen
            </Button>
          ) : (
            <Button variant="outline" onClick={() => void complete()} disabled={pending}>
              Complete
            </Button>
          )}
          <Button
            variant="outline"
            className="text-destructive"
            onClick={openDelete}
           
          >
            Delete
          </Button>
        </div>
        {errorBox}
        {dialogs}
      </div>
    )
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <div className="flex items-center gap-2">
      {completed && (
        <Button variant="outline" onClick={() => void reopen()} disabled={pending}>
          Reopen
        </Button>
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button variant="ghost" size="icon" aria-label={`Actions for ${name}`} />}
        >
          <EllipsisIcon aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={openRename}>
            Rename
          </DropdownMenuItem>
          {completed ? (
            <DropdownMenuItem onClick={() => void reopen()}>Reopen</DropdownMenuItem>
          ) : (
            <DropdownMenuItem onClick={() => void complete()}>Complete</DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem variant="destructive" onClick={openDelete}>
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      </div>
      {errorBox}
      {dialogs}
    </div>
  )
}
