import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { ProjectPage } from "@/features/projects/project-page"
import { getDb } from "@/lib/server/db"
import { getProject, projectDeletionCounts } from "@/lib/server/store"

export async function generateMetadata(
  props: PageProps<"/projects/[projectId]">,
): Promise<Metadata> {
  const { projectId } = await props.params
  const project = getProject(getDb(), projectId)
  return { title: project ? `${project.name} · Runbook` : "Not found · Runbook" }
}

export default async function Page(props: PageProps<"/projects/[projectId]">) {
  const { projectId } = await props.params
  const db = getDb()
  const project = getProject(db, projectId)
  if (!project) notFound()
  return <ProjectPage project={project} counts={projectDeletionCounts(db, project.id)} />
}
