/** Status of a manual case. Shown with icon, word and colour, never colour alone (AC-11). */
export type CaseStatus = "passed" | "failed" | "skipped" | "open"

export const CASE_STATUSES: readonly CaseStatus[] = ["passed", "failed", "skipped", "open"]

export const CASE_STATUS_LABEL: Record<CaseStatus, string> = {
  passed: "Passed",
  failed: "Failed",
  skipped: "Skipped",
  open: "Open",
}
