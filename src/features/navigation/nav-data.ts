import { summarizeProgress } from "@/lib/progress"
import type { ProjectOverview } from "@/lib/server/store"

export type NavProject = {
  id: string
  name: string
  milestones: { id: number; name: string; stand: string | null }[]
}

/** Projects alphabetically, open milestones newest first, with the stand "done/total" (AC-17). */
export function toNavProjects(projects: ProjectOverview[]): NavProject[] {
  return projects.map((p) => ({
    id: p.id,
    name: p.name,
    milestones: p.openMilestones.map((m) => {
      const { total } = summarizeProgress(m.content)
      const done = m.content.passed + m.content.failed + m.content.skipped
      return { id: m.id, name: m.name, stand: total > 0 ? `${done}/${total}` : null }
    }),
  }))
}
