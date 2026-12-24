import { getDb, getScreenshotFiles } from "@/lib/server/db"
import { notFound, readBody, respond } from "@/lib/server/api"
import { RESULT_MESSAGES, deleteScreenshot, readScreenshot } from "@/lib/server/results-store"
import { isScreenshotToken } from "@/lib/server/screenshot-files"
import { z } from "zod"

type Ctx = RouteContext<"/api/screenshots/[token]">

/**
 * Serves an image only as the format recognized on upload; it is never run as a page or script
 * (EC-7) and never cached, so a deleted image is gone at its old address too (AC-13).
 */
export async function GET(_request: Request, ctx: Ctx) {
  const { token } = await ctx.params
  const image = isScreenshotToken(token) ? readScreenshot(getDb(), getScreenshotFiles(), token) : null
  if (!image) return notFound(RESULT_MESSAGES.screenshotGone)
  return new Response(new Uint8Array(image.bytes), {
    headers: {
      "content-type": image.mime,
      "content-length": String(image.bytes.length),
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
      "content-disposition": "inline",
    },
  })
}

/** Deletes an image permanently, from every rating that shows it (AC-13). */
export async function DELETE(request: Request, ctx: Ctx) {
  const body = await readBody(request, z.object({}))
  if (!body.ok) return body.response
  const { token } = await ctx.params
  if (!isScreenshotToken(token)) return notFound(RESULT_MESSAGES.screenshotGone)
  return respond(deleteScreenshot(getDb(), getScreenshotFiles(), token))
}
