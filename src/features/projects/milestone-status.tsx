import { CircleCheckIcon, CircleDotIcon } from "lucide-react"
import type { MilestoneStatus } from "@/lib/server/store"
import { cn } from "@/lib/utils"

/** "Open" or "Completed", with icon and word. Neutral colours: green/red/yellow are for cases. */
export function MilestoneStatusBadge({
  status,
  className,
}: {
  status: MilestoneStatus
  className?: string
}) {
  const Icon = status === "completed" ? CircleCheckIcon : CircleDotIcon
  return (
    <span
      data-milestone-status={status}
      className={cn(
        "inline-flex w-fit shrink-0 items-center gap-1 rounded-md border border-border px-2 py-0.5 text-xs font-medium",
        status === "completed" ? "bg-muted text-muted-foreground" : "bg-accent text-foreground",
        className,
      )}
    >
      <Icon aria-hidden="true" className="size-3.5" />
      {status === "completed" ? "Completed" : "Open"}
    </span>
  )
}
