import { getDb } from "@/lib/server/db"
import { CASE_BODY_BYTES, notFound, parseCaseId, readBody, respond } from "@/lib/server/api"
import { CASE_MESSAGES, updateCase } from "@/lib/server/cases-store"
import { updateCaseSchema } from "@/lib/cases.schema"

/** Edit a case; the key stays fixed (AC-13 to AC-16, EC-1, EC-2), "Keep result" (PROJ-4 AC-18). */
export async function PATCH(request: Request, ctx: RouteContext<"/api/cases/[caseId]">) {
  const body = await readBody(request, updateCaseSchema, CASE_BODY_BYTES)
  if (!body.ok) return body.response
  const id = parseCaseId((await ctx.params).caseId)
  if (id === null) return notFound(CASE_MESSAGES.caseGone)
  return respond(updateCase(getDb(), id, body.data))
}
