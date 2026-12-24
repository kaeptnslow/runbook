import { getDb, removeOrphanScreenshots } from "@/lib/server/db"
import { notFound, parseMilestoneId, readBody, respond } from "@/lib/server/api"
import { deleteMilestone, MESSAGES, renameMilestone } from "@/lib/server/store"
import { deleteMilestoneSchema, renameSchema } from "@/lib/projects.schema"

export async function PATCH(request: Request, ctx: RouteContext<"/api/milestones/[milestoneId]">) {
  const body = await readBody(request, renameSchema)
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  return respond(renameMilestone(getDb(), id, body.data.name))
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/milestones/[milestoneId]">) {
  const body = await readBody(request, deleteMilestoneSchema)
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  const result = deleteMilestone(getDb(), id, body.data.expected)
  if (result.ok) removeOrphanScreenshots()
  return respond(result)
}
