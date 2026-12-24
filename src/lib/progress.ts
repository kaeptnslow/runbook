import { CASE_STATUSES, type CaseStatus } from "@/lib/case-status"

export type StatusCounts = Record<CaseStatus, number>

export type ProgressSegment = { status: CaseStatus; count: number; percent: number }

export type ProgressSummary = {
  total: number
  segments: ProgressSegment[]
  /** e.g. "1 passed, 1 failed, 1 skipped, 3 open" or "No cases yet" (AC-12, EC-4) */
  label: string
}

export function summarizeProgress(counts: Partial<StatusCounts>): ProgressSummary {
  const normalized = CASE_STATUSES.map((status) => ({
    status,
    count: Math.max(0, Math.floor(counts[status] ?? 0)),
  }))
  const total = normalized.reduce((sum, { count }) => sum + count, 0)
  if (total === 0) return { total: 0, segments: [], label: "No cases yet" }
  return {
    total,
    segments: normalized
      .filter(({ count }) => count > 0)
      .map(({ status, count }) => ({ status, count, percent: (count / total) * 100 })),
    label: normalized.map(({ status, count }) => `${count} ${status}`).join(", "),
  }
}
