import type { CaseStatus } from "@/lib/case-status"
import type { ResultView } from "@/lib/results.rules"
import { SAVE_FAILED, sendJson, type ApiResult } from "@/features/projects/api-client"

/** Requests of the result API (PROJ-4), as the page needs them. */

export const rateCase = (caseId: number, status: CaseStatus) =>
  sendJson<{ result: ResultView | null }>("POST", `/api/cases/${caseId}/results`, { status })

export const undoRating = (caseId: number, resultId: number) =>
  sendJson<{ result: ResultView | null }>("POST", `/api/cases/${caseId}/undo`, { resultId })

export const saveComment = (resultId: number, comment: string, expectedRevision: number) =>
  sendJson<ResultView>("PATCH", `/api/results/${resultId}`, { comment, expectedRevision })

export const deleteScreenshot = (token: string) =>
  sendJson<{ deleted: true }>("DELETE", `/api/screenshots/${token}`, {})

export type SeenCase = { id: number; revision: number; resultId: number | null }

export const rateSelectedCases = (
  milestoneId: number,
  status: "passed" | "failed",
  cases: SeenCase[],
) =>
  sendJson<{ rated: number[]; skipped: number[] }>(
    "POST",
    `/api/milestones/${milestoneId}/rate-selected`,
    { status, cases },
  )

export const passOpenCases = (milestoneId: number, cases: SeenCase[]) =>
  sendJson<{ passed: number[]; skipped: number[] }>(
    "POST",
    `/api/milestones/${milestoneId}/pass-open`,
    { cases },
  )

/** Sends the pasted image as it is; the server recognizes the format (AC-7, EC-7). */
export async function uploadScreenshot(resultId: number, file: Blob): Promise<ApiResult<ResultView>> {
  let response: Response
  try {
    response = await fetch(`/api/results/${resultId}/screenshots`, {
      method: "POST",
      headers: { "content-type": file.type },
      body: file,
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
  if (response.ok) return { kind: "ok", data: data as ResultView }
  const error = (data as { error?: unknown } | null)?.error
  // A full disk (507) has its own reason; other server errors are a generic failure.
  if (typeof error === "string" && (response.status < 500 || response.status === 507)) {
    return { kind: "rejected", status: response.status, body: { error } }
  }
  return { kind: "failed", message: SAVE_FAILED }
}

export async function loadHistory(
  caseId: number,
): Promise<{ ok: true; results: ResultView[] } | { ok: false; message: string }> {
  try {
    const response = await fetch(`/api/cases/${caseId}/results`, { cache: "no-store" })
    const data = (await response.json()) as { results?: ResultView[]; error?: string }
    if (response.ok && data.results) return { ok: true, results: data.results }
    return { ok: false, message: data.error ?? "Could not load the history." }
  } catch {
    return { ok: false, message: "Could not load the history. Check the connection and try again." }
  }
}
