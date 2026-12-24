import type { z } from "zod"
import { fieldErrorsOf } from "../projects.schema"
import { checkWriteRequest, parseAllowedHosts } from "../same-origin.rules"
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
    allowedHosts: parseAllowedHosts(process.env.RUNBOOK_ALLOWED_HOSTS),
  })
  return check.ok ? null : json({ error: check.error }, check.status)
}

/** Names and confirmations are tiny; anything bigger is refused before it is parsed. */
const MAX_BODY_BYTES = 16 * 1024
const tooLarge = () => json({ error: "The request is too large." }, 413)

/** Guards the request and parses the JSON body with the schema. */
export async function readBody<S extends z.ZodType>(
  request: Request,
  schema: S,
  maxBytes = MAX_BODY_BYTES,
): Promise<{ ok: true; data: z.output<S> } | { ok: false; response: Response }> {
  const rejected = rejectForeignWrite(request)
  if (rejected) return { ok: false, response: rejected }
  const declared = Number(request.headers.get("content-length") ?? 0)
  if (declared > maxBytes) return { ok: false, response: tooLarge() }
  let text: string
  try {
    text = await request.text()
  } catch {
    return { ok: false, response: json({ error: "The request body could not be read." }, 400) }
  }
  if (Buffer.byteLength(text) > maxBytes) return { ok: false, response: tooLarge() }
  let raw: unknown = {}
  if (text.trim() !== "") {
    try {
      raw = JSON.parse(text)
    } catch {
      return { ok: false, response: json({ error: "The request body is not valid JSON." }, 400) }
    }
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

/** A case with 50 long steps is far bigger than a name (PROJ-3 AC-4). */
export const CASE_BODY_BYTES = 1024 * 1024

/** Milestone IDs in URLs are positive integers; anything else is simply not found. */
export function parseMilestoneId(value: string): number | null {
  return /^[1-9][0-9]{0,15}$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : null
}

/** Case IDs in URLs follow the same pattern. */
export const parseCaseId = parseMilestoneId

export const notFound = (error: string) => json({ error }, 404)
