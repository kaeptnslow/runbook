import {
  checkRun,
  failuresShownText,
  formatDuration,
  isHttpUrl,
  parseRunTime,
  runOutcome,
  sortLatestRuns,
  truncateMessage,
  type RunInput,
} from "./runs.rules"

const NOW = new Date("2026-12-24T12:00:00.000Z")
const base: RunInput = { name: "e2e", key: "ci-1", passed: 10, failed: 0, skipped: 1 }
const fail = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `t${i}`, message: `boom ${i}` }))

function refused(input: RunInput) {
  const r = checkRun(input, NOW)
  if (r.ok) throw new Error("expected a refusal")
  expect(r.error).toMatch(/Nothing was saved\.$/)
  return r.error
}

describe("checkRun", () => {
  it("accepts a run with name, key and numbers; time defaults to now (AC-1)", () => {
    const r = checkRun(base, NOW)
    expect(r).toMatchObject({ ok: true, run: { name: "e2e", key: "ci-1", passed: 10, ranAt: NOW.toISOString(), version: null } })
  })

  it("checks name and key length (AC-1)", () => {
    expect(refused({ ...base, name: "" })).toMatch(/^name: Enter a name/)
    expect(refused({ ...base, name: "x".repeat(81) })).toMatch(/80 characters/)
    expect(checkRun({ ...base, name: "x".repeat(80) }, NOW).ok).toBe(true)
    expect(refused({ ...base, key: "  " })).toMatch(/^key:/)
    expect(refused({ ...base, key: "k".repeat(101) })).toMatch(/100 characters/)
    expect(checkRun({ ...base, key: "k".repeat(100) }, NOW).ok).toBe(true)
  })

  it("requires the numbers unless aborted and rejects invalid numbers", () => {
    expect(refused({ name: "e2e", key: "k", passed: 1, failed: 0 })).toMatch(/skipped is required/)
    expect(refused({ ...base, passed: -1 })).toMatch(/whole number/)
    expect(refused({ ...base, passed: 1.5 })).toMatch(/whole number/)
  })

  it("needs exactly one failure entry with name and message per failed test (AC-2)", () => {
    expect(refused({ ...base, failed: 2, failures: fail(1) })).toMatch(/failed is 2, but 1 failures were described/)
    expect(refused({ ...base, failed: 1, failures: fail(2) })).toMatch(/failed is 1, but 2/)
    expect(refused({ ...base, failed: 0, failures: fail(1) })).toMatch(/failed is 0/)
    expect(refused({ ...base, failed: 1, failures: [{ name: "a", message: " " }] })).toMatch(/needs a message/)
    expect(refused({ ...base, failed: 1, failures: [{ name: "", message: "x" }] })).toMatch(/needs a name/)
    const r = checkRun({ ...base, failed: 2, failures: fail(2) }, NOW)
    expect(r.ok && r.run.tests.map((t) => t.status)).toEqual(["failed", "failed"])
  })

  it("accepts 100 details for more than 100 failures and keeps at most 100 (AC-3)", () => {
    const r = checkRun({ ...base, failed: 250, failures: fail(100) }, NOW)
    expect(r.ok && r.run.tests).toHaveLength(100)
    const all = checkRun({ ...base, failed: 250, failures: fail(250) }, NOW)
    expect(all.ok && all.run.tests).toHaveLength(100)
    expect(refused({ ...base, failed: 250, failures: fail(99) })).toMatch(/at least 100/)
    const broken = [...fail(100), { name: "t100", message: "" }]
    expect(refused({ ...base, failed: 250, failures: broken })).toMatch(/failures\[100\].*needs a message/)
  })

  it("keeps listed passed and skipped tests, not more than their number (AC-4)", () => {
    const r = checkRun({ ...base, passedTests: [{ name: "a" }, { name: "b" }], skippedTests: [{ name: "c", message: "flaky" }] }, NOW)
    expect(r.ok && r.run.tests.map((t) => `${t.status}:${t.name}:${t.message}`)).toEqual(["passed:a:", "passed:b:", "skipped:c:flaky"])
    expect(refused({ ...base, skipped: 1, skippedTests: [{ name: "a" }, { name: "b" }] })).toMatch(/skippedTests lists 2/)
  })

  it("accepts an aborted run with a message and rejects an empty finished run (AC-6)", () => {
    const r = checkRun({ name: "e2e", key: "k", aborted: true, abortMessage: "Build failed" }, NOW)
    expect(r).toMatchObject({ ok: true, run: { aborted: true, abortMessage: "Build failed", passed: 0 } })
    expect(refused({ name: "e2e", key: "k", aborted: true })).toMatch(/abortMessage is required/)
    expect(refused({ ...base, passed: 0, failed: 0, skipped: 0 })).toMatch(/without a single test/)
    expect(refused({ ...base, abortMessage: "x" })).toMatch(/only for aborted runs/)
  })

  it("shortens long messages and marks them (EC-3)", () => {
    const long = "ä".repeat(6000)
    const r = checkRun({ ...base, failed: 1, failures: [{ name: "a", message: long }] }, NOW)
    expect(r.ok && [...r.run.tests[0].message].length).toBe(5000)
    expect(r.ok && r.run.tests[0].truncated).toBe(true)
    expect(truncateMessage("short")).toEqual({ text: "short", truncated: false })
  })

  it("rejects invalid times and times more than 5 minutes ahead (EC-8)", () => {
    expect(refused({ ...base, ranAt: "yesterday" })).toMatch(/not a valid time/)
    expect(refused({ ...base, ranAt: "2026-02-30T10:00:00Z" })).toMatch(/not a valid time/)
    expect(refused({ ...base, ranAt: "2026-12-24T10:00:00" })).toMatch(/not a valid time/)
    expect(refused({ ...base, ranAt: "2026-12-24T12:05:01Z" })).toMatch(/5 minutes in the future/)
    const ok = checkRun({ ...base, ranAt: "2026-12-24T13:04:00+01:00" }, NOW)
    expect(ok.ok && ok.run.ranAt).toBe("2026-12-24T12:04:00.000Z")
  })
})

describe("helpers", () => {
  it("derives the outcome; aborted and failed never count as passed", () => {
    expect(runOutcome({ aborted: false, failed: 0 })).toBe("passed")
    expect(runOutcome({ aborted: false, failed: 1 })).toBe("failed")
    expect(runOutcome({ aborted: true, failed: 0 })).toBe("aborted")
  })

  it("puts failing names first, then alphabetical (AC-8)", () => {
    const sorted = sortLatestRuns([
      { name: "unit", outcome: "passed" as const },
      { name: "build", outcome: "aborted" as const },
      { name: "API", outcome: "passed" as const },
      { name: "e2e", outcome: "failed" as const },
    ])
    expect(sorted.map((r) => r.name)).toEqual(["build", "e2e", "API", "unit"])
  })

  it("links only http and https addresses (EC-5)", () => {
    expect(isHttpUrl("https://ci.example.com/run/1")).toBe(true)
    expect(isHttpUrl("http://ci.example.com")).toBe(true)
    expect(isHttpUrl("javascript:alert(1)")).toBe(false)
    expect(isHttpUrl("JaVaScRiPt:alert(1)")).toBe(false)
    expect(isHttpUrl("data:text/html,x")).toBe(false)
    expect(isHttpUrl("ftp://x")).toBe(false)
  })

  it("names how many failures are shown (AC-3)", () => {
    expect(failuresShownText({ failed: 250, failures: new Array(100) })).toBe("100 of 250 failures shown")
    expect(failuresShownText({ failed: 2, failures: new Array(2) })).toBeNull()
  })

  it("formats durations and times", () => {
    expect(formatDuration(0.85)).toBe("850 ms")
    expect(formatDuration(12.34)).toBe("12.3 s")
    expect(formatDuration(184)).toBe("3 min 4 s")
    expect(formatDuration(3720)).toBe("1 h 2 min")
    expect(parseRunTime("2026-12-24T10:00Z")?.toISOString()).toBe("2026-12-24T10:00:00.000Z")
  })
})
