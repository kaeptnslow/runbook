import { getDb } from "@/lib/server/db"
import { notFound, parseMilestoneId, readBody, respond } from "@/lib/server/api"
import { passOpenCases } from "@/lib/server/results-store"
import { MESSAGES } from "@/lib/server/store"
import { passOpenSchema } from "@/lib/results.schema"

/** "Pass open cases": the confirmed open cases become "Passed" (PROJ-4 AC-14, EC-5). */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/milestones/[milestoneId]/pass-open">,
) {
  const body = await readBody(request, passOpenSchema, 512 * 1024)
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  return respond(passOpenCases(getDb(), id, body.data.cases))
}
