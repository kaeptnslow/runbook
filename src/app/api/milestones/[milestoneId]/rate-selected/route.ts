import { getDb } from "@/lib/server/db"
import { notFound, parseMilestoneId, readBody, respond } from "@/lib/server/api"
import { rateSelectedCases } from "@/lib/server/results-store"
import { MESSAGES } from "@/lib/server/store"
import { rateSelectedSchema } from "@/lib/results.schema"

/** "Pass selected" and "Fail selected": the confirmed cases get one status (PROJ-4 AC-21, EC-10). */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/milestones/[milestoneId]/rate-selected">,
) {
  const body = await readBody(request, rateSelectedSchema, 512 * 1024)
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  return respond(rateSelectedCases(getDb(), id, body.data.status, body.data.cases))
}
