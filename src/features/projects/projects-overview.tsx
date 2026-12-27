import Link from "next/link"
import { EmptyState } from "@/components/list-states"
import { PageHeader } from "@/components/page-header"
import { ProjectTile } from "@/components/project-tile"
import type { ProjectOverview } from "@/lib/server/store"
import { MilestoneList } from "./milestone-list"
import { CreateMilestoneButton, CreateProjectButton } from "./project-actions"
import { projectHref } from "./view"

/** Start page: projects alphabetically with their open milestones and progress (AC-15, AC-16). */
export function ProjectsOverview({ projects }: { projects: ProjectOverview[] }) {
  return (
    <div className="flex w-full max-w-5xl flex-col gap-6">
      <PageHeader
        title="Projects"
        meta={
          <p className="text-muted-foreground">
            Track manual tests, tasks and automated test runs for each project milestone in one
            place.
          </p>
        }
        actions={<CreateProjectButton />}
      />
      {projects.length === 0 ? (
        <EmptyState
          message="No projects yet. Create a project to start tracking its milestones."
          action={<CreateProjectButton primary={false} />}
        />
      ) : (
        <div className="flex flex-col gap-6">
          {projects.map((project) => (
            <section key={project.id} aria-labelledby={`project-${project.id}`} className="flex flex-col gap-2">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <div className="flex min-w-0 items-center gap-3">
                  <ProjectTile id={project.id} name={project.name} />
                  <h2 id={`project-${project.id}`} className="min-w-0 text-lg font-semibold break-words">
                    <Link href={projectHref(project.id)} className="focus-ring rounded-md hover:underline">
                      {project.name}
                    </Link>
                  </h2>
                </div>
                <code className="font-mono text-xs text-muted-foreground">{project.id}</code>
              </div>
              {project.openMilestones.length > 0 ? (
                <MilestoneList
                  milestones={project.openMilestones}
                  label={`Open milestones of ${project.name}`}
                  withActions={false}
                />
              ) : project.completedMilestones.length > 0 ? (
                <EmptyState
                  message="No open milestones."
                  action={<CreateMilestoneButton projectId={project.id} primary={false} />}
                />
              ) : (
                <EmptyState
                  message="No milestones yet."
                  action={<CreateMilestoneButton projectId={project.id} primary={false} />}
                />
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
