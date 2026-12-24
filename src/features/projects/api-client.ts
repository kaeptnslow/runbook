import type { FieldErrors } from "@/lib/projects.schema"

/** Answer of a write request, as the dialogs need it. */
export type ApiError = {
  error: string
  code?: "duplicate" | "completed" | "confirm" | "stale" | "conflict"
  fieldErrors?: FieldErrors
  counts?: Record<string, number>
  /** "stale": the case as it is stored now (PROJ-3 EC-1). */
  current?: unknown
  /** "conflict": cases whose key already exists in the target (PROJ-3 AC-18). */
  cases?: { id: number; title: string; key: string }[]
  /** "confirm" when completing: names whose newest automated run failed (PROJ-6 AC-13). */
  failingRuns?: FailingRunInfo[]
  /** "confirm" when completing: marker of the runs shown (PROJ-6 EC-6). */
  runsStamp?: string
}

export type FailingRunInfo = { name: string; outcome: "failed" | "aborted"; failed: number }

export type ApiResult<T> =
  | { kind: "ok"; data: T }
  | { kind: "rejected"; status: number; body: ApiError }
  | { kind: "failed"; message: string }

export const SAVE_FAILED = "Could not save. Check the connection and try again."

export async function sendJson<T>(
  method: "POST" | "PATCH" | "DELETE",
  url: string,
  body: unknown = {},
): Promise<ApiResult<T>> {
  let response: Response
  try {
    response = await fetch(url, {
      method,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  } catch {
    return { kind: "failed", message: SAVE_FAILED }
  }
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    data = null
  }
  if (response.ok) return { kind: "ok", data: data as T }
  if (response.status >= 500 || !data || typeof (data as ApiError).error !== "string") {
    return { kind: "failed", message: SAVE_FAILED }
  }
  return { kind: "rejected", status: response.status, body: data as ApiError }
}
