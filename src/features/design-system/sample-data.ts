import type { CaseRowData } from "@/components/case-row"

/** Sample data for the design-system page only — no real cases (PROJ-3/PROJ-4). */
export const SAMPLE_CASES: CaseRowData[] = [
  {
    title: "Create a project and copy its ID",
    status: "open",
    preparation: "Start with an empty database.",
    steps: ["Open the start page.", "Create a project named “Demo”.", "Copy the project ID."],
    expected: "The ID is in the clipboard and the project appears in the list.",
  },
  {
    title:
      "Long title check: a manual case whose title is deliberately very long so that it has to wrap on a narrow phone screen without hiding the status or the rating buttons next to it on any screen sizes, ok",
    status: "failed",
    steps: ["Open the milestone on a phone.", "Look at the case list."],
    expected: "The title wraps onto several lines.",
  },
]

export const SAMPLE_PROGRESS = { passed: 1, failed: 1, skipped: 1, open: 3 }
