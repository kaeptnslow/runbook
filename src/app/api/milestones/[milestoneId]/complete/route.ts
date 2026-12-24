import { getDb } from "@/lib/server/db"
import { notFound, parseMilestoneId, readBody, respond } from "@/lib/server/api"
import { completeMilestone, MESSAGES } from "@/lib/server/store"
import { completeMilestoneSchema } from "@/lib/projects.schema"

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/milestones/[milestoneId]/complete">,
) {
  const body = await readBody(request, completeMilestoneSchema)
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  return respond(completeMilestone(getDb(), id, body.data.expected))
}
