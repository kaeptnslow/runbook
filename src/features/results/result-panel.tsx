"use client"

import { useEffect, useId, useRef, useState } from "react"
import { CircleAlertIcon, ImageIcon, LoaderCircleIcon } from "lucide-react"
import { LinkedText } from "@/components/linked-text"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  FAILED_COMMENT_HINT,
  RESULT_LIMITS,
  commentCharCount,
  commentProblem,
  normalizeComment,
  precheckImage,
  type ResultView,
  type ScreenshotView,
} from "@/lib/results.rules"
import { cn } from "@/lib/utils"
import { saveComment, uploadScreenshot } from "./api"
import { ScreenshotStrip } from "./screenshots"

type SaveState = "idle" | "saving" | "saved" | "failed"
/** The stored comment after a save, or null when it was not saved. */
type SaveOutcome = { text: string; revision: number } | null
type Upload = {
  id: number
  file: File
  state: "uploading" | "failed"
  error?: string
  retry?: boolean
}

const AUTOSAVE_MS = 800

/**
 * Comment and images of the current rating (AC-5 to AC-10). The comment saves itself shortly after
 * typing stops; pasted images go to this rating, even if the status changes meanwhile (EC-8).
 * Read-only in a completed milestone (AC-19).
 */
export function ResultPanel({
  caseTitle,
  result,
  editable,
  focusSignal,
  onChanged,
  registerFlush,
}: {
  caseTitle: string
  result: ResultView
  editable: boolean
  /** Changes when the comment field should receive the cursor (AC-4). */
  focusSignal: number
  onChanged: () => void
  /**
   * Hands out a function that saves typed text now and tells whether nothing is left unsaved. The
   * list calls it before a new rating, because only the current rating takes a comment (EC-2).
   */
  registerFlush?: (flush: () => Promise<boolean>) => () => void
}) {
  const id = useId()
  const textareaRef = useRef<HTMLTextAreaElement>(null)
  const [text, setText] = useState(result.comment)
  const [base, setBase] = useState({ text: result.comment, revision: result.commentRevision })
  const [saveState, setSaveState] = useState<SaveState>("idle")
  const [saveError, setSaveError] = useState<string | null>(null)
  const [failedText, setFailedText] = useState<string | null>(null)
  const [conflict, setConflict] = useState<ResultView | null>(null)
  const [uploaded, setUploaded] = useState<ScreenshotView[]>([])
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(new Set())
  const [uploads, setUploads] = useState<Upload[]>([])
  const nextUpload = useRef(1)

  // A newer comment from the server (another window, after a refresh) replaces the text only
  // while there are no own unsaved changes; otherwise saving reports the conflict (EC-4).
  const [seenRevision, setSeenRevision] = useState(result.commentRevision)
  if (result.commentRevision !== seenRevision) {
    setSeenRevision(result.commentRevision)
    if (normalizeComment(text) === base.text && result.commentRevision > base.revision) {
      setText(result.comment)
      setBase({ text: result.comment, revision: result.commentRevision })
    }
  }

  const normalized = normalizeComment(text)
  const dirty = normalized !== base.text
  const saving = saveState === "saving"
  const tooLong = commentProblem(normalized)

  // Latest values for the save on leaving the row (unmount) and for the timer.
  const latest = useRef({ normalized, base, dirty, editable, conflict, resultId: result.id })
  useEffect(() => {
    latest.current = { normalized, base, dirty, editable, conflict, resultId: result.id }
  })

  const running = useRef<Promise<SaveOutcome> | null>(null)
  function save(value: string, revision: number): Promise<SaveOutcome> {
    const run = send(value, revision).finally(() => {
      if (running.current === run) running.current = null
    })
    running.current = run
    return run
  }

  async function send(value: string, revision: number): Promise<SaveOutcome> {
    setSaveState("saving")
    setSaveError(null)
    const answer = await saveComment(result.id, value, revision)
    if (answer.kind === "ok") {
      const stored = { text: answer.data.comment, revision: answer.data.commentRevision }
      setBase(stored)
      // At once, so closing the row in the same step does not save the same text again.
      latest.current = {
        ...latest.current,
        base: stored,
        dirty: latest.current.normalized !== stored.text,
      }
      setSaveState("saved")
      setFailedText(null)
      onChanged()
      return stored
    }
    if (answer.kind === "rejected" && answer.body.code === "stale" && answer.body.current) {
      setConflict(answer.body.current as ResultView)
      setSaveState("idle")
      return null
    }
    setSaveState("failed")
    setFailedText(value)
    setSaveError(answer.kind === "failed" ? null : answer.body.error)
    return null
  }

  const saveRef = useRef(save)
  useEffect(() => {
    saveRef.current = save
  })

  async function flush(): Promise<boolean> {
    const before = running.current ? await running.current : latest.current.base
    const now = latest.current
    if (!before || now.conflict) return false
    if (now.normalized === before.text) return true
    if (commentProblem(now.normalized)) return false
    return (await saveRef.current(now.normalized, before.revision)) !== null
  }
  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  })
  useEffect(() => {
    if (editable) return registerFlush?.(() => flushRef.current())
  }, [editable, registerFlush])

  // Saves shortly after the last keystroke (AC-5); a failed text is only retried on request.
  useEffect(() => {
    if (!editable || conflict || !dirty || saving || tooLong) return
    if (failedText === normalized) return
    const timer = setTimeout(() => void saveRef.current(normalized, base.revision), AUTOSAVE_MS)
    return () => clearTimeout(timer)
  }, [normalized, base, conflict, saving, editable, failedText, tooLong, dirty])

  // Typed text is not lost when the row closes or the case is rated again.
  useEffect(
    () => () => {
      const now = latest.current
      if (now.editable && now.dirty && !now.conflict && !commentProblem(now.normalized)) {
        void saveComment(now.resultId, now.normalized, now.base.revision)
      }
    },
    [],
  )

  // Leaving the page with unsaved input asks first (EC-2).
  const unsaved = dirty || uploads.length > 0 || conflict !== null
  useEffect(() => {
    if (!unsaved || !editable) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener("beforeunload", warn)
    return () => window.removeEventListener("beforeunload", warn)
  }, [unsaved, editable])

  // The cursor goes to the comment after "Failed" (AC-4).
  useEffect(() => {
    if (focusSignal > 0) textareaRef.current?.focus()
  }, [focusSignal])

  const screenshots = [
    ...result.screenshots,
    ...uploaded.filter((u) => !result.screenshots.some((s) => s.token === u.token)),
  ].filter((s) => !deleted.has(s.token))

  async function upload(entry: Upload) {
    const answer = await uploadScreenshot(result.id, entry.file)
    if (answer.kind === "ok") {
      setUploads((list) => list.filter((u) => u.id !== entry.id))
      setUploaded(answer.data.screenshots)
      onChanged()
      return
    }
    setUploads((list) =>
      list.map((u) =>
        u.id === entry.id
          ? {
              ...u,
              state: "failed",
              error: answer.kind === "failed" ? answer.message : answer.body.error,
              retry: answer.kind === "failed" || answer.status === 507,
            }
          : u,
      ),
    )
  }

  function onPaste(event: React.ClipboardEvent) {
    if (!editable) return
    const files = Array.from(event.clipboardData.files)
    if (files.length === 0) return // Text goes into the comment as usual (AC-7).
    event.preventDefault()
    let count = screenshots.length + uploads.filter((u) => u.state === "uploading").length
    const added: Upload[] = []
    for (const file of files) {
      const problem = precheckImage(file, count)
      const entry: Upload = {
        id: nextUpload.current++,
        file,
        state: problem ? "failed" : "uploading",
        error: problem ?? undefined,
        retry: false,
      }
      if (!problem) count++
      added.push(entry)
    }
    setUploads((list) => [...list, ...added])
    for (const entry of added) if (entry.state === "uploading") void upload(entry)
  }

  function retryUpload(entry: Upload) {
    const again: Upload = { ...entry, state: "uploading", error: undefined }
    setUploads((list) => list.map((u) => (u.id === entry.id ? again : u)))
    void upload(again)
  }

  const commentId = `${id}-comment`
  const showFailedHint = result.status === "failed" && normalized.trim() === ""

  if (!editable) {
    return (
      <div className="flex flex-col gap-3">
        <section className="flex flex-col gap-1">
          <h4 className="text-xs text-muted-foreground">Comment</h4>
          {result.comment ? (
            <LinkedText text={result.comment} />
          ) : (
            <p className="text-muted-foreground">
              {result.status === "failed" ? FAILED_COMMENT_HINT : "No comment"}
            </p>
          )}
        </section>
        <ScreenshotStrip screenshots={screenshots} label={`Images of “${caseTitle}”`} />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3" onPaste={onPaste}>
      <div className="flex flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <label htmlFor={commentId} className="text-sm font-medium">
            Comment
          </label>
          <SaveStatus
            state={saveState}
            dirty={dirty}
            error={tooLong ?? saveError}
            onRetry={() => void save(normalized, base.revision)}
          />
        </div>
        {showFailedHint && (
          <p id={`${commentId}-hint`} className="flex items-center gap-1.5 text-sm text-failed">
            <CircleAlertIcon aria-hidden="true" className="size-4 shrink-0" />
            {FAILED_COMMENT_HINT}
          </p>
        )}
        <Textarea
          ref={textareaRef}
          id={commentId}
          value={text}
          placeholder="What did you observe? Paste screenshots here with Ctrl+V."
          aria-describedby={showFailedHint ? `${commentId}-hint` : undefined}
          aria-invalid={tooLong ? true : undefined}
          onChange={(event) => {
            setText(event.target.value)
            if (saveState === "saved") setSaveState("idle")
          }}
          className="min-h-24"
        />
        <p
          className={cn(
            "self-end text-xs text-muted-foreground tabular-nums",
            tooLong && "text-destructive",
          )}
        >
          {commentCharCount(normalized).toLocaleString("en")} /{" "}
          {RESULT_LIMITS.comment.toLocaleString("en")}
        </p>
        {conflict && (
          <CommentConflict
            theirs={conflict.comment}
            mine={text}
            onKeepMine={() => {
              setBase({ text: conflict.comment, revision: conflict.commentRevision })
              setConflict(null)
              setFailedText(null)
            }}
            onUseTheirs={() => {
              setText(conflict.comment)
              setBase({ text: conflict.comment, revision: conflict.commentRevision })
              setConflict(null)
            }}
          />
        )}
      </div>
      <section
        tabIndex={0}
        aria-label={`Images of “${caseTitle}”. Paste an image with Ctrl+V.`}
        className="focus-ring flex flex-col gap-2 rounded-md"
      >
        <h4 className="text-xs text-muted-foreground">Images</h4>
        <ScreenshotStrip
          screenshots={screenshots}
          label={`Images of “${caseTitle}”`}
          onDeleted={(token) => {
            setDeleted((set) => new Set(set).add(token))
            onChanged()
          }}
        />
        {screenshots.length === 0 && uploads.length === 0 && (
          <p className="flex min-h-12 items-center gap-2 rounded-md border border-dashed border-input px-3 text-xs text-muted-foreground">
            <ImageIcon aria-hidden="true" className="size-4 shrink-0" />
            Paste a screenshot (PNG, JPEG or WebP, up to 10 MB) while the cursor is in this case.
          </p>
        )}
        {uploads.length > 0 && (
          <ul className="flex flex-col gap-2" aria-live="polite">
            {uploads.map((u) => (
              <li
                key={u.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-border p-2 text-sm"
              >
                {u.state === "uploading" ? (
                  <>
                    <LoaderCircleIcon aria-hidden="true" className="size-4 animate-spin" />
                    Uploading image…
                  </>
                ) : (
                  <>
                    <span role="alert" className="flex items-start gap-1.5 text-destructive">
                      <CircleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                      Not saved: {u.error}
                    </span>
                    {u.retry && (
                      <Button type="button" variant="outline" size="sm" onClick={() => retryUpload(u)}>
                        Try again
                      </Button>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setUploads((list) => list.filter((x) => x.id !== u.id))}
                    >
                      Dismiss
                    </Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

function SaveStatus({
  state,
  dirty,
  error,
  onRetry,
}: {
  state: SaveState
  dirty: boolean
  error: string | null
  onRetry: () => void
}) {
  let content: React.ReactNode = null
  if (state === "saving") content = <span className="text-muted-foreground">Saving…</span>
  else if (error || state === "failed")
    content = (
      <span className="flex flex-wrap items-center gap-2 text-destructive">
        <span>Not saved{error ? `: ${error}` : ""}</span>
        {!error?.startsWith("Use at most") && (
          <Button type="button" variant="outline" size="xs" onClick={onRetry}>
            Try again
          </Button>
        )}
      </span>
    )
  else if (state === "saved" && !dirty) content = <span className="text-passed">Saved</span>
  return (
    <span aria-live="polite" className="text-xs">
      {content}
    </span>
  )
}

function CommentConflict({
  theirs,
  mine,
  onKeepMine,
  onUseTheirs,
}: {
  theirs: string
  mine: string
  onKeepMine: () => void
  onUseTheirs: () => void
}) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-md border border-border bg-muted p-3">
      <p className="font-medium">This comment was changed in another window. Which text should stay?</p>
      <div className="grid gap-2 @xl:grid-cols-2">
        <section className="flex min-w-0 flex-col gap-1">
          <h5 className="text-xs text-muted-foreground">Other window</h5>
          <LinkedText text={theirs || "(empty)"} className="rounded-md bg-card p-2" />
        </section>
        <section className="flex min-w-0 flex-col gap-1">
          <h5 className="text-xs text-muted-foreground">Yours</h5>
          <LinkedText text={mine || "(empty)"} className="rounded-md bg-card p-2" />
        </section>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="button" onClick={onKeepMine}>
          Keep mine
        </Button>
        <Button type="button" variant="outline" onClick={onUseTheirs}>
          Use theirs
        </Button>
      </div>
    </div>
  )
}
