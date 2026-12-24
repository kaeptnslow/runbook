import { ProjectsOverview } from "@/features/projects/projects-overview"
import { getDb } from "@/lib/server/db"
import { listProjects } from "@/lib/server/store"

export default function Home() {
  return <ProjectsOverview projects={listProjects(getDb())} />
}
