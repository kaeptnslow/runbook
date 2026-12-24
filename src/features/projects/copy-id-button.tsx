"use client"

import { useEffect, useRef, useState } from "react"
import { CheckIcon, CopyIcon } from "lucide-react"
import { Button } from "@/components/ui/button"

/** Shows the project ID and copies it (AC-5). Without clipboard access it selects the ID (EC-8). */
export function CopyIdButton({ id }: { id: string }) {
  const [state, setState] = useState<"idle" | "copied" | "select">("idle")
  const idRef = useRef<HTMLElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  function selectId() {
    const node = idRef.current
    const selection = window.getSelection()
    if (!node || !selection) return
    const range = document.createRange()
    range.selectNodeContents(node)
    selection.removeAllRanges()
    selection.addRange(range)
  }

  async function copy() {
    clearTimeout(timer.current)
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard")
      await navigator.clipboard.writeText(id)
      setState("copied")
      timer.current = setTimeout(() => setState("idle"), 2000)
    } catch {
      selectId()
      setState("select")
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <code
        ref={idRef}
        data-testid="project-id"
        className="rounded-md bg-muted px-2 py-1 font-mono text-sm break-all select-all"
      >
        {id}
      </code>
      <Button type="button" variant="outline" onClick={() => void copy()}>
        {state === "copied" ? (
          <CheckIcon aria-hidden="true" />
        ) : (
          <CopyIcon aria-hidden="true" />
        )}
        {state === "copied" ? "Copied" : "Copy ID"}
      </Button>
      <span role="status" className="text-xs text-muted-foreground">
        {state === "select" ? "The ID is selected. Press Ctrl+C (or ⌘C) to copy it." : ""}
      </span>
    </div>
  )
}
