import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import type { CaseView } from "@/lib/cases.rules"
import { CaseList } from "./case-list"
import { CaseDialog } from "./case-dialog"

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
  Promise.resolve(
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }),
  )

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

describe("CaseList", () => {
  it('AC-10: shows "No cases yet" with "Add case"', () => {
    render(<CaseList milestoneId={1} completed={false} cases={[]} moveTargets={[]} />)
    expect(screen.getByText("No cases yet")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add case" })).toBeInTheDocument()
  })

  // PROJ-3 AC-12 only applied until PROJ-4 was built; since then an open milestone shows the
  // rating buttons (PROJ-4 AC-1), a completed one does not (PROJ-4 AC-19).
  it("AC-7: groups the cases; rating buttons since PROJ-4", () => {
    render(
      <CaseList
        milestoneId={1}
        completed={false}
        moveTargets={[]}
        cases={[
          item({ title: "T", kind: "task" }),
          item({ title: "G" }),
          item({ title: "B", group: "Beta" }),
          item({ title: "A", group: "alpha" }),
        ]}
      />,
    )
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "alpha1 case",
      "Beta1 case",
      "General1 case",
      "Tasks1 case",
    ])
    expect(screen.getAllByRole("button", { name: /as passed/ })).toHaveLength(4)
  })

  it("AC-8: shows only the entries that are filled", () => {
    render(
      <CaseList
        milestoneId={1}
        completed={false}
        moveTargets={[]}
        cases={[
          item({
            title: "X",
            steps: [{ action: "Click", expected: "Opens" }],
            testAccount: "admin",
            key: "x-1",
          }),
        ]}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: "X" }))
    expect(screen.getByText("Click")).toBeInTheDocument()
    expect(screen.getByText("Opens")).toBeInTheDocument()
    expect(screen.getByText("admin")).toBeInTheDocument()
    expect(screen.getByText("x-1")).toBeInTheDocument()
    expect(screen.queryByText("Preparation")).not.toBeInTheDocument()
    expect(screen.queryByText("Criterion")).not.toBeInTheDocument()
  })

  it("AC-19: asks with the number and deletes only after confirmation", async () => {
    fetchMock.mockReturnValue(reply(200, { deleted: 2 }))
    const a = item({ title: "A" })
    const b = item({ title: "B" })
    render(<CaseList milestoneId={7} completed={false} moveTargets={[]} cases={[a, b]} />)
    fireEvent.click(screen.getByRole("checkbox", { name: "Select all" }))
    expect(screen.getByText("2 selected")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Delete" }))
    const dialog = await screen.findByRole("dialog")
    expect(within(dialog).getByText("Delete 2 cases?")).toBeInTheDocument()
    expect(within(dialog).getByText(/cannot be undone/)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete permanently" }))
    await waitFor(() => expect(refresh).toHaveBeenCalled())
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ caseIds: [a.id, b.id] })
  })

  it('EC-9: says "No other open milestone" when moving is impossible', async () => {
    render(<CaseList milestoneId={1} completed={false} moveTargets={[]} cases={[item()]} />)
    fireEvent.click(screen.getByRole("checkbox", { name: "Select “Log in”" }))
    fireEvent.click(screen.getByRole("button", { name: "Move" }))
    expect(await screen.findByText("No other open milestone")).toBeInTheDocument()
  })

  it("AC-20: a completed milestone shows cases without any way to change them", () => {
    render(<CaseList milestoneId={1} completed moveTargets={[]} cases={[item()]} />)
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Add case" })).not.toBeInTheDocument()
    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Edit/ })).not.toBeInTheDocument()
  })
})

describe("CaseDialog", () => {
  const renderCreate = (onSaved = vi.fn()) => {
    render(
      <CaseDialog
        mode={{ kind: "create", milestoneId: 3 }}
        open
        onOpenChange={() => {}}
        onSaved={onSaved}
        groups={["Login"]}
      />,
    )
    return onSaved
  }

  it("AC-1, AC-6: saves with only a title and shows the test account hint", async () => {
    fetchMock.mockReturnValue(reply(201, item()))
    const onSaved = renderCreate()
    expect(screen.getByText("Name only, never a password")).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "  Log in " } })
    fireEvent.click(screen.getByRole("button", { name: "Add case" }))
    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body).toMatchObject({ title: "Log in", kind: "test", steps: [], key: "" })
    expect(body.requestId).toMatch(/^[0-9a-f]{32}$/)
  })

  it("AC-4: shows the reason at the field and sends nothing", async () => {
    renderCreate()
    fireEvent.change(screen.getByLabelText("Step 1: action"), {
      target: { value: "x".repeat(2001) },
    })
    fireEvent.click(screen.getByRole("button", { name: "Add case" }))
    expect(await screen.findByText("Enter a title")).toBeInTheDocument()
    expect(screen.getByText("Use at most 2,000 characters")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("AC-3: adds, reorders and removes steps", () => {
    renderCreate()
    fireEvent.change(screen.getByLabelText("Step 1: action"), { target: { value: "first" } })
    fireEvent.click(screen.getByRole("button", { name: "Add step" }))
    fireEvent.change(screen.getByLabelText("Step 2: action"), { target: { value: "second" } })
    fireEvent.click(screen.getByRole("button", { name: "Move step 2 up" }))
    expect(screen.getByLabelText("Step 1: action")).toHaveValue("second")
    expect(screen.getByLabelText("Step 2: action")).toHaveValue("first")
    fireEvent.click(screen.getByRole("button", { name: "Remove step 1" }))
    expect(screen.getByLabelText("Step 1: action")).toHaveValue("first")
    expect(screen.queryByLabelText("Step 2: action")).not.toBeInTheDocument()
  })

  it("AC-13, EC-1: keeps the input on a conflict and loads the latest version on request", async () => {
    const original = item({ title: "Old", key: "k-1" })
    fetchMock.mockReturnValue(
      reply(409, {
        code: "stale",
        error: "This case was changed in another window. Load the latest version to continue.",
        current: { ...original, title: "Theirs", revision: 2 },
      }),
    )
    render(
      <CaseDialog
        mode={{ kind: "edit", item: original }}
        open
        onOpenChange={() => {}}
        onSaved={vi.fn()}
        groups={[]}
      />,
    )
    expect(screen.getByLabelText("ID")).toHaveValue("k-1")
    expect(screen.getByLabelText("ID")).toBeDisabled()
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Mine" } })
    fireEvent.click(screen.getByRole("button", { name: "Save" }))
    expect(await screen.findByText(/changed in another window/)).toBeInTheDocument()
    expect(screen.getByLabelText("Title")).toHaveValue("Mine")
    fireEvent.click(screen.getByRole("button", { name: "Load latest version" }))
    expect(screen.getByLabelText("Title")).toHaveValue("Theirs")
  })

  it("EC-8: asks before closing with unsaved input", async () => {
    const onOpenChange = vi.fn()
    render(
      <CaseDialog
        mode={{ kind: "create", milestoneId: 3 }}
        open
        onOpenChange={onOpenChange}
        onSaved={vi.fn()}
        groups={[]}
      />,
    )
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    onOpenChange.mockReset()
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "typed" } })
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }))
    expect(await screen.findByText("Discard changes?")).toBeInTheDocument()
    expect(onOpenChange).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole("button", { name: "Discard" }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })
})
