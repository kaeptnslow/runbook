import type { BackupEntry, RestorePreview } from "@/lib/server/backups"

/** Requests of the Backups page (PROJ-7). Every answer carries a reason the page shows as is. */

export type Answer<T> = { ok: true; data: T } | { ok: false; message: string; status: number }

const OFFLINE = "Runbook could not be reached. Check the connection and try again."

async function call<T>(url: string, init?: RequestInit): Promise<Answer<T>> {
  let response: Response
  try {
    response = await fetch(url, { cache: "no-store", ...init })
  } catch {
    return { ok: false, message: OFFLINE, status: 0 }
  }
  let data: unknown = null
  try {
    data = await response.json()
  } catch {
    data = null
  }
  if (response.ok) return { ok: true, data: data as T }
  const error = (data as { error?: unknown } | null)?.error
  return {
    ok: false,
    status: response.status,
    message: typeof error === "string" ? error : "Something went wrong. Try again.",
  }
}

const postJson = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
})

const path = (name: string) => `/api/backups/${encodeURIComponent(name)}`

export const backUpNow = () => call<{ backup: BackupEntry }>("/api/backups", postJson({}))
export const loadPreview = (name: string) => call<RestorePreview>(path(name))
export const restoreBackup = (name: string) =>
  call<{ restored: string; safetyBackup: string }>(`${path(name)}/restore`, postJson({ confirm: "RESTORE" }))
export const downloadHref = (name: string) => `${path(name)}/download`
