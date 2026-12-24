import { render, screen } from "@testing-library/react"
import { ProgressBar } from "./progress-bar"

describe("ProgressBar", () => {
  it("AC-12: segments in status colours and the numbers below", () => {
    const { container } = render(<ProgressBar counts={{ passed: 1, failed: 1, skipped: 1, open: 3 }} />)
    expect(screen.getByText("1 passed, 1 failed, 1 skipped, 3 open")).toBeInTheDocument()
    const segments = [...container.querySelectorAll("[data-status]")] as HTMLElement[]
    expect(segments.map((s) => s.dataset.status)).toEqual(["passed", "failed", "skipped", "open"])
    expect(segments[0]).toHaveClass("bg-passed")
    expect(segments[3].style.flexGrow).toBe("3")
  })

  it("EC-4: empty bar and 'No cases yet'", () => {
    const { container } = render(<ProgressBar counts={{}} />)
    expect(screen.getByText("No cases yet")).toBeInTheDocument()
    expect(container.querySelectorAll("[data-status]")).toHaveLength(0)
  })
})
