import { InfoIcon } from "lucide-react"
import { PageHeader } from "@/components/page-header"
import { ProgressBar } from "@/components/progress-bar"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import type { MilestoneWithContent, Project } from "@/lib/server/store"
import type { CaseView } from "@/lib/cases.rules"
import type { LatestRunView } from "@/lib/runs.rules"
import { RunsTab } from "@/features/runs/runs-tab"
import { CaseList } from "@/features/cases/case-list"
import { MilestoneActions } from "./milestone-actions"
import { MilestoneStatusBadge } from "./milestone-status"
import { actionData, progressCounts, projectHref } from "./view"

/** Project, name, state and the tabs "Manual" and "Automated" (AC-19, PROJ-6 AC-11). */
export function MilestonePage({
  milestone,
  project,
  cases,
  moveTargets,
  runs,
}: {
  milestone: MilestoneWithContent
  project: Project
  cases: CaseView[]
  moveTargets: { id: number; name: string }[]
  runs: LatestRunView[]
}) {
  const completed = milestone.status === "completed"
  const failedRuns = milestone.content.failedRuns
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
          <TabsTrigger value="automated">
            Automated
            {failedRuns > 0 && <span className="text-failed">{` · ${failedRuns} failed`}</span>}
          </TabsTrigger>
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
          <RunsTab
            milestoneId={milestone.id}
            projectHref={projectHref(project.id)}
            completed={completed}
            runs={runs}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
