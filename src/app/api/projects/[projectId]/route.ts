import { getDb, removeOrphanScreenshots } from "@/lib/server/db"
import { readBody, respond } from "@/lib/server/api"
import { deleteProject, renameProject } from "@/lib/server/store"
import { deleteProjectSchema, renameSchema } from "@/lib/projects.schema"

export async function PATCH(request: Request, ctx: RouteContext<"/api/projects/[projectId]">) {
  const body = await readBody(request, renameSchema)
  if (!body.ok) return body.response
  const { projectId } = await ctx.params
  return respond(renameProject(getDb(), projectId, body.data.name))
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/projects/[projectId]">) {
  const body = await readBody(request, deleteProjectSchema)
  if (!body.ok) return body.response
  const { projectId } = await ctx.params
  const result = deleteProject(getDb(), projectId, body.data)
  if (result.ok) removeOrphanScreenshots()
  return respond(result)
}
