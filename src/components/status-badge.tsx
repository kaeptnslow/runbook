import { CheckIcon, CircleIcon, SkipForwardIcon, XIcon } from "lucide-react"
import { CASE_STATUS_LABEL, type CaseStatus } from "@/lib/case-status"
import { cn } from "@/lib/utils"

export const STATUS_ICON = {
  passed: CheckIcon,
  failed: XIcon,
  skipped: SkipForwardIcon,
  open: CircleIcon,
} as const

const STATUS_CLASS: Record<CaseStatus, string> = {
  passed: "bg-passed-surface text-passed",
  failed: "bg-failed-surface text-failed",
  skipped: "bg-skipped-surface text-skipped",
  open: "bg-open-surface text-open",
}

/** Status with icon, word and colour (AC-11). */
export function StatusBadge({ status, className }: { status: CaseStatus; className?: string }) {
  const Icon = STATUS_ICON[status]
  return (
    <span
      data-status={status}
      className={cn(
        "inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        STATUS_CLASS[status],
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {CASE_STATUS_LABEL[status]}
    </span>
  )
}
