import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import type { CaseView } from "@/lib/cases.rules"
import type { ResultView } from "@/lib/results.rules"
import { CaseList } from "@/features/cases/case-list"
import { ResultPanel } from "./result-panel"

const refresh = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }))

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  refresh.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

const reply = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }))

const result = (over: Partial<ResultView> = {}): ResultView => ({
  id: 10,
  status: "failed",
  comment: "",
  commentRevision: 1,
  origin: "single",
  restored: false,
  createdAt: "2026-12-24T10:00:00.000Z",
  screenshots: [],
  ...over,
})

let nextId = 1
const item = (over: Partial<CaseView> = {}): CaseView => ({
  id: nextId++,
  milestoneId: 1,
  kind: "test",
  title: "Log in",
  group: "",
  preparation: "",
  steps: [],
  criterion: "",
  testAccount: "",
  key: "case-1",
  revision: 1,
  instructionsRevision: 1,
  status: "open",
  result: null,
  changed: false,
  ...over,
})

const list = (cases: CaseView[], completed = false) =>
  render(<CaseList milestoneId={1} completed={completed} cases={cases} moveTargets={[]} />)

describe("rating in the list", () => {
  it("AC-1/AC-3: shows the status at once, saves it and offers Undo", async () => {
    const c = item({ title: "Log in" })
    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 11, status: "passed" }) }))
    list([c])
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Log in" as passed' }))
    expect(screen.getByRole("button", { name: 'Mark "Log in" as passed' })).toHaveAttribute("aria-pressed", "true")
    await screen.findByRole("button", { name: "Undo" })
    expect(fetchMock).toHaveBeenCalledWith(`/api/cases/${c.id}/results`, expect.objectContaining({ body: JSON.stringify({ status: "passed" }) }))
    expect(refresh).toHaveBeenCalled()

    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 12, status: "open", restored: true }) }))
    fireEvent.click(screen.getByRole("button", { name: "Undo" }))
    await waitFor(() => expect(screen.queryByRole("button", { name: "Undo" })).not.toBeInTheDocument())
    expect(fetchMock).toHaveBeenLastCalledWith(`/api/cases/${c.id}/undo`, expect.objectContaining({ body: JSON.stringify({ resultId: 11 }) }))
  })

  it("AC-2: the same status again means Open", async () => {
    const c = item({ title: "Log in", status: "passed", result: result({ status: "passed" }) })
    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 11, status: "open" }) }))
    list([c])
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Log in" as passed' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ status: "open" })
  })

  it("EC-1: a failed save shows the old status again with Try again", async () => {
    const c = item({ title: "Log in" })
    fetchMock.mockRejectedValueOnce(new TypeError("offline"))
    list([c])
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Log in" as failed' }))
    const alert = await screen.findByRole("alert")
    expect(alert).toHaveTextContent("Could not save the status")
    expect(screen.getByRole("button", { name: 'Mark "Log in" as failed' })).toHaveAttribute("aria-pressed", "false")
    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 11, status: "failed" }) }))
    fireEvent.click(within(alert).getByRole("button", { name: "Try again" }))
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument())
  })

  it("AC-4: Failed opens the row and puts the cursor into the comment", async () => {
    const c = item({ title: "Log in" })
    const { rerender } = list([c])
    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 11, status: "failed" }) }))
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Log in" as failed' }))
    await waitFor(() => expect(screen.getByLabelText("Comment")).toHaveFocus())
    rerender(<CaseList milestoneId={1} completed={false} cases={[c]} moveTargets={[]} />)
  })

  it("AC-6/AC-15/hint: shows hints in the row", () => {
    list([
      item({ title: "A", status: "failed", result: result() }),
      item({ title: "B", status: "passed", result: result({ status: "passed", origin: "bulk" }) }),
      item({ title: "D", status: "failed", result: result({ origin: "bulk" }) }),
      item({ title: "C", changed: true, result: result({ status: "open", origin: "change" }) }),
    ])
    expect(screen.getAllByText("Add a comment so the failure can be fixed")).toHaveLength(2)
    expect(screen.getByText(/Failed together with others/)).toBeInTheDocument()
    expect(screen.getByText(/Passed together with others/)).toBeInTheDocument()
    expect(screen.getByText("Changed since last result")).toBeInTheDocument()
  })

  it("AC-17/EC-6: filters with counts; a rated case stays until the filter is chosen again", async () => {
    list([item({ title: "Open one" }), item({ title: "Bad one", status: "failed", result: result() })])
    expect(screen.getByRole("button", { name: /^All\s*2$/ })).toHaveAttribute("aria-pressed", "true")
    fireEvent.click(screen.getByRole("button", { name: /^Open\s*1$/ }))
    expect(screen.queryByRole("button", { name: /^Bad one$/ })).not.toBeInTheDocument()
    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 20, status: "passed" }) }))
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Open one" as passed' }))
    await screen.findByRole("button", { name: "Undo" })
    expect(screen.getByRole("button", { name: /^Open one$/ })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: /^Open\s*0$/ })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^Open\s*0$/ }))
    expect(screen.queryByRole("button", { name: /^Open one$/ })).not.toBeInTheDocument()
  })

  it("AC-14: the confirmation names tests and tasks apart", () => {
    list([item({ title: "T1" }), item({ title: "K1", kind: "task" }), item({ title: "Broken one", status: "failed", result: result() })])
    fireEvent.click(screen.getByRole("button", { name: "Pass open cases" }))
    const dialog = screen.getByRole("dialog")
    expect(dialog).toHaveTextContent("Pass 2 open cases?")
    expect(dialog).toHaveTextContent("Tests (1)")
    expect(dialog).toHaveTextContent("Tasks (1)")
    expect(dialog).not.toHaveTextContent("Broken one")
  })

  it.each(["passed", "skipped"] as const)("AC-4: %s closes the open row", async (status) => {
    list([item({ title: "Log in" })])
    const title = screen.getByRole("button", { name: "Log in" })
    fireEvent.click(title)
    expect(title).toHaveAttribute("aria-expanded", "true")
    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 11, status }) }))
    fireEvent.click(screen.getByRole("button", { name: `Mark "Log in" as ${status}` }))
    await waitFor(() => expect(title).toHaveAttribute("aria-expanded", "false"))
  })

  it("AC-4/EC-1: the row stays open when saving fails or the case goes back to Open", async () => {
    list([item({ title: "Log in", status: "passed", result: result({ status: "passed" }) })])
    const title = screen.getByRole("button", { name: "Log in" })
    fireEvent.click(title)
    fetchMock.mockRejectedValueOnce(new TypeError("offline"))
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Log in" as skipped' }))
    await screen.findByRole("alert")
    expect(title).toHaveAttribute("aria-expanded", "true")
    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 11, status: "open" }) }))
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Log in" as passed' }))
    await screen.findByRole("button", { name: "Undo" })
    expect(title).toHaveAttribute("aria-expanded", "true")
  })

  it("AC-21/AC-22/EC-10: rates only the ticked cases after confirming", async () => {
    const a = item({ title: "A" })
    const b = item({ title: "B", status: "failed", result: result({ id: 7 }), revision: 3 })
    const c = item({ title: "C", kind: "task", status: "passed", result: result({ id: 8, status: "passed" }) })
    list([a, b, c, item({ title: "Untouched" })])
    expect(screen.queryByRole("button", { name: "Pass selected" })).not.toBeInTheDocument()
    for (const t of ["A", "B", "C"]) fireEvent.click(screen.getByRole("checkbox", { name: `Select “${t}”` }))
    fireEvent.click(screen.getByRole("button", { name: "Pass selected" }))
    const dialog = screen.getByRole("dialog")
    expect(dialog).toHaveTextContent("Pass 2 selected cases?")
    expect(dialog).toHaveTextContent("1 case already Passed stays as it is.")
    expect(dialog).toHaveTextContent("Tests (2)")
    expect(dialog).not.toHaveTextContent("Untouched")
    expect(fetchMock).not.toHaveBeenCalled()
    fetchMock.mockReturnValueOnce(reply(200, { rated: [a.id], skipped: [b.id] }))
    fireEvent.click(within(dialog).getByRole("button", { name: "Pass 2 cases" }))
    expect(await screen.findByText("1 case passed. Left unchanged because it was changed meanwhile: B.")).toBeInTheDocument()
    expect(fetchMock.mock.calls[0][0]).toBe("/api/milestones/1/rate-selected")
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      status: "passed",
      cases: [
        { id: a.id, revision: 1, resultId: null },
        { id: b.id, revision: 3, resultId: 7 },
      ],
    })
    expect(screen.queryByText(/selected$/)).not.toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole("status")).toHaveFocus())
  })

  it("AC-21: Fail selected sends Failed; it is off when all ticked cases already failed", async () => {
    const a = item({ title: "A" })
    list([a, item({ title: "B", status: "failed", result: result() })])
    fireEvent.click(screen.getByRole("checkbox", { name: "Select “B”" }))
    expect(screen.getByRole("button", { name: "Fail selected" })).toBeDisabled()
    fireEvent.click(screen.getByRole("checkbox", { name: "Select “A”" }))
    fireEvent.click(screen.getByRole("button", { name: "Fail selected" }))
    fetchMock.mockReturnValueOnce(reply(200, { rated: [a.id], skipped: [] }))
    fireEvent.click(screen.getByRole("button", { name: "Fail 1 case" }))
    expect(await screen.findByText("1 case failed.")).toBeInTheDocument()
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).status).toBe("failed")
  })

  const typeInto = (title: string, text: string) => {
    fireEvent.click(screen.getByRole("button", { name: title }))
    fireEvent.change(screen.getByLabelText("Comment"), { target: { value: text } })
  }

  it("EC-11: a comment typed right before rating is saved first", async () => {
    const c = item({ title: "Log in", status: "failed", result: result() })
    list([c])
    typeInto("Log in", "Broken")
    fetchMock.mockReturnValueOnce(reply(200, result({ comment: "Broken", commentRevision: 2 })))
    fetchMock.mockReturnValueOnce(reply(201, { result: result({ id: 11, status: "passed" }) }))
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Log in" as passed' }))
    await screen.findByRole("button", { name: "Undo" })
    expect(fetchMock.mock.calls.map((call) => call[0])).toEqual(["/api/results/10", `/api/cases/${c.id}/results`])
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ comment: "Broken", expectedRevision: 1 })
  })

  it("EC-11: an unsaved comment stops the rating, one by one and together", async () => {
    list([item({ title: "Log in", status: "failed", result: result() })])
    typeInto("Log in", "Broken")
    fetchMock.mockRejectedValue(new TypeError("offline"))
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Log in" as passed' }))
    expect(await screen.findByText(/the comment is not saved yet/)).toBeInTheDocument()
    fireEvent.click(screen.getByRole("checkbox", { name: "Select “Log in”" }))
    fireEvent.click(screen.getByRole("button", { name: "Pass selected" }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
    await act(async () => {})
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(screen.getByLabelText("Comment")).toHaveValue("Broken")
    expect(fetchMock.mock.calls.every((call) => call[0] === "/api/results/10")).toBe(true)
  })

  it("AC-23: Select all ticks visible cases only; a filter change drops hidden ones", () => {
    list([item({ title: "Open one" }), item({ title: "Bad one", status: "failed", result: result() })])
    fireEvent.click(screen.getByRole("button", { name: /^Open\s*1$/ }))
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all" }))
    expect(screen.getByText("1 selected")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^Failed\s*1$/ }))
    expect(screen.queryByText("1 selected")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: /^All\s*2$/ }))
    expect(screen.getByRole("checkbox", { name: "Select “Open one”" })).not.toBeChecked()
  })

  it("AC-19: a completed milestone shows no rating buttons and no comment field", () => {
    list([item({ title: "Done", status: "failed", result: result({ comment: "Broken" }) })], true)
    expect(screen.queryByRole("button", { name: /as passed/ })).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Pass open cases" })).not.toBeInTheDocument()
  })
})

describe("ResultPanel", () => {
  const panel = (r: ResultView, editable = true) =>
    render(<ResultPanel caseTitle="Log in" result={r} editable={editable} focusSignal={0} onChanged={vi.fn()} />)

  it("AC-5: saves the comment shortly after typing and shows Saved", async () => {
    vi.useFakeTimers()
    fetchMock.mockReturnValueOnce(reply(200, result({ comment: "Broken", commentRevision: 2 })))
    panel(result())
    fireEvent.change(screen.getByLabelText("Comment"), { target: { value: "Broken" } })
    expect(fetchMock).not.toHaveBeenCalled()
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })
    expect(fetchMock).toHaveBeenCalledWith("/api/results/10", expect.objectContaining({ method: "PATCH", body: JSON.stringify({ comment: "Broken", expectedRevision: 1 }) }))
    expect(screen.getByText("Saved")).toBeInTheDocument()
  })

  it("EC-2: a failed save keeps the text, shows Not saved and allows a retry", async () => {
    vi.useFakeTimers()
    fetchMock.mockRejectedValueOnce(new TypeError("offline"))
    panel(result())
    fireEvent.change(screen.getByLabelText("Comment"), { target: { value: "Broken" } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })
    expect(screen.getByText(/Not saved/)).toBeInTheDocument()
    expect(screen.getByLabelText("Comment")).toHaveValue("Broken")
    fetchMock.mockReturnValueOnce(reply(200, result({ comment: "Broken", commentRevision: 2 })))
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Try again" }))
      await vi.advanceTimersByTimeAsync(10)
    })
    expect(screen.getByText("Saved")).toBeInTheDocument()
  })

  it("EC-4: a comment changed in another window offers both texts", async () => {
    vi.useFakeTimers()
    fetchMock.mockReturnValueOnce(reply(409, { error: "This comment was changed in another window.", code: "stale", current: result({ comment: "Theirs", commentRevision: 2 }) }))
    panel(result())
    fireEvent.change(screen.getByLabelText("Comment"), { target: { value: "Mine" } })
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })
    const alert = screen.getByRole("alert")
    expect(alert).toHaveTextContent("Theirs")
    expect(alert).toHaveTextContent("Mine")
    fetchMock.mockReturnValueOnce(reply(200, result({ comment: "Mine", commentRevision: 3 })))
    fireEvent.click(within(alert).getByRole("button", { name: "Keep mine" }))
    await act(async () => {
      await vi.advanceTimersByTimeAsync(900)
    })
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ comment: "Mine", expectedRevision: 2 })
  })

  it("AC-9: refuses other formats before uploading and names the reason", () => {
    panel(result())
    const file = new File(["GIF89a"], "a.gif", { type: "image/gif" })
    fireEvent.paste(screen.getByLabelText("Comment"), { clipboardData: { files: [file] } })
    expect(screen.getByRole("alert")).toHaveTextContent("Only PNG, JPEG and WebP images can be added.")
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("AC-19: read-only without comment field", () => {
    panel(result({ comment: "Broken" }), false)
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    expect(screen.getByText("Broken")).toBeInTheDocument()
  })
})

describe("hints for statuses set via MCP (PROJ-5)", () => {
  it("AC-14: shows “Ready for retest” with the note", () => {
    list([item({ title: "R", status: "open", result: result({ status: "open", origin: "mcp", comment: "Fixed the button" }) })])
    const hint = screen.getByTestId("mcp-hint")
    expect(hint).toHaveTextContent("Ready for retest:")
    expect(hint).toHaveTextContent("Fixed the button")
  })

  it("AC-15: shows “Set via MCP” with the reason", () => {
    list([item({ title: "S", status: "skipped", result: result({ status: "skipped", origin: "mcp", comment: "Feature removed" }) })])
    expect(screen.getByTestId("mcp-hint")).toHaveTextContent("Set via MCP: Feature removed")
  })

  it("AC-14: no hint once the case is rated again", () => {
    list([item({ title: "P", status: "passed", result: result({ status: "passed", origin: "single" }) })])
    expect(screen.queryByTestId("mcp-hint")).toBeNull()
  })
})
