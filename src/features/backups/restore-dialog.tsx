"use client"

import { useEffect, useState } from "react"
import { TriangleAlertIcon } from "lucide-react"
import { ListSkeleton, ErrorState } from "@/components/list-states"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { FormError } from "@/features/projects/form-error"
import { LocalTime } from "@/features/results/local-time"
import { CONFIRM_WORD, isConfirmed } from "@/lib/backups.rules"
import type { RestorePreview } from "@/lib/server/backups"
import { loadPreview, restoreBackup } from "./api"

type Loaded = { state: "loading" } | { state: "error"; message: string } | { state: "ready"; preview: RestorePreview }

/** "Restore backup?": overview, typed confirmation, then the restore (AC-12 to AC-14, EC-1). */
export function RestoreDialog({
  name,
  onOpenChange,
}: {
  name: string | null
  onOpenChange: (open: boolean) => void
}) {
  const [loaded, setLoaded] = useState<Loaded>({ state: "loading" })
  const [attempt, setAttempt] = useState(0)
  const [typed, setTyped] = useState("")
  const [pending, setPending] = useState(false)
  const [failure, setFailure] = useState<string | null>(null)

  useEffect(() => {
    if (!name) return
    let active = true
    void loadPreview(name).then((answer) => {
      if (!active) return
      setLoaded(answer.ok ? { state: "ready", preview: answer.data } : { state: "error", message: answer.message })
    })
    return () => {
      active = false
    }
  }, [name, attempt])

  function reset() {
    setLoaded({ state: "loading" })
    setTyped("")
    setFailure(null)
    setPending(false)
  }

  async function confirm() {
    if (!name || pending || !isConfirmed(typed)) return
    setPending(true)
    setFailure(null)
    const answer = await restoreBackup(name)
    if (answer.ok) {
      // Everything on screen belongs to the old state: load the app anew (AC-15).
      window.location.href = new URL("/backups?restored=1", window.location.href).href
      return
    }
    setPending(false)
    setFailure(answer.message)
  }

  const preview = loaded.state === "ready" ? loaded.preview : null
  const canRestore = Boolean(preview?.usable) && isConfirmed(typed) && !pending

  return (
    <Dialog
      open={name !== null}
      onOpenChange={(next) => {
        if (pending) return
        if (!next) reset()
        onOpenChange(next)
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Restore backup?</DialogTitle>
          <DialogDescription className="[overflow-wrap:anywhere]">{name}</DialogDescription>
        </DialogHeader>

        {loaded.state === "loading" && <ListSkeleton rows={3} />}
        {loaded.state === "error" && (
          <ErrorState
            message={loaded.message}
            onRetry={() => {
              setLoaded({ state: "loading" })
              setAttempt((n) => n + 1)
            }}
          />
        )}
        {preview && !preview.usable && (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-border bg-card p-3 text-destructive">
            <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <p>
              <span className="font-medium">This backup cannot be restored.</span> {preview.reason}
            </p>
          </div>
        )}
        {preview?.usable && preview.backup && (
          <div className="flex flex-col gap-4">
            <p>
              Backup from <LocalTime iso={preview.createdAt} />
            </p>
            <table className="w-full text-sm">
              <caption className="sr-only">Contents of the backup and of the current state</caption>
              <thead>
                <tr className="border-b border-border text-left text-muted-foreground">
                  <th scope="col" className="py-1 font-medium" />
                  <th scope="col" className="py-1 text-right font-medium">In backup</th>
                  <th scope="col" className="py-1 text-right font-medium">Current</th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                {(
                  [
                    ["Projects", "projects"],
                    ["Cases", "cases"],
                    ["Images", "images"],
                  ] as const
                ).map(([label, key]) => (
                  <tr key={key} className="border-b border-border last:border-0">
                    <th scope="row" className="py-1 text-left font-normal">{label}</th>
                    <td className="py-1 text-right">{preview.backup![key]}</td>
                    <td className="py-1 text-right">{preview.current[key]}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="flex items-start gap-2 rounded-md border border-border bg-card p-3">
              <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
              <span>
                The current state will be replaced by this backup: all projects, cases, results and images.
                Runbook first backs up the current state, so you can go back to it.
              </span>
            </p>
            <div className="flex flex-col gap-2">
              <Label htmlFor="restore-confirm">Type {CONFIRM_WORD} to confirm</Label>
              <Input
                id="restore-confirm"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                disabled={pending}
                onKeyDown={(e) => {
                  if (e.key === "Enter") void confirm()
                }}
              />
            </div>
          </div>
        )}

        <FormError message={failure} />
        {pending && (
          <p role="status" className="text-muted-foreground">
            Restoring… Backing up the current state first. Changes are paused until this has finished.
          </p>
        )}

        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            disabled={pending}
            onClick={() => {
              reset()
              onOpenChange(false)
            }}
          >
            Cancel
          </Button>
          {preview?.usable && (
            <Button type="button" variant="destructive" disabled={!canRestore} onClick={() => void confirm()}>
              {pending ? "Restoring…" : "Restore"}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
