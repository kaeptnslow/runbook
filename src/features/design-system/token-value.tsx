"use client"

import * as React from "react"

/**
 * Shows the current value of a CSS custom property as resolved at this element, so the page
 * displays what the central stylesheet defines instead of a second copy (AC-3).
 */
export function TokenValue({ name, className }: { name: string; className?: string }) {
  const ref = React.useRef<HTMLElement>(null)
  const [value, setValue] = React.useState("")
  React.useEffect(() => {
    if (!ref.current) return
    const raw = getComputedStyle(ref.current).getPropertyValue(`--${name}`).trim()
    setValue(raw.startsWith("#") ? raw.toUpperCase() : raw)
  }, [name])
  return (
    <code ref={ref} data-token={name} className={className}>
      {value || " "}
    </code>
  )
}
