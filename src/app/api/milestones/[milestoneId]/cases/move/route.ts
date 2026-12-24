import { getDb } from "@/lib/server/db"
import { notFound, parseMilestoneId, readBody, respond } from "@/lib/server/api"
import { moveCases } from "@/lib/server/cases-store"
import { MESSAGES } from "@/lib/server/store"
import { moveCasesSchema } from "@/lib/cases.schema"

/** Move selected cases to another open milestone of the same project (AC-17, AC-18, EC-4). */
export async function POST(request: Request, ctx: RouteContext<"/api/milestones/[milestoneId]/cases/move">) {
  const body = await readBody(request, moveCasesSchema, 64 * 1024)
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  return respond(moveCases(getDb(), id, body.data.caseIds, body.data.targetMilestoneId))
}
