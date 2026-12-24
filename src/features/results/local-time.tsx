"use client"

import { useSyncExternalStore } from "react"

const subscribe = () => () => {}

/**
 * A stored UTC time in the browser's time zone. The server renders the UTC date only, so the
 * first render matches; the browser then shows date and time.
 */
export function LocalTime({ iso, dateOnly = false }: { iso: string; dateOnly?: boolean }) {
  const inBrowser = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  )
  const date = new Date(iso)
  const text = !inBrowser
    ? iso.slice(0, 10)
    : date.toLocaleString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
        ...(dateOnly ? {} : { hour: "2-digit", minute: "2-digit" }),
      })
  return (
    <time dateTime={iso} className="tabular-nums">
      {text}
    </time>
  )
}
