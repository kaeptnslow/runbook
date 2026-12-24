"use client"

import { useState } from "react"
import { ChevronRightIcon, ExternalLinkIcon } from "lucide-react"
import { LinkedText } from "@/components/linked-text"
import { failuresShownText, isHttpUrl, type RunTestView, type RunView } from "@/lib/runs.rules"
import { cn } from "@/lib/utils"

const TRUNCATED = "Message shortened to 5,000 characters."

function Message({ text, truncated }: { text: string; truncated: boolean }) {
  return (
    <>
      <LinkedText
        text={text}
        className="max-h-60 overflow-auto rounded-md bg-muted px-3 py-2 font-mono text-xs"
      />
      {truncated && <p className="text-xs text-muted-foreground">{TRUNCATED}</p>}
    </>
  )
}

/** Passed or skipped tests the project listed one by one, folded by default (AC-4). */
function TestList({ label, tests }: { label: string; tests: RunTestView[] }) {
  const [open, setOpen] = useState(false)
  if (tests.length === 0) return null
  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        className="focus-ring flex min-h-9 items-center gap-1 self-start rounded-sm text-sm font-medium"
      >
        <ChevronRightIcon aria-hidden="true" className={cn("size-4 transition-transform", open && "rotate-90")} />
        {label} ({tests.length})
      </button>
      {open && (
        <ul className="flex flex-col gap-1 pl-5 text-sm" aria-label={label}>
          {tests.map((t, i) => (
            <li key={i} className="[overflow-wrap:anywhere]">
              {t.name}
              {t.message && <span className="text-muted-foreground"> · {t.message}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

/**
 * Details of one run: why it did not finish, the failed tests with their message, the listed
 * passed and skipped tests and the link to the log (AC-3, AC-4, AC-6, AC-9). Everything is plain
 * text; only http(s) addresses are links (EC-5).
 */
export function RunDetails({ run }: { run: RunView }) {
  const shown = failuresShownText(run)
  return (
    <div className="flex flex-col gap-3">
      {run.aborted && (
        <section className="flex flex-col gap-1" aria-label="Why the run did not finish">
          <h4 className="text-sm font-medium">Did not finish</h4>
          <Message text={run.abortMessage} truncated={run.abortMessageTruncated} />
        </section>
      )}
      {run.failures.length > 0 && (
        <section className="flex flex-col gap-2" aria-label="Failed tests">
          <h4 className="text-sm font-medium">
            Failed tests{shown ? <span className="font-normal text-muted-foreground"> · {shown}</span> : null}
          </h4>
          <ol className="flex flex-col gap-3">
            {run.failures.map((t, i) => (
              <li key={i} className="flex flex-col gap-1">
                <p className="text-sm font-medium text-failed [overflow-wrap:anywhere]">{t.name}</p>
                <Message text={t.message} truncated={t.truncated} />
              </li>
            ))}
          </ol>
        </section>
      )}
      {run.failures.length === 0 && !run.aborted && (
        <p className="text-sm text-muted-foreground">No failed tests.</p>
      )}
      <TestList label="Passed tests" tests={run.passedTests} />
      <TestList label="Skipped tests" tests={run.skippedTests} />
      {run.logUrl && (
        <p className="flex flex-wrap items-center gap-1 text-sm">
          <span className="font-medium">Log:</span>
          {isHttpUrl(run.logUrl) ? (
            <a
              href={run.logUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="focus-ring inline-flex items-center gap-1 rounded-sm text-primary underline underline-offset-2 [overflow-wrap:anywhere] hover:text-primary-hover"
            >
              {run.logUrl}
              <ExternalLinkIcon aria-hidden="true" className="size-3.5 shrink-0" />
            </a>
          ) : (
            <span className="[overflow-wrap:anywhere]">{run.logUrl}</span>
          )}
        </p>
      )}
    </div>
  )
}
