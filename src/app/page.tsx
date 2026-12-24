import Link from "next/link"
import { ThemeToggle } from "@/components/theme-toggle"

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-4 text-center sm:p-20">
      <h1 className="text-2xl tracking-tight">Runbook</h1>
      <p className="max-w-xl text-muted-foreground">
        Track manual tests, tasks and automated test runs for each project milestone in one place.
      </p>
      <ThemeToggle />
      <Link
        href="/design-system"
        className="focus-ring rounded-md text-primary underline-offset-4 hover:underline"
      >
        Design System
      </Link>
    </main>
  )
}
