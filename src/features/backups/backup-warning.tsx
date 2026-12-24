import Link from "next/link"
import { TriangleAlertIcon } from "lucide-react"
import type { BackupWarning } from "@/lib/backups.rules"

/** On every page when backups fail or stay away (AC-11). */
export function BackupWarningBanner({ warning }: { warning: BackupWarning }) {
  if (!warning) return null
  return (
    <div
      role="alert"
      className="mb-4 flex flex-col gap-2 rounded-md border border-destructive bg-card p-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="flex items-start gap-2 text-destructive">
        <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>{warning.reason}</span>
      </p>
      <Link href="/backups" className="focus-ring shrink-0 rounded-md font-medium underline underline-offset-4">
        Open Backups
      </Link>
    </div>
  )
}
