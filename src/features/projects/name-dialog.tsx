"use client"

import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { NAME_MAX, nameProblem, normalizeName } from "@/lib/names.rules"
import { PROJECT_ID_MAX, projectIdProblem, suggestProjectId } from "@/lib/slug.rules"
import type { FieldErrors } from "@/lib/projects.schema"
import { sendJson } from "./api-client"
import { FormError } from "./form-error"

type Mode =
  | { kind: "create-project" }
  | { kind: "rename-project"; projectId: string; name: string }
  | { kind: "create-milestone"; projectId: string }
  | { kind: "rename-milestone"; milestoneId: number; name: string }

const TEXT: Record<Mode["kind"], { title: string; submit: string; label: string }> = {
  "create-project": { title: "Create project", submit: "Create", label: "Name" },
  "rename-project": { title: "Edit project", submit: "Save", label: "Name" },
  "create-milestone": { title: "Create milestone", submit: "Create", label: "Name" },
  "rename-milestone": { title: "Rename milestone", submit: "Save", label: "Name" },
}

/**
 * One dialog for creating and renaming projects and milestones. Checks the input like the server
 * does and shows the reason at the field (AC-2, AC-3, AC-7). The input stays on failure (EC-6).
 */
export function NameDialog({
  mode,
  open,
  onOpenChange,
  onSaved,
}: {
  mode: Mode
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: (result: { id?: string }) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Remounted per opening, so every dialog starts with fresh values. */}
        {open && <NameForm mode={mode} onSaved={onSaved} onCancel={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  )
}

function NameForm({
  mode,
  onSaved,
  onCancel,
}: {
  mode: Mode
  onSaved: (result: { id?: string }) => void
  onCancel: () => void
}) {
  const nameId = useId()
  const idId = useId()
  const initialName = "name" in mode ? mode.name : ""
  const [name, setName] = useState(initialName)
  const [id, setId] = useState("")
  const [idEdited, setIdEdited] = useState(false)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [retryable, setRetryable] = useState(false)
  const [pending, setPending] = useState(false)
  const text = TEXT[mode.kind]
  const withId = mode.kind === "create-project"

  function changeName(value: string) {
    setName(value)
    setErrors((e) => ({ ...e, name: undefined }))
    if (withId && !idEdited) setId(suggestProjectId(value))
  }

  async function submit() {
    if (pending) return
    const normalized = normalizeName(name)
    const local: FieldErrors = {}
    const nameReason = nameProblem(normalized)
    if (nameReason) local.name = nameReason
    if (withId) {
      const idReason = projectIdProblem(id)
      if (idReason) local.id = idReason
    }
    setErrors(local)
    setFormError(null)
    setRetryable(false)
    if (local.name || local.id) return

    setPending(true)
    const result =
      mode.kind === "create-project"
        ? await sendJson<{ id: string }>("POST", "/api/projects", { name: normalized, id })
        : mode.kind === "rename-project"
          ? await sendJson("PATCH", `/api/projects/${encodeURIComponent(mode.projectId)}`, {
              name: normalized,
            })
          : mode.kind === "create-milestone"
            ? await sendJson(
                "POST",
                `/api/projects/${encodeURIComponent(mode.projectId)}/milestones`,
                { name: normalized },
              )
            : await sendJson("PATCH", `/api/milestones/${mode.milestoneId}`, { name: normalized })
    setPending(false)

    if (result.kind === "ok") {
      onSaved(withId ? { id } : {})
    } else if (result.kind === "rejected") {
      const fields = result.body.fieldErrors ?? {}
      setErrors(fields)
      if (!fields.name && !fields.id) setFormError(result.body.error)
    } else {
      setFormError(result.message)
      setRetryable(true)
    }
  }

  return (
    <form
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      className="grid gap-4"
    >
      <DialogHeader>
        <DialogTitle>{text.title}</DialogTitle>
        {withId && (
          <DialogDescription>
            Your project uses the ID to send cases and runs to Runbook. It cannot be changed later.
          </DialogDescription>
        )}
      </DialogHeader>
      <FieldGroup>
        <Field data-invalid={!!errors.name || undefined}>
          <FieldLabel htmlFor={nameId}>{text.label}</FieldLabel>
          <Input
            id={nameId}
            name="name"
            autoFocus
            autoComplete="off"
            value={name}
            maxLength={NAME_MAX * 2}
            aria-invalid={!!errors.name || undefined}
            aria-describedby={errors.name ? `${nameId}-error` : undefined}
            onChange={(e) => changeName(e.target.value)}
          />
          <FieldError id={`${nameId}-error`}>{errors.name}</FieldError>
        </Field>
        {withId && (
          <Field data-invalid={!!errors.id || undefined}>
            <FieldLabel htmlFor={idId}>ID</FieldLabel>
            <Input
              id={idId}
              name="id"
              autoComplete="off"
              spellCheck={false}
              className="font-mono"
              value={id}
              maxLength={PROJECT_ID_MAX * 2}
              aria-invalid={!!errors.id || undefined}
              aria-describedby={`${idId}-hint${errors.id ? ` ${idId}-error` : ""}`}
              onChange={(e) => {
                setIdEdited(true)
                setId(e.target.value)
                setErrors((x) => ({ ...x, id: undefined }))
              }}
            />
            <FieldDescription id={`${idId}-hint`}>
              2 to 40 lowercase letters, digits and single hyphens.
            </FieldDescription>
            <FieldError id={`${idId}-error`}>{errors.id}</FieldError>
          </Field>
        )}
        {mode.kind === "rename-project" && (
          <Field>
            <FieldLabel htmlFor={idId}>ID</FieldLabel>
            <Input id={idId} value={mode.projectId} readOnly disabled className="font-mono" />
            <FieldDescription>The ID cannot be changed.</FieldDescription>
          </Field>
        )}
      </FieldGroup>
      <FormError
        message={formError}
        onRetry={retryable ? () => void submit() : undefined}
        pending={pending}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : text.submit}
        </Button>
      </DialogFooter>
    </form>
  )
}
