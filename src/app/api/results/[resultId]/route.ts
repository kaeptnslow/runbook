import { getDb } from "@/lib/server/db"
import { notFound, parseResultId, readBody, respond } from "@/lib/server/api"
import { RESULT_MESSAGES, updateComment } from "@/lib/server/results-store"
import { commentSchema } from "@/lib/results.schema"

/** Save the comment of a rating (PROJ-4 AC-5, EC-4). */
export async function PATCH(request: Request, ctx: RouteContext<"/api/results/[resultId]">) {
  const body = await readBody(request, commentSchema, 128 * 1024)
  if (!body.ok) return body.response
  const id = parseResultId((await ctx.params).resultId)
  if (id === null) return notFound(RESULT_MESSAGES.resultGone)
  return respond(updateComment(getDb(), id, body.data.comment, body.data.expectedRevision))
}
