"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { CircleCheckIcon, DownloadIcon, HardDriveIcon, LoaderCircleIcon, RotateCcwIcon, TriangleAlertIcon } from "lucide-react"
import { EmptyState } from "@/components/list-states"
import { PageHeader } from "@/components/page-header"
import { Badge } from "@/components/ui/badge"
import { Button, buttonVariants } from "@/components/ui/button"
import { FormError } from "@/features/projects/form-error"
import { LocalTime } from "@/features/results/local-time"
import { formatBytes, LABEL_TEXT } from "@/lib/backups.rules"
import type { BackupEntry } from "@/lib/server/backups"
import { cn } from "@/lib/utils"
import { backUpNow, downloadHref } from "./api"
import { RestoreDialog } from "./restore-dialog"

type Outcome = { kind: "success"; backup: BackupEntry } | { kind: "error"; message: string } | null

/** Page "Backups": list, "Back up now", download and restore (AC-3, AC-7 to AC-10, AC-12, AC-16). */
export function BackupsView({
  backups,
  folder,
  folderConfigured,
  folderError,
  running,
  restored,
}: {
  backups: BackupEntry[]
  folder: string
  folderConfigured: boolean
  folderError: string | null
  running: "backup" | "restore" | null
  restored: boolean
}) {
  const router = useRouter()
  const [pending, setPending] = useState(false)
  const [outcome, setOutcome] = useState<Outcome>(null)
  const [restoreName, setRestoreName] = useState<string | null>(null)

  async function backUp() {
    if (pending) return
    setPending(true)
    setOutcome(null)
    const answer = await backUpNow()
    setPending(false)
    setOutcome(answer.ok ? { kind: "success", backup: answer.data.backup } : { kind: "error", message: answer.message })
    router.refresh()
  }

  const backUpButton = (primary = true) => (
    <Button type="button" variant={primary ? "default" : "outline"} onClick={() => void backUp()} disabled={pending}>
      {pending ? <LoaderCircleIcon aria-hidden="true" className="animate-spin" /> : <HardDriveIcon aria-hidden="true" />}
      {pending ? "Backing up…" : "Back up now"}
    </Button>
  )

  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Backups"
        meta={
          <p className="text-muted-foreground">
            Runbook backs up all data and images every night at 03:00 server time. Backups are stored in{" "}
            <code className="font-mono text-sm [overflow-wrap:anywhere]">{folder}</code>.
          </p>
        }
        actions={backUpButton()}
      />

      {!folderConfigured && (
        <div role="note" className="flex items-start gap-2 rounded-md border border-border bg-card p-3">
          <TriangleAlertIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-destructive" />
          <p>
            No backup folder was set at installation, so backups are stored inside the data folder. They do not
            protect against a failure of that disk. Set <code className="font-mono text-sm">RUNBOOK_BACKUP_DIR</code>{" "}
            to a folder on another disk.
          </p>
        </div>
      )}

      {restored && !outcome && (
        <p role="status" className="flex items-start gap-2 rounded-md border border-border bg-card p-3">
          <CircleCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-passed" />
          The backup was restored. The previous state is listed below as “Before restore”.
        </p>
      )}
      {pending && (
        <p role="status" className="text-muted-foreground">
          Backing up… Reading the data and images and checking the file. You can keep working meanwhile.
        </p>
      )}
      {!pending && running && !outcome && (
        <p role="status" className="text-muted-foreground">
          {running === "restore" ? "A restore is in progress." : "A backup is running."}
        </p>
      )}
      {outcome?.kind === "success" && (
        <p role="status" className="flex items-start gap-2 rounded-md border border-border bg-card p-3">
          <CircleCheckIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-passed" />
          <span>
            Backup created and checked: <LocalTime iso={outcome.backup.createdAt} />, {formatBytes(outcome.backup.size)}.
          </span>
        </p>
      )}
      {outcome?.kind === "error" && <FormError message={outcome.message} />}
      {folderError && <FormError message={`The backup folder cannot be read: ${folderError}`} />}

      {backups.length === 0 ? (
        !folderError && <EmptyState message="No backups yet" action={backUpButton(false)} />
      ) : (
        <ul aria-label="Backups" className="divide-y divide-border rounded-md border border-border bg-card">
          {backups.map((backup) => (
            <li key={backup.name} className="flex flex-col gap-2 px-3 py-2 sm:flex-row sm:items-center sm:gap-4">
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1">
                <span className="font-medium">
                  <LocalTime iso={backup.createdAt} />
                </span>
                <Badge variant={backup.label === "manual" || backup.label === "pre-restore" ? "outline" : "secondary"}>
                  {LABEL_TEXT[backup.label]}
                </Badge>
                <span className="text-sm text-muted-foreground tabular-nums">{formatBytes(backup.size)}</span>
                {!backup.usable && (
                  <span className="flex items-center gap-1 text-sm text-destructive">
                    <Badge variant="destructive">Unusable</Badge>
                    <span>{backup.reason}</span>
                  </span>
                )}
              </div>
              <div className="flex shrink-0 gap-2">
                {backup.usable && (
                  <a
                    href={downloadHref(backup.name)}
                    download={backup.name}
                    className={cn(buttonVariants({ variant: "outline", size: "sm" }), "focus-ring")}
                    aria-label={`Download backup ${backup.name}`}
                  >
                    <DownloadIcon aria-hidden="true" />
                    Download
                  </a>
                )}
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!backup.usable}
                  onClick={() => setRestoreName(backup.name)}
                  aria-label={`Restore backup ${backup.name}`}
                >
                  <RotateCcwIcon aria-hidden="true" />
                  Restore
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <RestoreDialog name={restoreName} onOpenChange={(open) => !open && setRestoreName(null)} />
    </div>
  )
}
