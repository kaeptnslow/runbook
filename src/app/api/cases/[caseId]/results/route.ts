import { getDb } from "@/lib/server/db"
import { json, notFound, parseCaseId, readBody, respond } from "@/lib/server/api"
import { RESULT_MESSAGES, caseHistory, rateCase } from "@/lib/server/results-store"
import { rateSchema } from "@/lib/results.schema"

type Ctx = RouteContext<"/api/cases/[caseId]/results">

/** Rate a case; every rating is a new entry (PROJ-4 AC-1, AC-2, AC-12, EC-3). */
export async function POST(request: Request, ctx: Ctx) {
  const body = await readBody(request, rateSchema)
  if (!body.ok) return body.response
  const id = parseCaseId((await ctx.params).caseId)
  if (id === null) return notFound(RESULT_MESSAGES.caseGone)
  return respond(rateCase(getDb(), id, body.data.status), 201)
}

/** All ratings of a case, newest first (PROJ-4 AC-11). */
export async function GET(_request: Request, ctx: Ctx) {
  const id = parseCaseId((await ctx.params).caseId)
  if (id === null) return notFound(RESULT_MESSAGES.caseGone)
  const history = caseHistory(getDb(), id)
  return history.ok ? json({ results: history.value }) : respond(history)
}
