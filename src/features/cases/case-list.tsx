"use client"

import { useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import { PencilIcon, PlusIcon } from "lucide-react"
import { CaseRow } from "@/components/case-row"
import { EmptyState } from "@/components/list-states"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { groupCases, groupSuggestions, type CaseView } from "@/lib/cases.rules"
import { count } from "@/features/projects/plural"
import { DeleteCasesDialog, MoveCasesDialog } from "./bulk-dialogs"
import { CaseDetails } from "./case-details"
import { CaseDialog, type CaseDialogMode } from "./case-dialog"

/**
 * The "Manual" tab: all cases of a milestone on one page, grouped (AC-7), with add, edit, and
 * move/delete for a selection (AC-17, AC-19). A completed milestone is read-only (AC-20). No
 * rating buttons until PROJ-4 (AC-12).
 */
export function CaseList({
  milestoneId,
  completed,
  cases,
  moveTargets,
}: {
  milestoneId: number
  completed: boolean
  cases: CaseView[]
  moveTargets: { id: number; name: string }[]
}) {
  const router = useRouter()
  const [chosen, setChosen] = useState<Set<number>>(new Set())
  const [dialog, setDialog] = useState<
    { kind: "case"; mode: CaseDialogMode } | { kind: "move" } | { kind: "delete" } | null
  >(null)
  const [opening, setOpening] = useState(0)

  const sections = useMemo(() => groupCases(cases), [cases])
  const groups = useMemo(() => groupSuggestions(cases), [cases])
  // Cases that vanished after a refresh drop out of the selection.
  const selected = cases.filter((c) => chosen.has(c.id)).map((c) => c.id)
  const allSelected = cases.length > 0 && selected.length === cases.length
  const editable = !completed

  function open(next: NonNullable<typeof dialog>) {
    setOpening((n) => n + 1)
    setDialog(next)
  }
  const close = () => setDialog(null)
  function done(clearSelection = false) {
    setDialog(null)
    if (clearSelection) setChosen(new Set())
    router.refresh()
  }

  function toggle(id: number, on: boolean) {
    setChosen((current) => {
      const next = new Set(current)
      if (on) next.add(id)
      else next.delete(id)
      return next
    })
  }

  const addButton = (
    <Button onClick={() => open({ kind: "case", mode: { kind: "create", milestoneId } })}>
      <PlusIcon aria-hidden="true" />
      Add case
    </Button>
  )

  return (
    <div className="flex flex-col gap-4">
      {cases.length === 0 ? (
        <EmptyState message="No cases yet" action={editable ? addButton : undefined} />
      ) : (
        <>
          {editable && (
            <div
              role="toolbar"
              aria-label="Cases"
              className="flex flex-wrap items-center gap-x-4 gap-y-2"
            >
              {addButton}
              <label className="flex min-h-11 items-center gap-2 text-sm sm:min-h-9">
                <Checkbox
                  checked={allSelected}
                  indeterminate={selected.length > 0 && !allSelected}
                  onCheckedChange={(on) =>
                    setChosen(on ? new Set(cases.map((c) => c.id)) : new Set())
                  }
                />
                Select all
              </label>
              {selected.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
                    {selected.length} selected
                  </span>
                  <Button variant="outline" onClick={() => open({ kind: "move" })}>
                    Move
                  </Button>
                  <Button
                    variant="outline"
                    className="text-destructive"
                    onClick={() => open({ kind: "delete" })}
                  >
                    Delete
                  </Button>
                </div>
              )}
            </div>
          )}
          {sections.map((section) => {
            const headingId = `cases-${milestoneId}-${section.key}`
            return (
              <section
                key={section.key}
                aria-labelledby={headingId}
                className="flex flex-col gap-2"
              >
                <h3 id={headingId} className="flex items-baseline gap-2 text-base font-semibold">
                  <span className="min-w-0 [overflow-wrap:anywhere]">{section.label}</span>
                  <span className="text-sm font-normal text-muted-foreground tabular-nums">
                    {count(section.cases.length, "case")}
                  </span>
                </h3>
                <ul className="divide-y divide-border overflow-hidden rounded-md border border-border">
                  {section.cases.map((item) => (
                    <li key={item.id}>
                      <CaseRow
                        data={{ title: item.title, status: item.status, steps: [], expected: "" }}
                        ratings={false}
                        leading={
                          editable ? (
                            <Checkbox
                              className="mt-3.5 sm:mt-0.5 @xl:mt-0"
                              aria-label={`Select “${item.title}”`}
                              checked={chosen.has(item.id)}
                              onCheckedChange={(on) => toggle(item.id, on)}
                            />
                          ) : undefined
                        }
                        trailing={
                          editable ? (
                            <Button
                              variant="ghost"
                              className="self-end @xl:self-auto"
                              aria-label={`Edit “${item.title}”`}
                              onClick={() => open({ kind: "case", mode: { kind: "edit", item } })}
                            >
                              <PencilIcon aria-hidden="true" />
                              Edit
                            </Button>
                          ) : undefined
                        }
                        details={<CaseDetails item={item} />}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )
          })}
        </>
      )}
      <CaseDialog
        key={`case-${opening}`}
        mode={dialog?.kind === "case" ? dialog.mode : { kind: "create", milestoneId }}
        open={dialog?.kind === "case"}
        onOpenChange={(next) => !next && close()}
        onSaved={() => done()}
        groups={groups}
      />
      <MoveCasesDialog
        key={`move-${opening}`}
        milestoneId={milestoneId}
        caseIds={selected}
        targets={moveTargets}
        open={dialog?.kind === "move"}
        onOpenChange={(next) => !next && close()}
        onMoved={() => done(true)}
      />
      <DeleteCasesDialog
        key={`delete-${opening}`}
        milestoneId={milestoneId}
        caseIds={selected}
        open={dialog?.kind === "delete"}
        onOpenChange={(next) => !next && close()}
        onDeleted={() => done(true)}
      />
    </div>
  )
}
