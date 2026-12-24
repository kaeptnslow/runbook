import { summarizeProgress } from "./progress"

describe("summarizeProgress", () => {
  it("AC-12: 1 passed, 1 failed, 1 skipped, 3 open", () => {
    const summary = summarizeProgress({ passed: 1, failed: 1, skipped: 1, open: 3 })
    expect(summary.label).toBe("1 passed, 1 failed, 1 skipped, 3 open")
    expect(summary.total).toBe(6)
    expect(summary.segments.map((s) => [s.status, s.count])).toEqual([
      ["passed", 1],
      ["failed", 1],
      ["skipped", 1],
      ["open", 3],
    ])
    expect(summary.segments[3].percent).toBe(50)
  })

  it("EC-4: no cases gives an empty bar and 'No cases yet'", () => {
    expect(summarizeProgress({})).toEqual({ total: 0, segments: [], label: "No cases yet" })
  })

  it("leaves out empty segments but keeps all counts in the text", () => {
    const summary = summarizeProgress({ passed: 2, open: 0 })
    expect(summary.segments).toHaveLength(1)
    expect(summary.label).toBe("2 passed, 0 failed, 0 skipped, 0 open")
  })
})
