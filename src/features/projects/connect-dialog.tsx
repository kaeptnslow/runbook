"use client"

import { useEffect, useId, useRef, useState } from "react"
import { CheckIcon, CopyIcon, PlugIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { mcpConfiguration, mcpEndpoint, projectInstruction } from "./connect"

/** Copies a text; without clipboard access it selects the text instead (as "Copy ID", PROJ-2 EC-8). */
function CopyBlock({
  label,
  value,
  multiline = false,
}: {
  label: string
  value: string
  multiline?: boolean
}) {
  const id = useId()
  const ref = useRef<HTMLPreElement>(null)
  const [state, setState] = useState<"idle" | "copied" | "select">("idle")
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])

  async function copy() {
    clearTimeout(timer.current)
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard")
      await navigator.clipboard.writeText(value)
      setState("copied")
      timer.current = setTimeout(() => setState("idle"), 2000)
    } catch {
      const node = ref.current
      const selection = window.getSelection()
      if (node && selection) {
        const range = document.createRange()
        range.selectNodeContents(node)
        selection.removeAllRanges()
        selection.addRange(range)
      }
      setState("select")
    }
  }

  return (
    <section aria-labelledby={id} className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <h3 id={id} className="text-sm font-medium">
          {label}
        </h3>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={`Copy ${label.toLowerCase()}`}
          onClick={() => void copy()}
        >
          {state === "copied" ? <CheckIcon aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}
          {state === "copied" ? "Copied" : "Copy"}
        </Button>
      </div>
      <pre
        ref={ref}
        data-testid={`connect-${label.toLowerCase().replace(/\s+/g, "-")}`}
        className={
          multiline
            ? "max-h-64 overflow-auto rounded-md bg-muted px-3 py-2 font-mono text-xs select-all"
            : "rounded-md bg-muted px-3 py-2 font-mono text-sm [overflow-wrap:anywhere] whitespace-pre-wrap select-all"
        }
      >
        {value}
      </pre>
      <span role="status" className="text-xs text-muted-foreground">
        {state === "select" ? "The text is selected. Press Ctrl+C (or ⌘C) to copy it." : ""}
      </span>
    </section>
  )
}

/**
 * "Connect" on the project page (PROJ-5 AC-1): address, project ID and a ready configuration.
 * The address is the one this page was opened with, so it works from other devices too.
 */
export function ConnectButton({ projectId }: { projectId: string }) {
  const [open, setOpen] = useState(false)
  const [origin, setOrigin] = useState("")

  function changeOpen(next: boolean) {
    if (next) setOrigin(window.location.origin)
    setOpen(next)
  }

  const endpoint = mcpEndpoint(origin)
  return (
    <>
      <Button variant="outline" onClick={() => changeOpen(true)}>
        <PlugIcon aria-hidden="true" />
        Connect
      </Button>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Connect a project</DialogTitle>
            <DialogDescription>
              Add this MCP server to the AI tool of your project. Every command names the project
              ID, so one configuration serves all projects.
            </DialogDescription>
          </DialogHeader>
          {open && origin && (
            <div className="flex min-w-0 flex-col gap-4">
              <CopyBlock label="Address" value={endpoint} />
              <CopyBlock label="Project ID" value={projectId} />
              <CopyBlock label="Configuration" value={mcpConfiguration(origin)} multiline />
              <CopyBlock
                label="Instruction for the AI"
                value={projectInstruction(projectId)}
              />
              <p className="text-xs text-muted-foreground">
                There is no login yet. Use Runbook only in your local network.
              </p>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
