"use client"

import { useState } from "react"
import Image from "next/image"
import { Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import type { ScreenshotView } from "@/lib/results.rules"
import { FormError } from "@/features/projects/form-error"
import { deleteScreenshot } from "./api"

/**
 * Previews of a rating's images. A preview opens the image large, Escape closes it (AC-10).
 * With `onDeleted`, each image can be deleted permanently after a confirmation (AC-13).
 */
export function ScreenshotStrip({
  screenshots,
  label,
  onDeleted,
}: {
  screenshots: ScreenshotView[]
  label: string
  onDeleted?: (token: string) => void
}) {
  const [viewing, setViewing] = useState<number | null>(null)
  const [deleting, setDeleting] = useState<ScreenshotView | null>(null)
  const [failure, setFailure] = useState<string | null>(null)
  const [pending, setPending] = useState(false)
  if (screenshots.length === 0) return null
  const shown = viewing === null ? null : screenshots[viewing]

  async function confirmDelete() {
    if (!deleting || pending) return
    setPending(true)
    setFailure(null)
    const result = await deleteScreenshot(deleting.token)
    setPending(false)
    if (result.kind === "ok" || (result.kind === "rejected" && result.status === 404)) {
      onDeleted?.(deleting.token)
      setDeleting(null)
      return
    }
    setFailure(result.kind === "failed" ? result.message : result.body.error)
  }

  return (
    <>
      <ul className="flex flex-wrap gap-2" aria-label={label}>
        {screenshots.map((shot, i) => (
          <li key={shot.token} className="relative">
            <button
              type="button"
              className="focus-ring block overflow-hidden rounded-md border border-border bg-muted"
              aria-label={`Open image ${i + 1} of ${screenshots.length}`}
              onClick={() => setViewing(i)}
            >
              {/* Private files served by Runbook itself: shown as stored, never optimized. */}
              <Image
                unoptimized
                src={shot.url}
                alt={`Image ${i + 1}`}
                width={112}
                height={80}
                className="h-20 w-28 object-cover"
              />
            </button>
            {onDeleted && (
              <Button
                type="button"
                variant="outline"
                size="icon-sm"
                className="absolute -top-2 -right-2 bg-card"
                aria-label={`Delete image ${i + 1}`}
                onClick={() => {
                  setFailure(null)
                  setDeleting(shot)
                }}
              >
                <Trash2Icon aria-hidden="true" />
              </Button>
            )}
          </li>
        ))}
      </ul>
      <Dialog open={shown !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] sm:max-w-[min(100vw-2rem,72rem)]">
          <DialogTitle>
            Image {(viewing ?? 0) + 1} of {screenshots.length}
          </DialogTitle>
          <DialogDescription className="sr-only">Press Escape to close.</DialogDescription>
          {shown && (
            <Image
              unoptimized
              src={shown.url}
              alt={`Image ${(viewing ?? 0) + 1}`}
              width={1600}
              height={1000}
              className="h-auto max-h-[calc(100dvh-8rem)] w-full object-contain"
            />
          )}
        </DialogContent>
      </Dialog>
      <AlertDialog open={deleting !== null} onOpenChange={(open) => !open && setDeleting(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this image?</AlertDialogTitle>
            <AlertDialogDescription>
              The image is removed permanently, also from the history. This cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FormError message={failure} />
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <Button variant="destructive" disabled={pending} onClick={() => void confirmDelete()}>
              {pending ? "Deleting…" : "Delete permanently"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}
