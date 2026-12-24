import { fireEvent, render, screen } from "@testing-library/react"
import { CaseRow, type CaseRowData } from "./case-row"

const data: CaseRowData = {
  title: "Create a project",
  status: "open",
  preparation: "Empty database",
  steps: ["Open the start page", "Create a project"],
  expected: "The project is listed",
}

describe("CaseRow (AC-13)", () => {
  it("shows status, title and three rating buttons with descriptive names", () => {
    render(<CaseRow data={data} />)
    expect(screen.getByText("Open")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Create a project" })).toBeInTheDocument()
    for (const status of ["passed", "failed", "skipped"]) {
      expect(
        screen.getByRole("button", { name: `Mark "Create a project" as ${status}` }),
      ).toBeInTheDocument()
    }
  })

  it("toggles the details when the title is chosen", () => {
    render(<CaseRow data={data} />)
    const title = screen.getByRole("button", { name: "Create a project" })
    expect(title).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByText("The project is listed")).not.toBeInTheDocument()
    fireEvent.click(title)
    expect(title).toHaveAttribute("aria-expanded", "true")
    expect(screen.getByText("The project is listed")).toBeInTheDocument()
    expect(screen.getByText("Open the start page")).toBeInTheDocument()
    expect(screen.getByLabelText("Comment")).toBeInTheDocument()
    fireEvent.click(title)
    expect(title).toHaveAttribute("aria-expanded", "false")
  })

  it("reports the chosen rating", () => {
    const onRate = vi.fn()
    render(<CaseRow data={data} onRate={onRate} />)
    fireEvent.click(screen.getByRole("button", { name: 'Mark "Create a project" as failed' }))
    expect(onRate).toHaveBeenCalledWith("failed")
  })
})

describe("CaseRow without ratings (PROJ-3 AC-12)", () => {
  it("hides the rating buttons and shows custom slots and details", () => {
    render(
      <CaseRow
        data={data}
        ratings={false}
        leading={<input type="checkbox" aria-label="Select" />}
        trailing={<button>Edit</button>}
        details={<p>Custom details</p>}
      />,
    )
    expect(screen.queryByRole("group", { name: /Rate/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText("Select")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Edit" })).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Create a project" }))
    expect(screen.getByText("Custom details")).toBeInTheDocument()
    expect(screen.queryByLabelText("Comment")).not.toBeInTheDocument()
  })
})
