import Link from "next/link"
import { ProgressBar } from "@/components/progress-bar"
import type { MilestoneWithContent } from "@/lib/server/store"
import { MilestoneActions } from "./milestone-actions"
import { MilestoneStatusBadge } from "./milestone-status"
import { actionData, milestoneHref, progressCounts } from "./view"

/** Rows with dividers, no cards (docs/design-system.md). */
export function MilestoneList({
  milestones,
  label,
  withActions = true,
}: {
  milestones: MilestoneWithContent[]
  label: string
  withActions?: boolean
}) {
  return (
    <ul aria-label={label} className="divide-y divide-border rounded-md border border-border bg-card">
      {milestones.map((m) => (
        <li
          key={m.id}
          className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:gap-4"
        >
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <div className="flex min-w-0 items-center gap-2">
              <Link
                href={milestoneHref(m.projectId, m.id)}
                className="focus-ring min-w-0 truncate rounded-md font-medium hover:underline"
              >
                {m.name}
              </Link>
              <MilestoneStatusBadge status={m.status} />
            </div>
            <ProgressBar counts={progressCounts(m)} className="max-w-md" />
          </div>
          {withActions && <MilestoneActions milestone={actionData(m)} layout="menu" />}
        </li>
      ))}
    </ul>
  )
}
