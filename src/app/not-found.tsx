import Link from "next/link"

/** Deleted or unknown projects and milestones (EC-5). */
export default function NotFound() {
  return (
    <div className="flex flex-col items-start gap-3">
      <h1 className="text-2xl font-semibold">Not found</h1>
      <p className="text-muted-foreground">
        This page does not exist. The project or milestone may have been deleted.
      </p>
      <Link href="/" className="focus-ring rounded-md text-primary underline-offset-4 hover:underline">
        Go to all projects
      </Link>
    </div>
  )
}
