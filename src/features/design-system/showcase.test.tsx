import { render, screen, within } from "@testing-library/react"
import { ShowcasePanel } from "./showcase"

describe("Design system showcase", () => {
  it("AC-9: each panel fixes its own scheme", () => {
    render(
      <>
        <ShowcasePanel scheme="light" />
        <ShowcasePanel scheme="dark" />
      </>,
    )
    expect(screen.getByRole("region", { name: "Light" })).toHaveClass("light")
    expect(screen.getByRole("region", { name: "Dark" })).toHaveClass("dark")
  })

  it("AC-8/AC-10: shows tokens and all building blocks with their states", () => {
    render(<ShowcasePanel scheme="light" />)
    const panel = within(screen.getByRole("region", { name: "Light" }))
    for (const heading of ["Colors", "Typography", "Spacing and radius", "Components", "Status", "Progress", "Case row", "List states"]) {
      expect(panel.getAllByRole("heading", { name: heading }).length).toBeGreaterThan(0)
    }
    for (const token of ["background", "primary", "ring", "destructive", "input"]) {
      expect(panel.getByText(token)).toBeInTheDocument()
    }
    expect(panel.getAllByRole("button", { name: "Primary" })).toHaveLength(2)
    expect(panel.getAllByRole("button", { name: "Delete" })[1]).toBeDisabled()
    expect(panel.getByLabelText("Input (disabled)")).toBeDisabled()
    expect(panel.getByLabelText("Input (error)")).toHaveAttribute("aria-invalid", "true")
    expect(panel.getByLabelText("Textarea (error)")).toHaveAttribute("aria-invalid", "true")
    expect(panel.getByRole("tab", { name: "Archive" })).toHaveAttribute("aria-disabled", "true")
    expect(panel.getAllByRole("button", { name: "Open dialog" })).toHaveLength(2)
    expect(panel.getAllByRole("button", { name: "Actions" })).toHaveLength(2)
    expect(panel.getAllByRole("alert").length).toBeGreaterThanOrEqual(2)
    expect(panel.getByText("1 passed, 1 failed, 1 skipped, 3 open")).toBeInTheDocument()
    expect(panel.getByText("No cases yet")).toBeInTheDocument()
    expect(panel.getByRole("button", { name: "Try again" })).toBeInTheDocument()
  })
})
