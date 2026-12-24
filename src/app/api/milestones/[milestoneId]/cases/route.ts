import { getDb, removeOrphanScreenshots } from "@/lib/server/db"
import { CASE_BODY_BYTES, notFound, parseMilestoneId, readBody, respond } from "@/lib/server/api"
import { createCase, deleteCases } from "@/lib/server/cases-store"
import { MESSAGES } from "@/lib/server/store"
import { createCaseSchema, deleteCasesSchema } from "@/lib/cases.schema"

type Ctx = RouteContext<"/api/milestones/[milestoneId]/cases">

/** Create a case (PROJ-3 AC-1 to AC-5, EC-3). */
export async function POST(request: Request, ctx: Ctx) {
  const body = await readBody(request, createCaseSchema, CASE_BODY_BYTES)
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  return respond(createCase(getDb(), id, body.data), 201)
}

/** Delete selected cases, all or none (AC-19, EC-5). */
export async function DELETE(request: Request, ctx: Ctx) {
  const body = await readBody(request, deleteCasesSchema, 64 * 1024)
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  const result = deleteCases(getDb(), id, body.data.caseIds)
  if (result.ok) removeOrphanScreenshots()
  return respond(result)
}
