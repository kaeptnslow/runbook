import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { MilestonePage } from "@/features/projects/milestone-page"
import { getDb } from "@/lib/server/db"
import { parseMilestoneId } from "@/lib/server/api"
import { getMilestone } from "@/lib/server/store"
import { listCases, moveTargets } from "@/lib/server/cases-store"
import { latestRuns } from "@/lib/server/runs-store"

async function load(props: PageProps<"/projects/[projectId]/milestones/[milestoneId]">) {
  const { projectId, milestoneId } = await props.params
  const id = parseMilestoneId(milestoneId)
  return id === null ? null : getMilestone(getDb(), projectId, id)
}

export async function generateMetadata(
  props: PageProps<"/projects/[projectId]/milestones/[milestoneId]">,
): Promise<Metadata> {
  const milestone = await load(props)
  return {
    title: milestone ? `${milestone.name} · ${milestone.project.name} · Runbook` : "Not found · Runbook",
  }
}

export default async function Page(
  props: PageProps<"/projects/[projectId]/milestones/[milestoneId]">,
) {
  const milestone = await load(props)
  if (!milestone) notFound()
  const db = getDb()
  return (
    <MilestonePage
      milestone={milestone}
      project={milestone.project}
      cases={listCases(db, milestone.id)}
      moveTargets={moveTargets(db, milestone.projectId, milestone.id)}
      runs={latestRuns(db, milestone.id)}
    />
  )
}
