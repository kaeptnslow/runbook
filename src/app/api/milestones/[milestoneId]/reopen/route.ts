import { z } from "zod"
import { getDb } from "@/lib/server/db"
import { notFound, parseMilestoneId, readBody, respond } from "@/lib/server/api"
import { MESSAGES, reopenMilestone } from "@/lib/server/store"

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/milestones/[milestoneId]/reopen">,
) {
  const body = await readBody(request, z.object({}))
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  return respond(reopenMilestone(getDb(), id))
}
