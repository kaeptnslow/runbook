import type { RunView } from "@/lib/runs.rules"
import { sendJson, type ApiResult } from "@/features/projects/api-client"

/** All runs of one name, newest first (PROJ-6 AC-10). */
export async function loadRunHistory(
  milestoneId: number,
  name: string,
): Promise<{ ok: true; runs: RunView[] } | { ok: false; message: string }> {
  try {
    const response = await fetch(
      `/api/milestones/${milestoneId}/runs?name=${encodeURIComponent(name)}`,
      { cache: "no-store" },
    )
    const data = (await response.json()) as { runs?: RunView[]; error?: string }
    if (response.ok && data.runs) return { ok: true, runs: data.runs }
    return { ok: false, message: data.error ?? "Could not load the history." }
  } catch {
    return { ok: false, message: "Could not load the history. Check the connection and try again." }
  }
}

export function deleteRunRequest(runId: number): Promise<ApiResult<{ deleted: true }>> {
  return sendJson("DELETE", `/api/runs/${runId}`)
}
