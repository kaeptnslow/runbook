import { CircleAlertIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { cn } from "@/lib/utils"

/** Placeholder rows in the shape of a case list while it loads (AC-14). */
export function ListSkeleton({ rows = 3, className }: { rows?: number; className?: string }) {
  return (
    <div
      role="status"
      aria-label="Loading"
      className={cn("divide-y divide-border rounded-md border border-border bg-card", className)}
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} data-slot="skeleton-row" className="flex min-h-10 items-center gap-3 px-3 py-2">
          <Skeleton className="h-5 w-16" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="hidden h-8 w-48 sm:block" />
        </div>
      ))}
    </div>
  )
}

/** One short sentence and the next step (AC-14). */
export function EmptyState({
  message,
  action,
  className,
}: {
  message: string
  action?: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-3 rounded-md border border-border bg-card p-4",
        className,
      )}
    >
      <p className="text-muted-foreground">{message}</p>
      {action}
    </div>
  )
}

/** What went wrong plus "Try again" (AC-14). */
export function ErrorState({
  message,
  onRetry,
  className,
}: {
  message: string
  onRetry?: () => void
  className?: string
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-start gap-3 rounded-md border border-border bg-card p-4",
        className,
      )}
    >
      <p className="flex items-start gap-2 text-destructive">
        <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>{message}</span>
      </p>
      <Button variant="outline" onClick={onRetry}>
        Try again
      </Button>
    </div>
  )
}
