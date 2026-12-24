"use client"

import { useEffect, useState } from "react"
import { LinkedText } from "@/components/linked-text"
import { ListSkeleton } from "@/components/list-states"
import { StatusBadge } from "@/components/status-badge"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { ORIGIN_LABEL, type ResultView } from "@/lib/results.rules"
import { FormError } from "@/features/projects/form-error"
import { loadHistory } from "./api"
import { LocalTime } from "./local-time"
import { ScreenshotStrip } from "./screenshots"

type State =
  | { kind: "loading" }
  | { kind: "failed"; message: string }
  | { kind: "loaded"; results: ResultView[] }

/** Every rating of a case, newest first, with status, time, origin, comment and images (AC-11). */
export function HistoryDialog({
  caseId,
  caseTitle,
  editable,
  open,
  onOpenChange,
  onChanged,
}: {
  caseId: number
  caseTitle: string
  editable: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onChanged: () => void
}) {
  const [state, setState] = useState<State>({ kind: "loading" })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!open) return
    let active = true
    void loadHistory(caseId).then((answer) => {
      if (!active) return
      setState(answer.ok ? { kind: "loaded", results: answer.results } : { kind: "failed", message: answer.message })
    })
    return () => {
      active = false
    }
  }, [open, caseId, attempt])

  function removeImage(token: string) {
    setState((s) =>
      s.kind === "loaded"
        ? {
            kind: "loaded",
            results: s.results.map((r) => ({
              ...r,
              screenshots: r.screenshots.filter((x) => x.token !== token),
            })),
          }
        : s,
    )
    onChanged()
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>History</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">{caseTitle}</DialogDescription>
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
        {state.kind === "loaded" && state.results.length === 0 && (
          <p className="text-muted-foreground">No results yet.</p>
        )}
        {state.kind === "loaded" && state.results.length > 0 && (
          <ol className="flex flex-col divide-y divide-border" aria-label="Results, newest first">
            {state.results.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-3 first:pt-0">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <StatusBadge status={r.status} />
                  <span className="text-sm">
                    <LocalTime iso={r.createdAt} />
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {ORIGIN_LABEL[r.origin]}
                    {r.restored ? " · Restored by Undo" : ""}
                  </span>
                </div>
                {r.comment && <LinkedText text={r.comment} />}
                <ScreenshotStrip
                  screenshots={r.screenshots}
                  label={`Images of the result from ${r.createdAt}`}
                  onDeleted={editable ? removeImage : undefined}
                />
              </li>
            ))}
          </ol>
        )}
      </DialogContent>
    </Dialog>
  )
}
