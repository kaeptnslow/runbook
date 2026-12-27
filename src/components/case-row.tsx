"use client"

import * as React from "react"
import { ChevronRightIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import {
  STATUS_ICON,
  STATUS_ICON_CLASS,
  STATUS_PRESSED_CLASS,
  StatusBadge,
} from "@/components/status-badge"
import { CASE_STATUS_LABEL, type CaseStatus } from "@/lib/case-status"
import { cn } from "@/lib/utils"

export type CaseRowData = {
  title: string
  status: CaseStatus
  preparation?: string
  steps: string[]
  expected: string
}

type RatingStatus = Exclude<CaseStatus, "open">
const RATINGS: RatingStatus[] = ["passed", "failed", "skipped"]

/**
 * One manual case: status left, title in the middle (toggles the details), Passed, Failed and
 * Skipped on the right; on phones the three buttons sit below the title (AC-13, EC-3).
 *
 * PROJ-3 reuses the row: `ratings={false}` hides the buttons (completed milestones), `leading` and
 * `trailing` hold a selection box and actions, `details` replaces the default details panel.
 * PROJ-4 rates with `onRate` and controls the expansion with `open` / `onOpenChange`.
 */
export function CaseRow({
  data,
  onRate,
  defaultOpen = false,
  open,
  onOpenChange,
  ratings = true,
  leading,
  badge,
  trailing,
  details,
  className,
}: {
  data: CaseRowData
  onRate?: (status: RatingStatus) => void
  defaultOpen?: boolean
  /** Controlled expansion, e.g. to open the row after "Failed" (PROJ-4 AC-4). */
  open?: boolean
  onOpenChange?: (open: boolean) => void
  ratings?: boolean
  leading?: React.ReactNode
  badge?: React.ReactNode
  trailing?: React.ReactNode
  details?: React.ReactNode
  className?: string
}) {
  const commentId = React.useId()
  return (
    <Collapsible
      defaultOpen={defaultOpen}
      open={open}
      onOpenChange={onOpenChange ? (next) => onOpenChange(next) : undefined}
      className={cn("@container bg-card", className)}
    >
      <div className="flex min-h-10 flex-col gap-2 px-3 py-2 @xl:flex-row @xl:items-center @xl:gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3 @xl:items-center">
          {leading}
          <StatusBadge status={data.status} className="mt-2.5 sm:mt-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-y-0.5 @xl:flex-row @xl:items-center @xl:gap-x-3">
            <CollapsibleTrigger className="group/case focus-ring flex min-h-11 min-w-0 flex-1 items-start gap-1 rounded-md py-2.5 text-left font-medium hover:underline sm:min-h-0 sm:py-0">
              <ChevronRightIcon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-transform group-data-panel-open/case:rotate-90"
              />
              <span className="min-w-0 [overflow-wrap:anywhere]">{data.title}</span>
            </CollapsibleTrigger>
            {badge}
          </div>
        </div>
        {trailing}
        {ratings && (
          <div
            role="group"
            aria-label={`Rate ${data.title}`}
            className="grid grid-cols-3 gap-2 @xl:flex @xl:shrink-0"
          >
            {RATINGS.map((status) => {
              const Icon = STATUS_ICON[status]
              return (
                <Button
                  key={status}
                  variant="outline"
                  aria-label={`Mark "${data.title}" as ${status}`}
                  aria-pressed={data.status === status}
                  onClick={() => onRate?.(status)}
                  className={STATUS_PRESSED_CLASS[status]}
                >
                  <Icon aria-hidden="true" className={STATUS_ICON_CLASS[status]} />
                  {CASE_STATUS_LABEL[status]}
                </Button>
              )
            })}
          </div>
        )}
      </div>
      <CollapsibleContent className="h-(--collapsible-panel-height) overflow-hidden transition-[height] duration-150 ease-out data-ending-style:h-0 data-starting-style:h-0">
        {details ?? (
          <div className="grid gap-4 border-t border-border px-3 py-3 @xl:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-3">
              {data.preparation ? (
                <section>
                  <h4 className="text-xs text-muted-foreground">Preparation</h4>
                  <p className="[overflow-wrap:anywhere]">{data.preparation}</p>
                </section>
              ) : null}
              <section>
                <h4 className="text-xs text-muted-foreground">Steps</h4>
                <ol className="list-decimal pl-5">
                  {data.steps.map((step, i) => (
                    <li key={i} className="[overflow-wrap:anywhere]">
                      {step}
                    </li>
                  ))}
                </ol>
              </section>
              <section>
                <h4 className="text-xs text-muted-foreground">Expected result</h4>
                <p className="[overflow-wrap:anywhere]">{data.expected}</p>
              </section>
            </div>
            <div className="flex min-w-0 flex-col gap-3">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={commentId}>Comment</Label>
                <Textarea id={commentId} placeholder="What did you observe?" />
              </div>
              <section>
                <h4 className="text-xs text-muted-foreground">Screenshot</h4>
                <div className="mt-1 flex min-h-16 items-center justify-center rounded-md border border-dashed border-input p-3 text-center text-xs text-muted-foreground">
                  No screenshot yet
                </div>
              </section>
            </div>
          </div>
        )}
      </CollapsibleContent>
    </Collapsible>
  )
}
