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
import { FormError } from "@/features/projects/form-error"
import type { RunView } from "@/lib/runs.rules"
import { deleteRunRequest } from "./api"

/** "Delete run?" – permanent, with all details (AC-15). */
export function DeleteRunDialog({
  run,
  open,
  onOpenChange,
  onDeleted,
}: {
  run: RunView | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted: () => void
}) {
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<{ message: string; retry: boolean } | null>(null)

  async function confirm() {
    if (!run || pending) return
    setPending(true)
    setFailure(null)
    const result = await deleteRunRequest(run.id)
    setPending(false)
    if (result.kind === "ok" || (result.kind === "rejected" && result.status === 404)) {
      return onDeleted()
    }
    setFailure(
      result.kind === "failed"
        ? { message: result.message, retry: true }
        : { message: result.body.error, retry: false },
    )
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setFailure(null)
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="[overflow-wrap:anywhere]">Delete run “{run?.name}”?</DialogTitle>
          <DialogDescription>
            This permanently deletes this run with all its details. This cannot be undone.
          </DialogDescription>
        </DialogHeader>
        <FormError
          message={failure?.message ?? null}
          onRetry={failure?.retry ? () => void confirm() : undefined}
          pending={pending}
        />
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button type="button" variant="destructive" onClick={() => void confirm()} disabled={pending}>
            {pending ? "Deleting…" : "Delete permanently"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
