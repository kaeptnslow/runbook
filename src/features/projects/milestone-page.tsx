import { InfoIcon } from "lucide-react"
import { EmptyState } from "@/components/list-states"
import { PageHeader } from "@/components/page-header"
import { ProgressBar } from "@/components/progress-bar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { MilestoneWithContent, Project } from "@/lib/server/store"
import type { CaseView } from "@/lib/cases.rules"
import { CaseList } from "@/features/cases/case-list"
import { MilestoneActions } from "./milestone-actions"
import { MilestoneStatusBadge } from "./milestone-status"
import { actionData, progressCounts, projectHref } from "./view"

/** Project, name, state and the tabs "Manual" and "Automated" (AC-19). */
export function MilestonePage({
  milestone,
  project,
  cases,
  moveTargets,
}: {
  milestone: MilestoneWithContent
  project: Project
  cases: CaseView[]
  moveTargets: { id: number; name: string }[]
}) {
  const completed = milestone.status === "completed"
  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        parents={[
          { href: "/", label: "Projects" },
          { href: projectHref(project.id), label: project.name },
        ]}
        title={milestone.name}
        meta={
          <div className="flex flex-col gap-2">
            <MilestoneStatusBadge status={milestone.status} />
            <ProgressBar counts={progressCounts(milestone)} className="max-w-md" />
          </div>
        }
        actions={
          <MilestoneActions
            milestone={actionData(milestone)}
            layout="buttons"
            afterDelete={projectHref(project.id)}
          />
        }
      />
      {completed && (
        <p
          role="note"
          className="flex items-start gap-2 rounded-md border border-border bg-muted p-3 text-sm"
        >
          <InfoIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
          This milestone is completed and read-only. Reopen it to make changes.
        </p>
      )}
      <Tabs defaultValue="manual">
        <TabsList>
          <TabsTrigger value="manual">Manual</TabsTrigger>
          <TabsTrigger value="automated">Automated</TabsTrigger>
        </TabsList>
        <TabsContent value="manual">
          <CaseList
            milestoneId={milestone.id}
            completed={completed}
            cases={cases}
            moveTargets={moveTargets}
          />
        </TabsContent>
        <TabsContent value="automated">
          <EmptyState message="No automated runs yet. Runs sent by your project will appear here." />
        </TabsContent>
      </Tabs>
    </div>
  )
}
