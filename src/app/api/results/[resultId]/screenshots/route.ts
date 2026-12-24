import { getDb, getScreenshotFiles } from "@/lib/server/db"
import { notFound, parseResultId, readBytes, rejectForeignWrite, respond } from "@/lib/server/api"
import { RESULT_MESSAGES, addScreenshot } from "@/lib/server/results-store"
import { IMAGE_MESSAGES, IMAGE_MIMES, RESULT_LIMITS } from "@/lib/results.rules"

/**
 * Add a pasted image to a rating. The body is the raw image; its format is recognized from the
 * content, never from the declared type (PROJ-4 AC-7 to AC-9, EC-7 to EC-9).
 */
export async function POST(
  request: Request,
  ctx: RouteContext<"/api/results/[resultId]/screenshots">,
) {
  const rejected = rejectForeignWrite(request, IMAGE_MIMES)
  if (rejected) return rejected
  const id = parseResultId((await ctx.params).resultId)
  if (id === null) return notFound(RESULT_MESSAGES.resultGone)
  const body = await readBytes(request, RESULT_LIMITS.imageBytes, IMAGE_MESSAGES.tooLarge)
  if (!body.ok) return body.response
  return respond(addScreenshot(getDb(), getScreenshotFiles(), id, body.bytes), 201)
}
