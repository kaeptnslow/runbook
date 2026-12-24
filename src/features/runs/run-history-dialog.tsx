"use client"

import { useEffect, useState } from "react"
import { ChevronRightIcon, Trash2Icon } from "lucide-react"
import { ListSkeleton } from "@/components/list-states"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { FormError } from "@/features/projects/form-error"
import type { RunView } from "@/lib/runs.rules"
import { cn } from "@/lib/utils"
import { loadRunHistory } from "./api"
import { RunDetails } from "./run-details"
import { RunOutcomeBadge } from "./run-outcome"
import { RunSummary } from "./run-summary"

type State =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "loaded"; runs: RunView[] }

/** Older runs of one name, newest first, each with its details (AC-10). */
export function RunHistoryDialog({
  milestoneId,
  name,
  editable,
  open,
  onOpenChange,
  onDelete,
  reload,
}: {
  milestoneId: number
  name: string
  editable: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onDelete: (run: RunView) => void
  /** Changes after a deletion, so the list is loaded again. */
  reload: number
}) {
  const [state, setState] = useState<State>({ kind: "loading" })
  const [attempt, setAttempt] = useState(0)
  const [expanded, setExpanded] = useState<ReadonlySet<number>>(new Set())

  useEffect(() => {
    if (!open) return
    let active = true
    void loadRunHistory(milestoneId, name).then((answer) => {
      if (!active) return
      // The first run is the current one in the row; the history lists the older ones.
      setState(answer.ok ? { kind: "loaded", runs: answer.runs.slice(1) } : { kind: "failed", message: answer.message })
    })
    return () => {
      active = false
    }
  }, [open, milestoneId, name, attempt, reload])

  const toggle = (id: number) =>
    setExpanded((set) => {
      const next = new Set(set)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>History</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">{name}</DialogDescription>
        </DialogHeader>
        {state.kind === "loading" && <ListSkeleton rows={2} />}
        {state.kind === "failed" && (
          <FormError
            message={state.message}
            onRetry={() => {
              setState({ kind: "loading" })
              setAttempt((n) => n + 1)
            }}
          />
        )}
        {state.kind === "loaded" && state.runs.length === 0 && (
          <p className="text-muted-foreground">No older runs.</p>
        )}
        {state.kind === "loaded" && state.runs.length > 0 && (
          <ol className="flex flex-col divide-y divide-border" aria-label="Older runs, newest first">
            {state.runs.map((run) => {
              const isOpen = expanded.has(run.id)
              return (
                <li key={run.id} className="flex flex-col gap-2 py-3 first:pt-0">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggle(run.id)}
                    className="focus-ring flex min-h-10 w-full items-start gap-2 rounded-sm text-left"
                  >
                    <ChevronRightIcon
                      aria-hidden="true"
                      className={cn("mt-1 size-4 shrink-0 transition-transform", isOpen && "rotate-90")}
                    />
                    <span className="flex min-w-0 flex-col gap-1">
                      <RunOutcomeBadge outcome={run.outcome} className="self-start" />
                      <RunSummary run={run} />
                    </span>
                  </button>
                  {isOpen && (
                    <div className="flex flex-col gap-3 pl-6">
                      <RunDetails run={run} />
                      {editable && (
                        <Button
                          variant="outline"
                          className="self-start text-destructive"
                          onClick={() => onDelete(run)}
                        >
                          <Trash2Icon aria-hidden="true" />
                          Delete
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  )
}
