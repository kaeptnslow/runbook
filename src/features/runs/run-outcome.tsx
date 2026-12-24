import { CheckIcon, OctagonXIcon, XIcon } from "lucide-react"
import { RUN_OUTCOME_LABEL, type RunOutcome } from "@/lib/runs.rules"
import { cn } from "@/lib/utils"

const ICON = { passed: CheckIcon, failed: XIcon, aborted: OctagonXIcon } as const

/** Result of a run with icon, word and status colour; "Did not finish" counts as failed (AC-6). */
export function RunOutcomeBadge({ outcome, className }: { outcome: RunOutcome; className?: string }) {
  const Icon = ICON[outcome]
  return (
    <span
      data-outcome={outcome}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        outcome === "passed" ? "bg-passed-surface text-passed" : "bg-failed-surface text-failed",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {RUN_OUTCOME_LABEL[outcome]}
    </span>
  )
}
