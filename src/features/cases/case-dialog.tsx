"use client"

import { useEffect, useId, useRef, useState } from "react"
import { ArrowDownIcon, ArrowUpIcon, PlusIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@/components/ui/field"
import { Input } from "@/components/ui/input"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Textarea } from "@/components/ui/textarea"
import {
  CASE_LIMITS,
  TEST_ACCOUNT_HINT,
  caseKeyProblem,
  caseProblems,
  normalizeCaseInput,
  normalizeLine,
  type CaseInput,
  type CaseKind,
  type CaseView,
} from "@/lib/cases.rules"
import type { FieldErrors } from "@/lib/projects.schema"
import { sendJson } from "@/features/projects/api-client"
import { FormError } from "@/features/projects/form-error"

type StepDraft = { uid: number; action: string; expected: string }

type Draft = {
  kind: CaseKind
  title: string
  group: string
  preparation: string
  steps: StepDraft[]
  criterion: string
  testAccount: string
  key: string
}

export type CaseDialogMode =
  { kind: "create"; milestoneId: number } | { kind: "edit"; item: CaseView }

let nextUid = 1
const uid = () => nextUid++

function emptyStep(): StepDraft {
  return { uid: uid(), action: "", expected: "" }
}

function draftOf(item: CaseView | null): Draft {
  if (!item) {
    return {
      kind: "test",
      title: "",
      group: "",
      preparation: "",
      steps: [emptyStep()],
      criterion: "",
      testAccount: "",
      key: "",
    }
  }
  return {
    kind: item.kind,
    title: item.title,
    group: item.group,
    preparation: item.preparation,
    steps: item.steps.length > 0 ? item.steps.map((s) => ({ ...s, uid: uid() })) : [emptyStep()],
    criterion: item.criterion,
    testAccount: item.testAccount,
    key: item.key,
  }
}

const inputOf = (d: Draft): CaseInput => ({
  kind: d.kind,
  title: d.title,
  group: d.group,
  preparation: d.preparation,
  steps: d.steps.map(({ action, expected }) => ({ action, expected })),
  criterion: d.criterion,
  testAccount: d.testAccount,
})

/** Comparable form of a draft, so an unchanged form is not "dirty" (EC-8). */
const fingerprint = (d: Draft) =>
  JSON.stringify({ ...normalizeCaseInput(inputOf(d)), key: normalizeLine(d.key) })

/**
 * Errors from the normalized steps (empty ones dropped) point to the step the operator sees.
 * "steps.1.action" becomes "steps.<uid>.action".
 */
function mapStepErrors(errors: FieldErrors, steps: StepDraft[]): FieldErrors {
  const visible = steps.filter((s) => s.action.trim() !== "" || s.expected.trim() !== "")
  const mapped: FieldErrors = {}
  for (const [key, message] of Object.entries(errors)) {
    const match = /^steps\.(\d+)\.(action|expected)$/.exec(key)
    if (match) {
      const step = visible[Number(match[1])]
      if (step) mapped[`steps.${step.uid}.${match[2]}`] = message
      else mapped.steps = message
    } else {
      mapped[key] = message
    }
  }
  return mapped
}

/** Random request ID; works without a secure context, unlike crypto.randomUUID (EC-3). */
function requestId(): string {
  const bytes = new Uint8Array(16)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
}

/**
 * Add and edit a case (AC-1 to AC-6, AC-13). Closing with unsaved input asks first (EC-8). A save
 * from an outdated window is refused and can load the latest version, input stays (EC-1).
 */
export function CaseDialog({
  mode,
  open,
  onOpenChange,
  onSaved,
  groups,
}: {
  mode: CaseDialogMode
  open: boolean
  onOpenChange: (open: boolean) => void
  onSaved: () => void
  groups: string[]
}) {
  const dirty = useRef(false)
  const [confirmDiscard, setConfirmDiscard] = useState(false)

  function requestClose() {
    if (dirty.current) setConfirmDiscard(true)
    else onOpenChange(false)
  }

  return (
    <>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (next) onOpenChange(true)
          else requestClose()
        }}
      >
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
          {open && (
            <CaseForm
              mode={mode}
              groups={groups}
              onDirtyChange={(value) => {
                dirty.current = value
              }}
              onSaved={() => {
                dirty.current = false
                onSaved()
              }}
              onCancel={requestClose}
            />
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={confirmDiscard} onOpenChange={setConfirmDiscard}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Discard changes?</DialogTitle>
            <DialogDescription>Your input in this case has not been saved.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setConfirmDiscard(false)}>
              Keep editing
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={() => {
                setConfirmDiscard(false)
                dirty.current = false
                onOpenChange(false)
              }}
            >
              Discard
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  )
}

function CaseForm({
  mode,
  groups,
  onDirtyChange,
  onSaved,
  onCancel,
}: {
  mode: CaseDialogMode
  groups: string[]
  onDirtyChange: (dirty: boolean) => void
  onSaved: () => void
  onCancel: () => void
}) {
  const id = useId()
  const editing = mode.kind === "edit"
  const [initial, setInitial] = useState(() => draftOf(editing ? mode.item : null))
  const [draft, setDraft] = useState(initial)
  const [revision, setRevision] = useState(editing ? mode.item.revision : 0)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [retryable, setRetryable] = useState(false)
  const [latest, setLatest] = useState<CaseView | null>(null)
  const [pending, setPending] = useState(false)
  const [keepResult, setKeepResult] = useState(false)
  const focusTarget = useRef<string | null>(null)
  const setFocusTarget = (target: string) => {
    focusTarget.current = target
  }
  const [token] = useState(requestId)
  const formRef = useRef<HTMLFormElement>(null)

  const isDirty = fingerprint(draft) !== fingerprint(initial)
  useEffect(() => onDirtyChange(isDirty), [isDirty, onDirtyChange])

  // Leaving the page with unsaved input asks too (EC-8).
  useEffect(() => {
    if (!isDirty) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [isDirty])

  // Keeps the keyboard focus on the control that moved or appeared (AC-3).
  useEffect(() => {
    const wanted = focusTarget.current
    if (!wanted) return
    focusTarget.current = null
    const [kind, stepUid] = wanted.split(":")
    const fallback = kind === "up" ? "down" : kind === "down" ? "up" : "action"
    const candidates = [wanted, `${fallback}:${stepUid}`, `action:${stepUid}`]
    for (const target of candidates) {
      const element = formRef.current?.querySelector<HTMLElement>(`[data-focus="${target}"]`)
      if (element && !(element as HTMLButtonElement).disabled) {
        element.focus()
        break
      }
    }
  })

  function set<K extends keyof Draft>(key: K, value: Draft[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
    setErrors((e) => ({ ...e, [key]: undefined }))
  }

  function setStep(stepUid: number, part: "action" | "expected", value: string) {
    setDraft((d) => ({
      ...d,
      steps: d.steps.map((s) => (s.uid === stepUid ? { ...s, [part]: value } : s)),
    }))
    setErrors((e) => ({ ...e, [`steps.${stepUid}.${part}`]: undefined, steps: undefined }))
  }

  function addStep() {
    const step = emptyStep()
    setDraft((d) => ({ ...d, steps: [...d.steps, step] }))
    setFocusTarget(`action:${step.uid}`)
  }

  function moveStep(index: number, delta: -1 | 1) {
    const target = index + delta
    const current = draft.steps[index]
    if (!current || target < 0 || target >= draft.steps.length) return
    const steps = [...draft.steps]
    ;[steps[index], steps[target]] = [steps[target], steps[index]]
    setDraft((d) => ({ ...d, steps }))
    setFocusTarget(`${delta < 0 ? "up" : "down"}:${current.uid}`)
  }

  function removeStep(index: number) {
    const steps = draft.steps.filter((_, i) => i !== index)
    setDraft((d) => ({ ...d, steps }))
    const neighbour = steps[index] ?? steps[index - 1]
    setFocusTarget(neighbour ? `action:${neighbour.uid}` : "add:step")
  }

  function loadLatest() {
    if (!latest) return
    const fresh = draftOf(latest)
    setInitial(fresh)
    setDraft(fresh)
    setRevision(latest.revision)
    setLatest(null)
    setFormError(null)
    setErrors({})
  }

  async function submit() {
    if (pending) return
    const input = normalizeCaseInput(inputOf(draft))
    const local: FieldErrors = mapStepErrors(caseProblems(input), draft.steps)
    if (!editing) {
      const keyReason = caseKeyProblem(normalizeLine(draft.key))
      if (keyReason) local.key = keyReason
    }
    setErrors(local)
    setFormError(null)
    setRetryable(false)
    setLatest(null)
    if (Object.values(local).some(Boolean)) {
      const first = Object.keys(local)[0]
      formRef.current?.querySelector<HTMLElement>(`[data-field="${first}"]`)?.focus()
      return
    }

    setPending(true)
    const result =
      mode.kind === "create"
        ? await sendJson<CaseView>("POST", `/api/milestones/${mode.milestoneId}/cases`, {
            ...input,
            key: normalizeLine(draft.key),
            requestId: token,
          })
        : await sendJson<CaseView>("PATCH", `/api/cases/${mode.item.id}`, {
            ...input,
            expectedRevision: revision,
            ...(mode.item.status !== "open" ? { keepResult } : {}),
          })
    setPending(false)

    if (result.kind === "ok") return onSaved()
    if (result.kind === "failed") {
      setFormError(result.message)
      setRetryable(true)
      return
    }
    const body = result.body
    if (body.code === "stale" && body.current) {
      setLatest(body.current as CaseView)
      setFormError(body.error)
      return
    }
    const fields = mapStepErrors(body.fieldErrors ?? {}, draft.steps)
    setErrors(fields)
    if (Object.keys(fields).length === 0) setFormError(body.error)
  }

  const fieldId = (name: string) => `${id}-${name}`
  const err = (name: string) => errors[name]
  const describedBy = (name: string, hint = false) =>
    [hint ? `${fieldId(name)}-hint` : "", err(name) ? `${fieldId(name)}-error` : ""]
      .filter(Boolean)
      .join(" ") || undefined

  function textField(
    name: "title" | "group" | "criterion" | "testAccount" | "key",
    label: string,
    options: {
      hint?: string
      placeholder?: string
      list?: string
      autoFocus?: boolean
      max: number
    },
  ) {
    return (
      <Field data-invalid={!!err(name) || undefined}>
        <FieldLabel htmlFor={fieldId(name)}>{label}</FieldLabel>
        <Input
          id={fieldId(name)}
          data-field={name}
          autoFocus={options.autoFocus}
          autoComplete="off"
          value={draft[name]}
          list={options.list}
          placeholder={options.placeholder}
          maxLength={options.max * 2}
          className={name === "key" ? "font-mono" : undefined}
          aria-invalid={!!err(name) || undefined}
          aria-describedby={describedBy(name, !!options.hint)}
          onChange={(e) => set(name, e.target.value)}
        />
        {options.hint && (
          <FieldDescription id={`${fieldId(name)}-hint`}>{options.hint}</FieldDescription>
        )}
        <FieldError id={`${fieldId(name)}-error`}>{err(name)}</FieldError>
      </Field>
    )
  }

  return (
    <form
      ref={formRef}
      noValidate
      onSubmit={(event) => {
        event.preventDefault()
        void submit()
      }}
      className="grid gap-4"
    >
      <DialogHeader>
        <DialogTitle>{editing ? "Edit case" : "Add case"}</DialogTitle>
        <DialogDescription>Only the title is required.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        {textField("title", "Title", { autoFocus: true, max: CASE_LIMITS.title })}
        <FieldSet>
          <FieldLegend variant="label">Type</FieldLegend>
          <RadioGroup
            value={draft.kind}
            onValueChange={(value) => set("kind", value as CaseKind)}
            className="flex gap-6"
          >
            {(["test", "task"] as const).map((kind) => (
              <label key={kind} className="flex min-h-11 items-center gap-2 sm:min-h-0">
                <RadioGroupItem value={kind} />
                {kind === "test" ? "Test" : "Task"}
              </label>
            ))}
          </RadioGroup>
        </FieldSet>
        {textField("group", "Group", {
          placeholder: "General",
          list: `${fieldId("groups")}`,
          hint: "Cases with the same group are listed together.",
          max: CASE_LIMITS.group,
        })}
        <datalist id={fieldId("groups")}>
          {groups.map((g) => (
            <option key={g} value={g} />
          ))}
        </datalist>
        <Field data-invalid={!!err("preparation") || undefined}>
          <FieldLabel htmlFor={fieldId("preparation")}>Preparation</FieldLabel>
          <Textarea
            id={fieldId("preparation")}
            data-field="preparation"
            value={draft.preparation}
            rows={3}
            aria-invalid={!!err("preparation") || undefined}
            aria-describedby={describedBy("preparation")}
            onChange={(e) => set("preparation", e.target.value)}
          />
          <FieldError id={`${fieldId("preparation")}-error`}>{err("preparation")}</FieldError>
        </Field>
        <FieldSet>
          <FieldLegend variant="label">Steps</FieldLegend>
          <ol className="flex flex-col gap-3">
            {draft.steps.map((step, index) => {
              const n = index + 1
              const actionName = `steps.${step.uid}.action`
              const expectedName = `steps.${step.uid}.expected`
              return (
                <li
                  key={step.uid}
                  className="flex flex-col gap-2 rounded-md border border-border p-3"
                  aria-label={`Step ${n}`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-medium">Step {n}</span>
                    <div className="flex gap-1">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        data-focus={`up:${step.uid}`}
                        aria-label={`Move step ${n} up`}
                        disabled={index === 0}
                        onClick={() => moveStep(index, -1)}
                      >
                        <ArrowUpIcon aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        data-focus={`down:${step.uid}`}
                        aria-label={`Move step ${n} down`}
                        disabled={index === draft.steps.length - 1}
                        onClick={() => moveStep(index, 1)}
                      >
                        <ArrowDownIcon aria-hidden="true" />
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Remove step ${n}`}
                        onClick={() => removeStep(index)}
                      >
                        <Trash2Icon aria-hidden="true" />
                      </Button>
                    </div>
                  </div>
                  <Field data-invalid={!!err(actionName) || undefined}>
                    <FieldLabel htmlFor={fieldId(actionName)}>Step {n}: action</FieldLabel>
                    <Textarea
                      id={fieldId(actionName)}
                      data-field={actionName}
                      data-focus={`action:${step.uid}`}
                      rows={2}
                      value={step.action}
                      aria-invalid={!!err(actionName) || undefined}
                      aria-describedby={describedBy(actionName)}
                      onChange={(e) => setStep(step.uid, "action", e.target.value)}
                    />
                    <FieldError id={`${fieldId(actionName)}-error`}>{err(actionName)}</FieldError>
                  </Field>
                  <Field data-invalid={!!err(expectedName) || undefined}>
                    <FieldLabel htmlFor={fieldId(expectedName)}>
                      Step {n}: expected result
                    </FieldLabel>
                    <Textarea
                      id={fieldId(expectedName)}
                      data-field={expectedName}
                      rows={2}
                      value={step.expected}
                      aria-invalid={!!err(expectedName) || undefined}
                      aria-describedby={describedBy(expectedName)}
                      onChange={(e) => setStep(step.uid, "expected", e.target.value)}
                    />
                    <FieldError id={`${fieldId(expectedName)}-error`}>
                      {err(expectedName)}
                    </FieldError>
                  </Field>
                </li>
              )
            })}
          </ol>
          {err("steps") && (
            <p role="alert" data-field="steps" tabIndex={-1} className="text-sm text-destructive">
              {err("steps")}
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            className="w-fit"
            data-focus="add:step"
            onClick={addStep}
            disabled={draft.steps.length >= CASE_LIMITS.steps}
          >
            <PlusIcon aria-hidden="true" />
            Add step
          </Button>
        </FieldSet>
        {textField("criterion", "Criterion", {
          hint: "Optional, e.g. the acceptance criterion this case checks.",
          max: CASE_LIMITS.criterion,
        })}
        {textField("testAccount", "Test account", {
          hint: TEST_ACCOUNT_HINT,
          max: CASE_LIMITS.testAccount,
        })}
        {editing ? (
          <Field>
            <FieldLabel htmlFor={fieldId("key")}>ID</FieldLabel>
            <Input id={fieldId("key")} value={draft.key} readOnly disabled className="font-mono" />
            <FieldDescription>The ID cannot be changed.</FieldDescription>
          </Field>
        ) : (
          textField("key", "ID", {
            hint: "Leave empty for an automatic ID such as case-12. It cannot be changed later.",
            max: CASE_LIMITS.key,
          })
        )}
        {editing && mode.item.status !== "open" && (
          <Field orientation="horizontal">
            <Checkbox
              id={fieldId("keepResult")}
              checked={keepResult}
              onCheckedChange={(on) => setKeepResult(on)}
              aria-describedby={`${fieldId("keepResult")}-hint`}
            />
            <div className="flex flex-col gap-1">
              <FieldLabel htmlFor={fieldId("keepResult")}>Keep result</FieldLabel>
              <FieldDescription id={`${fieldId("keepResult")}-hint`}>
                Otherwise the case goes back to Open when preparation, steps or expected results
                change.
              </FieldDescription>
            </div>
          </Field>
        )}
      </FieldGroup>
      <FormError
        message={formError}
        onRetry={retryable ? () => void submit() : undefined}
        pending={pending}
      />
      {latest && (
        <Button type="button" variant="outline" className="w-fit" onClick={loadLatest}>
          Load latest version
        </Button>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancel
        </Button>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : editing ? "Save" : "Add case"}
        </Button>
      </DialogFooter>
    </form>
  )
}
