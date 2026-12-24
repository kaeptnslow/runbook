import type { Metadata } from "next"
import Link from "next/link"
import { ArrowLeftIcon } from "lucide-react"
import { ThemeToggle } from "@/components/theme-toggle"
import { ShowcasePanel } from "@/features/design-system/showcase"

export const metadata: Metadata = {
  title: "Design System · Runbook",
}

export default function DesignSystemPage() {
  return (
    <main className="mx-auto flex w-full max-w-[1600px] flex-col gap-6 p-4 sm:p-8">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-col gap-1">
          <Link
            href="/"
            className="focus-ring inline-flex w-fit items-center gap-1 rounded-md text-muted-foreground hover:text-foreground hover:underline"
          >
            <ArrowLeftIcon aria-hidden="true" className="size-4" />
            Runbook
          </Link>
          <h1 className="text-2xl">Design System</h1>
          <p className="text-muted-foreground">
            Colors, type, spacing and building blocks in light and dark.
          </p>
        </div>
        <ThemeToggle />
      </header>
      <div className="grid gap-6 lg:grid-cols-2">
        <ShowcasePanel scheme="light" />
        <ShowcasePanel scheme="dark" />
      </div>
    </main>
  )
}
