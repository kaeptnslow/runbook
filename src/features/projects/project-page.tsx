import { EmptyState } from "@/components/list-states"
import { PageHeader } from "@/components/page-header"
import { ProjectTile } from "@/components/project-tile"
import type { ProjectOverview } from "@/lib/server/store"
import { ConnectButton } from "./connect-dialog"
import { CopyIdButton } from "./copy-id-button"
import { MilestoneList } from "./milestone-list"
import {
  CreateMilestoneButton,
  DeleteProjectButton,
  EditProjectButton,
} from "./project-actions"

export function ProjectPage({
  project,
  counts,
}: {
  project: ProjectOverview
  counts: { milestones: number; completed: number; cases: number; runs: number }
}) {
  const hasAny = project.openMilestones.length + project.completedMilestones.length > 0
  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        parents={[{ href: "/", label: "Projects" }]}
        title={project.name}
        icon={<ProjectTile id={project.id} name={project.name} />}
        meta={<CopyIdButton id={project.id} />}
        actions={
          <>
            <ConnectButton projectId={project.id} />
            <EditProjectButton projectId={project.id} name={project.name} />
            <DeleteProjectButton
              projectId={project.id}
              name={project.name}
              counts={counts}
            />
            <CreateMilestoneButton projectId={project.id} />
          </>
        }
      />
      {!hasAny ? (
        <EmptyState
          message="No milestones yet. Create one, for example a version like “v1.0”."
          action={<CreateMilestoneButton projectId={project.id} primary={false} />}
        />
      ) : (
        <>
          <section aria-labelledby="open-milestones" className="flex flex-col gap-2">
            <h2 id="open-milestones" className="text-base font-semibold">
              Open milestones
            </h2>
            {project.openMilestones.length > 0 ? (
              <MilestoneList milestones={project.openMilestones} label="Open milestones" />
            ) : (
              <p className="text-muted-foreground">No open milestones.</p>
            )}
          </section>
          {project.completedMilestones.length > 0 && (
            <section aria-labelledby="completed-milestones" className="flex flex-col gap-2">
              <h2 id="completed-milestones" className="text-base font-semibold">
                Completed milestones
              </h2>
              <MilestoneList
                milestones={project.completedMilestones}
                label="Completed milestones"
              />
            </section>
          )}
        </>
      )}
    </div>
  )
}
