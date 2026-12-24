"use client"

import { useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ChevronRightIcon, HistoryIcon, Trash2Icon } from "lucide-react"
import { EmptyState } from "@/components/list-states"
import { Button } from "@/components/ui/button"
import type { LatestRunView, RunView } from "@/lib/runs.rules"
import { nameKey } from "@/lib/names.rules"
import { cn } from "@/lib/utils"
import { DeleteRunDialog } from "./delete-run-dialog"
import { RunDetails } from "./run-details"
import { RunHistoryDialog } from "./run-history-dialog"
import { RunOutcomeBadge } from "./run-outcome"
import { RunSummary } from "./run-summary"

export const NO_RUNS = "No automated runs yet"

/**
 * The "Automated" tab: one row per run name with its newest run, failing names first (AC-8),
 * opened for details (AC-9), "History" (AC-10) and "Delete" (AC-15). A completed milestone is
 * read-only (AC-16).
 */
export function RunsTab({
  milestoneId,
  projectHref,
  completed,
  runs,
}: {
  milestoneId: number
  projectHref: string
  completed: boolean
  runs: LatestRunView[]
}) {
  const router = useRouter()
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set())
  const [history, setHistory] = useState<string | null>(null)
  const [historyReload, setHistoryReload] = useState(0)
  const [deleting, setDeleting] = useState<RunView | null>(null)
  const editable = !completed

  if (runs.length === 0) {
    return (
      <EmptyState
        message={`${NO_RUNS}.`}
        action={
          <p className="text-sm">
            Connect your project under{" "}
            <Link
              href={projectHref}
              className="focus-ring rounded-sm text-primary underline underline-offset-2 hover:text-primary-hover"
            >
              “Connect” on the project page
            </Link>
            . Its runs sent with record_run appear here.
          </p>
        }
      />
    )
  }

  const toggle = (key: string) =>
    setExpanded((set) => {
      const next = new Set(set)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })

  return (
    <>
      <ul className="divide-y divide-border rounded-md border border-border bg-card" aria-label="Automated runs">
        {runs.map((run) => {
          const rowKey = nameKey(run.name)
          const isOpen = expanded.has(rowKey)
          const panelId = `run-${run.id}-details`
          return (
            <li key={run.id} data-run={run.name} className="flex flex-col">
              <button
                type="button"
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(rowKey)}
                className="focus-ring flex min-h-11 w-full items-start gap-3 px-3 py-2 text-left hover:bg-muted/50"
              >
                <ChevronRightIcon
                  aria-hidden="true"
                  className={cn("mt-1 size-4 shrink-0 transition-transform", isOpen && "rotate-90")}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-1 sm:flex-row sm:items-center sm:gap-3">
                  <RunOutcomeBadge outcome={run.outcome} className="self-start sm:self-auto" />
                  <span className="min-w-0 font-medium [overflow-wrap:anywhere]">{run.name}</span>
                  <span className="sm:ml-auto">
                    <RunSummary run={run} />
                  </span>
                </span>
              </button>
              {isOpen && (
                <div id={panelId} className="flex flex-col gap-3 border-t border-border px-3 py-3 sm:pl-10">
                  <RunDetails run={run} />
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      disabled={run.olderRuns === 0}
                      onClick={() => setHistory(run.name)}
                    >
                      <HistoryIcon aria-hidden="true" />
                      History{run.olderRuns > 0 ? ` (${run.olderRuns})` : ""}
                    </Button>
                    {editable && (
                      <Button variant="outline" className="text-destructive" onClick={() => setDeleting(run)}>
                        <Trash2Icon aria-hidden="true" />
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <RunHistoryDialog
        milestoneId={milestoneId}
        name={history ?? ""}
        editable={editable}
        open={history !== null}
        onOpenChange={(next) => {
          if (!next) setHistory(null)
        }}
        onDelete={setDeleting}
        reload={historyReload}
      />
      <DeleteRunDialog
        run={deleting}
        open={deleting !== null}
        onOpenChange={(next) => {
          if (!next) setDeleting(null)
        }}
        onDeleted={() => {
          setDeleting(null)
          setHistoryReload((n) => n + 1)
          router.refresh()
        }}
      />
    </>
  )
}
