import { render, screen } from "@testing-library/react"
import { StatusBadge } from "./status-badge"
import { CASE_STATUSES } from "@/lib/case-status"

describe("StatusBadge (AC-11)", () => {
  it.each([
    ["passed", "Passed", "text-passed", "lucide-check"],
    ["failed", "Failed", "text-failed", "lucide-x"],
    ["skipped", "Skipped", "text-skipped", "lucide-skip-forward"],
    ["open", "Open", "text-open", "lucide-circle"],
  ] as const)("%s shows icon, word and status colour", (status, word, colour, icon) => {
    render(<StatusBadge status={status} />)
    const badge = screen.getByText(word)
    expect(badge).toHaveClass(colour, `bg-${status}-surface`)
    expect(badge.querySelector(`svg.${icon}`)).not.toBeNull()
  })

  it("covers every status", () => {
    expect(CASE_STATUSES).toEqual(["passed", "failed", "skipped", "open"])
  })
})
