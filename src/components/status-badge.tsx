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

/** Icon of a neutral button or filter in its status colour. */
export const STATUS_ICON_CLASS: Record<CaseStatus, string> = {
  passed: "text-passed",
  failed: "text-failed",
  skipped: "text-skipped",
  open: "text-open",
}

/** The chosen button in its status colour. */
export const STATUS_PRESSED_CLASS: Record<CaseStatus, string> = {
  passed: "aria-pressed:border-passed aria-pressed:bg-passed-surface aria-pressed:text-passed",
  failed: "aria-pressed:border-failed aria-pressed:bg-failed-surface aria-pressed:text-failed",
  skipped: "aria-pressed:border-skipped aria-pressed:bg-skipped-surface aria-pressed:text-skipped",
  open: "aria-pressed:border-open aria-pressed:bg-open-surface aria-pressed:text-open",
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
