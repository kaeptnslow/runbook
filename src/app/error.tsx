"use client"

import { ErrorState } from "@/components/list-states"

/** A page could not be loaded: what went wrong, plus "Try again" (docs/app-shell.md). */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  return <ErrorState message="This page could not be loaded." onRetry={reset} />
}
