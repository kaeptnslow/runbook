import { ListSkeleton } from "@/components/list-states"
import { Skeleton } from "@/components/ui/skeleton"

/** Placeholder rows in the shape of the list while a page loads. */
export default function Loading() {
  return (
    <div className="flex flex-col gap-6">
      <Skeleton className="h-8 w-48" />
      <ListSkeleton rows={4} />
    </div>
  )
}
