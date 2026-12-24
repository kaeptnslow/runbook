import type { FieldErrors } from "@/lib/projects.schema"

/** Answer of a write request, as the dialogs need it. */
export type ApiError = {
  error: string
  code?: "duplicate" | "completed" | "confirm"
  fieldErrors?: FieldErrors
  counts?: Record<string, number>
}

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
