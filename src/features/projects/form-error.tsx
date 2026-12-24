import { CircleAlertIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Why saving failed, with "Try again" when a retry makes sense (EC-6). */
export function FormError({
  message,
  onRetry,
  pending,
}: {
  message: string | null
  onRetry?: () => void
  pending?: boolean
}) {
  if (!message) return null
  return (
    <div
      role="alert"
      className="flex flex-col items-start gap-2 rounded-md border border-border bg-card p-3"
    >
      <p className="flex items-start gap-2 text-destructive">
        <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
        <span>{message}</span>
      </p>
      {onRetry && (
        <Button type="button" variant="outline" onClick={onRetry} disabled={pending}>
          Try again
        </Button>
      )}
    </div>
  )
}
