import type { StatusCounts } from "@/lib/progress"
import type { MilestoneWithContent } from "@/lib/server/store"
import type { MilestoneActionData } from "./milestone-actions"

export const projectHref = (projectId: string) => `/projects/${encodeURIComponent(projectId)}`
export const milestoneHref = (projectId: string, milestoneId: number) =>
  `${projectHref(projectId)}/milestones/${milestoneId}`

export function progressCounts(m: MilestoneWithContent): StatusCounts {
  const { passed, failed, skipped, open } = m.content
  return { passed, failed, skipped, open }
}

export function actionData(m: MilestoneWithContent): MilestoneActionData {
  return {
    id: m.id,
    projectId: m.projectId,
    name: m.name,
    status: m.status,
    cases: m.content.cases,
    runs: m.content.runs,
    open: m.content.open,
    failed: m.content.failed,
  }
}
