import { getDb } from "@/lib/server/db"
import { notFound, parseCaseId, readBody, respond } from "@/lib/server/api"
import { RESULT_MESSAGES, undoRating } from "@/lib/server/results-store"
import { undoSchema } from "@/lib/results.schema"

/** Take back the last rating: the state before it becomes current again (PROJ-4 AC-3). */
export async function POST(request: Request, ctx: RouteContext<"/api/cases/[caseId]/undo">) {
  const body = await readBody(request, undoSchema)
  if (!body.ok) return body.response
  const id = parseCaseId((await ctx.params).caseId)
  if (id === null) return notFound(RESULT_MESSAGES.caseGone)
  return respond(undoRating(getDb(), id, body.data.resultId), 201)
}
