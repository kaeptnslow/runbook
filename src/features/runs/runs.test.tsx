import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import type { LatestRunView } from "@/lib/runs.rules"
import { CompleteDialog } from "@/features/projects/milestone-dialogs"
import { RunsTab } from "./runs-tab"

const refresh = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }))

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  refresh.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const reply = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }))

let nextId = 1
function makeRun(extra: Partial<LatestRunView> = {}): LatestRunView {
  return {
    id: nextId++,
    key: `k${nextId}`,
    name: "unit",
    outcome: "passed",
    passed: 12,
    failed: 0,
    skipped: 1,
    aborted: false,
    abortMessage: "",
    abortMessageTruncated: false,
    ranAt: "2026-12-24T10:00:00.000Z",
    receivedAt: "2026-12-24T10:00:01.000Z",
    durationSeconds: null,
    version: null,
    logUrl: null,
    failures: [],
    passedTests: [],
    skippedTests: [],
    olderRuns: 0,
    ...extra,
  }
}

const tab = (runs: LatestRunView[], completed = false) =>
  render(<RunsTab milestoneId={7} projectHref="/projects/shop" completed={completed} runs={runs} />)

describe("Automated tab", () => {
  it("AC-12: empty state with a hint to Connect", () => {
    tab([])
    expect(screen.getByText("No automated runs yet.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /Connect/ })).toHaveAttribute("href", "/projects/shop")
  })

  it("AC-8: one row per name with result, numbers, duration and version in the given order", () => {
    tab([
      makeRun({ name: "e2e", outcome: "failed", failed: 2, failures: [{ name: "a", message: "x", truncated: false }, { name: "b", message: "y", truncated: false }], durationSeconds: 184, version: "1.4.0" }),
      makeRun({ name: "unit" }),
    ])
    const rows = screen.getAllByRole("listitem")
    expect(rows.map((r) => r.getAttribute("data-run"))).toEqual(["e2e", "unit"])
    expect(within(rows[0]).getByText("Failed")).toBeInTheDocument()
    expect(within(rows[0]).getByText(/12 passed · 2 failed · 1 skipped/)).toBeInTheDocument()
    expect(within(rows[0]).getByText("3 min 4 s")).toBeInTheDocument()
    expect(within(rows[0]).getByText("Version 1.4.0")).toBeInTheDocument()
    expect(within(rows[1]).getByText("Passed")).toBeInTheDocument()
  })

  it("AC-9, AC-3, AC-4, EC-3: a chosen row opens failures, shortened marker, listed tests and the log link", () => {
    tab([
      makeRun({
        name: "e2e",
        outcome: "failed",
        failed: 250,
        failures: [{ name: "checkout works", message: "Expected 200, got 500", truncated: true }],
        passedTests: [{ name: "login works", message: "", truncated: false }],
        logUrl: "https://ci.example.com/run/1",
      }),
    ])
    expect(screen.queryByText("checkout works")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /e2e/ }))
    expect(screen.getByText("checkout works")).toBeInTheDocument()
    expect(screen.getByText("Expected 200, got 500")).toBeInTheDocument()
    expect(screen.getByText(/1 of 250 failures shown/)).toBeInTheDocument()
    expect(screen.getByText("Message shortened to 5,000 characters.")).toBeInTheDocument()
    expect(screen.getByRole("link", { name: /ci\.example\.com/ })).toHaveAttribute("href", "https://ci.example.com/run/1")
    fireEvent.click(screen.getByRole("button", { name: /Passed tests \(1\)/ }))
    expect(screen.getByText("login works")).toBeInTheDocument()
  })

  it("AC-6: an aborted run shows Did not finish with its message", () => {
    tab([makeRun({ name: "build", outcome: "aborted", aborted: true, abortMessage: "Compilation failed", passed: 0, skipped: 0 })])
    expect(screen.getAllByText("Did not finish").length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole("button", { name: /build/ }))
    expect(screen.getByText("Compilation failed")).toBeInTheDocument()
  })

  it("EC-5: HTML and javascript: links stay plain text", () => {
    tab([
      makeRun({
        name: "<img src=x onerror=alert(1)>",
        outcome: "failed",
        failed: 1,
        failures: [{ name: "<b>x</b>", message: "<script>alert(1)</script> javascript:alert(1)", truncated: false }],
        logUrl: "javascript:alert(1)",
      }),
    ])
    fireEvent.click(screen.getByRole("button", { name: /onerror/ }))
    expect(screen.getByText("<b>x</b>")).toBeInTheDocument()
    expect(document.querySelector("img, script, b")).toBeNull()
    expect(screen.queryByRole("link")).toBeNull()
    expect(screen.getByText("javascript:alert(1)")).toBeInTheDocument()
  })

  it("AC-10: History lists older runs newest first", async () => {
    const current = makeRun({ name: "e2e", olderRuns: 1 })
    const older = makeRun({ name: "e2e", outcome: "failed", failed: 1, failures: [{ name: "old failure", message: "m", truncated: false }], ranAt: "2026-12-20T10:00:00.000Z" })
    fetchMock.mockReturnValueOnce(reply(200, { runs: [current, older] }))
    tab([current])
    fireEvent.click(screen.getByRole("button", { name: /e2e/ }))
    fireEvent.click(screen.getByRole("button", { name: "History (1)" }))
    const list = await screen.findByRole("list", { name: "Older runs, newest first" })
    expect(fetchMock.mock.calls[0][0]).toBe("/api/milestones/7/runs?name=e2e")
    expect(within(list).getAllByRole("listitem")).toHaveLength(1)
    fireEvent.click(within(list).getByRole("button"))
    expect(within(list).getByText("old failure")).toBeInTheDocument()
  })

  it("AC-15: Delete asks first, then deletes and refreshes", async () => {
    const run = makeRun({ name: "e2e" })
    fetchMock.mockReturnValueOnce(reply(200, { deleted: true }))
    tab([run])
    fireEvent.click(screen.getByRole("button", { name: /e2e/ }))
    fireEvent.click(screen.getByRole("button", { name: "Delete" }))
    expect(fetchMock).not.toHaveBeenCalled()
    expect(screen.getByText(/permanently deletes this run/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Delete permanently" }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0][0]).toBe(`/api/runs/${run.id}`)
    expect(fetchMock.mock.calls[0][1].method).toBe("DELETE")
  })

  it("AC-16: a completed milestone offers no Delete", () => {
    tab([makeRun({ name: "e2e" })], true)
    fireEvent.click(screen.getByRole("button", { name: /e2e/ }))
    expect(screen.queryByRole("button", { name: "Delete" })).toBeNull()
  })
})

describe("Complete question (AC-13)", () => {
  it("names the failed runs even without open cases", () => {
    render(
      <CompleteDialog
        milestoneName="v1"
        counts={{ open: 0, failed: 0 }}
        failingRuns={[{ name: "e2e", outcome: "failed", failed: 2 }, { name: "build", outcome: "aborted", failed: 0 }]}
        notice={null}
        open
        onOpenChange={() => {}}
        onConfirm={() => {}}
        pending={false}
        failure={null}
      />,
    )
    expect(screen.getByText(/newest automated run failed for 2 names/)).toBeInTheDocument()
    expect(screen.queryByText(/still open/)).toBeNull()
    const list = screen.getByRole("list", { name: "Failed automated runs" })
    expect(within(list).getByText("e2e")).toBeInTheDocument()
    expect(within(list).getByText("2 failed tests")).toBeInTheDocument()
    expect(within(list).getByText("Did not finish")).toBeInTheDocument()
  })
})
