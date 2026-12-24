/** Rules of the MCP access (PROJ-5) without input/output: limits, markers, names for origins. */

import type { CaseStatus } from "./case-status"
import type { ResultOrigin } from "./results.rules"

export const MCP_LIMITS = {
  /** Cases per upsert_cases call (AC-7). */
  casesPerCall: 100,
  /** Default and maximum page size of list_cases (AC-12). */
  pageSize: 50,
  maxPageSize: 100,
  /** Keys per delete_cases call. */
  keysPerDelete: 1000,
  /** Length of a note or reason when a status is set (AC-16). */
  note: 5000,
} as const

/** Names of the origins as the MCP answers show them. */
export const MCP_ORIGIN: Record<ResultOrigin, string> = {
  single: "manual",
  bulk: "pass-open-cases",
  mcp: "mcp",
  change: "instructions-changed",
}

/**
 * Marker of the state a case was read in (AC-17): its revision, its newest result and the
 * revision of that result's comment. Any rating, edit or comment change gives a new marker.
 */
export function caseVersion(input: {
  revision: number
  resultId: number | null
  commentRevision: number | null
  /** Images of the newest result; a new image is a change too. */
  images?: number
}): string {
  return `${input.revision}.${input.resultId ?? 0}.${input.commentRevision ?? 0}.${input.images ?? 0}`
}

/** Two FNV-1a 32-bit hashes with different seeds, as hex. Deterministic, not a security feature. */
function fingerprint(text: string): string {
  const bytes = new TextEncoder().encode(text)
  const run = (seed: number) => {
    let hash = seed >>> 0
    for (const byte of bytes) {
      hash ^= byte
      hash = Math.imul(hash, 0x01000193) >>> 0
    }
    return hash.toString(16).padStart(8, "0")
  }
  return run(0x811c9dc5) + run(0x050c5d1f)
}

/**
 * Marker a confirming command repeats (AC-6, AC-18, EC-2). It is formed from the action, the
 * target and the numbers the preview named, so it no longer matches once the numbers change.
 */
export function confirmationToken(
  action: string,
  target: string,
  counts: Readonly<Record<string, number>>,
): string {
  const ordered = Object.keys(counts)
    .sort()
    .map((key) => `${key}=${counts[key]}`)
    .join(",")
  return fingerprint(`${action}\u0000${target}\u0000${ordered}`)
}

/** Status of a case as the MCP answers show it. */
export type McpStatus = CaseStatus

/** True when the newest result is a reset to "Open" by a project: "Ready for retest" (AC-14). */
export function isReadyForRetest(result: { status: CaseStatus; origin: ResultOrigin } | null): boolean {
  return result?.status === "open" && result.origin === "mcp"
}

/** True when a project set Passed, Failed or Skipped: "Set via MCP" (AC-15). */
export function isSetViaMcp(result: { status: CaseStatus; origin: ResultOrigin } | null): boolean {
  return !!result && result.status !== "open" && result.origin === "mcp"
}

export const READY_FOR_RETEST = "Ready for retest"
export const SET_VIA_MCP = "Set via MCP"

/** Characters, not UTF-16 units. */
const charCount = (value: string) => [...value].length

/** Reason a note or reason text is not accepted, or null (AC-16). */
export function noteProblem(note: string | undefined | null, word: "note" | "reason"): string | null {
  if (note === undefined || note === null) {
    return `A ${word} is required. Nothing was changed.`
  }
  if (note.replace(/[\p{Cc}\p{Cf}\p{Z}\s]/gu, "") === "") return `The ${word} is empty. Nothing was changed.`
  if (charCount(note) > MCP_LIMITS.note) {
    return `The ${word} is longer than ${MCP_LIMITS.note.toLocaleString("en")} characters. Nothing was changed.`
  }
  return null
}

/** One page of a list (AC-12). */
export function page<T>(items: readonly T[], offset: number, limit: number) {
  const slice = items.slice(offset, offset + limit)
  const hasMore = offset + slice.length < items.length
  return {
    total: items.length,
    offset,
    returned: slice.length,
    hasMore,
    nextOffset: hasMore ? offset + slice.length : null,
    items: slice,
  }
}
