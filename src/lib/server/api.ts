import type { z } from "zod"
import { fieldErrorsOf } from "../projects.schema"
import { checkWriteRequest } from "../same-origin.rules"
import type { Result } from "./store"

/** Shared plumbing for the write endpoints under /api. */

export function json(body: unknown, status = 200) {
  return Response.json(body, { status })
}

/** AC-21: every write endpoint calls this first. */
export function rejectForeignWrite(request: Request): Response | null {
  const h = request.headers
  const check = checkWriteRequest({
    method: request.method,
    origin: h.get("origin"),
    secFetchSite: h.get("sec-fetch-site"),
    host: h.get("host"),
    forwardedHost: h.get("x-forwarded-host"),
    contentType: h.get("content-type"),
  })
  return check.ok ? null : json({ error: check.error }, check.status)
}

/** Guards the request and parses the JSON body with the schema. */
export async function readBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<{ ok: true; data: z.output<S> } | { ok: false; response: Response }> {
  const rejected = rejectForeignWrite(request)
  if (rejected) return { ok: false, response: rejected }
  let raw: unknown
  try {
    raw = await request.json()
  } catch {
    return { ok: false, response: json({ error: "The request body is not valid JSON." }, 400) }
  }
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    const fieldErrors = fieldErrorsOf(parsed.error)
    const first = Object.values(fieldErrors)[0] ?? "The request is incomplete or invalid."
    return { ok: false, response: json({ error: first, fieldErrors }, 400) }
  }
  return { ok: true, data: parsed.data }
}

export function respond<T>(result: Result<T>, successStatus = 200): Response {
  if (result.ok) return json(result.value, successStatus)
  const { ok: _ok, status, ...body } = result
  void _ok
  return json(body, status)
}

/** Milestone IDs in URLs are positive integers; anything else is simply not found. */
export function parseMilestoneId(value: string): number | null {
  return /^[1-9][0-9]{0,15}$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null
}

export const notFound = (error: string) => json({ error }, 404)
