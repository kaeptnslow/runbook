import { summarizeProgress, type StatusCounts } from "@/lib/progress"
import type { CaseStatus } from "@/lib/case-status"
import { cn } from "@/lib/utils"

const SEGMENT_CLASS: Record<CaseStatus, string> = {
  passed: "bg-passed",
  failed: "bg-failed",
  skipped: "bg-skipped",
  open: "bg-open-surface",
}

/** Progress of a milestone in status colours with the numbers below (AC-12, EC-4). */
export function ProgressBar({
  counts,
  className,
}: {
  counts: Partial<StatusCounts>
  className?: string
}) {
  const { segments, label } = summarizeProgress(counts)
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div
        aria-hidden="true"
        data-slot="progress-track"
        className="flex h-2 w-full gap-px overflow-hidden rounded-md border border-border bg-muted"
      >
        {segments.map(({ status, count }) => (
          <div
            key={status}
            data-status={status}
            className={cn("h-full", SEGMENT_CLASS[status])}
            // Width follows the data; a class cannot express arbitrary ratios.
            style={{ flexGrow: count, flexBasis: 0 }}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground tabular-nums">{label}</p>
    </div>
  )
}
