"use client"

import { useId, useState } from "react"
import { useRouter } from "next/navigation"
import { PlusIcon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { sendJson } from "./api-client"
import { FormError } from "./form-error"
import { NameDialog } from "./name-dialog"
import { count } from "./plural"

/** "Create project": opens the project page after saving. */
export function CreateProjectButton({ primary = true }: { primary?: boolean }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant={primary ? "default" : "outline"} onClick={() => setOpen(true)}>
        <PlusIcon aria-hidden="true" />
        Create project
      </Button>
      <NameDialog
        mode={{ kind: "create-project" }}
        open={open}
        onOpenChange={setOpen}
        onSaved={({ id }) => {
          setOpen(false)
          if (id) router.push(`/projects/${encodeURIComponent(id)}`)
          router.refresh()
        }}
      />
    </>
  )
}

/** "Create milestone" for a project: the new one appears open on the page and in navigation (AC-6). */
export function CreateMilestoneButton({
  projectId,
  primary = true,
}: {
  projectId: string
  primary?: boolean
}) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant={primary ? "default" : "outline"} onClick={() => setOpen(true)}>
        <PlusIcon aria-hidden="true" />
        Create milestone
      </Button>
      <NameDialog
        mode={{ kind: "create-milestone", projectId }}
        open={open}
        onOpenChange={setOpen}
        onSaved={() => {
          setOpen(false)
          router.refresh()
        }}
      />
    </>
  )
}

export function EditProjectButton({ projectId, name }: { projectId: string; name: string }) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Edit
      </Button>
      <NameDialog
        mode={{ kind: "rename-project", projectId, name }}
        open={open}
        onOpenChange={setOpen}
        onSaved={() => {
          setOpen(false)
          router.refresh()
        }}
      />
    </>
  )
}

type ProjectCounts = { milestones: number; completed: number; cases: number; runs: number }

/** AC-14: names every number; the button works only once the ID is typed exactly. EC-4. */
export function DeleteProjectButton({
  projectId,
  name,
  counts: initial,
}: {
  projectId: string
  name: string
  counts: ProjectCounts
}) {
  const router = useRouter()
  const inputId = useId()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState("")
  const [counts, setCounts] = useState(initial)
  const [notice, setNotice] = useState<string | null>(null)
  const [failure, setFailure] = useState<{ message: string; retry: boolean } | null>(null)
  const [pending, setPending] = useState(false)
  const matches = typed === projectId

  function changeOpen(next: boolean) {
    if (next) {
      setTyped("")
      setCounts(initial)
      setNotice(null)
      setFailure(null)
    }
    setOpen(next)
  }

  async function confirm() {
    if (!matches || pending) return
    setPending(true)
    setFailure(null)
    const result = await sendJson("DELETE", `/api/projects/${encodeURIComponent(projectId)}`, {
      confirmId: typed,
      expected: { milestones: counts.milestones, cases: counts.cases, runs: counts.runs },
    })
    setPending(false)
    if (result.kind === "ok") {
      setOpen(false)
      router.push("/")
      router.refresh()
      return
    }
    if (result.kind === "failed") return setFailure({ message: result.message, retry: true })
    if (result.body.code === "confirm" && result.body.counts) {
      const next = result.body.counts
      setCounts((c) => ({
        milestones: next.milestones ?? c.milestones,
        completed: next.completed ?? c.completed,
        cases: next.cases ?? c.cases,
        runs: next.runs ?? c.runs,
      }))
      setNotice(result.body.error)
      router.refresh()
      return
    }
    setFailure({ message: result.body.error, retry: false })
  }

  return (
    <>
      <Button variant="outline" className="text-destructive" onClick={() => changeOpen(true)}>
        Delete project
      </Button>
      <Dialog open={open} onOpenChange={changeOpen}>
        <DialogContent>
          <form
            noValidate
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault()
              void confirm()
            }}
          >
            <DialogHeader>
              <DialogTitle>Delete “{name}”?</DialogTitle>
              <DialogDescription>
                This permanently deletes the project with {count(counts.milestones, "milestone")}
                {counts.completed > 0 ? ` (${counts.completed} completed)` : ""},{" "}
                {count(counts.cases, "case")} and {count(counts.runs, "automated run")}. This
                cannot be undone.
              </DialogDescription>
            </DialogHeader>
            {notice && <p className="text-sm font-medium">{notice}</p>}
            <Field>
              <FieldLabel htmlFor={inputId}>
                Type <code className="font-mono">{projectId}</code> to confirm
              </FieldLabel>
              <Input
                id={inputId}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
                value={typed}
                onChange={(e) => setTyped(e.target.value)}
              />
            </Field>
            <FormError
              message={failure?.message ?? null}
              onRetry={failure?.retry ? () => void confirm() : undefined}
              pending={pending}
            />
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => changeOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="destructive" disabled={!matches || pending}>
                {pending ? "Deleting…" : "Delete project"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
