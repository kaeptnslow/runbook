import { render } from "@testing-library/react"
import { CaseRow } from "./case-row"
import { ProjectTile } from "./project-tile"

describe("Colour and recognition", () => {
  it("AC-18: a tile keeps its colour when the project is renamed and is hidden from screen readers", () => {
    const { container, rerender } = render(<ProjectTile id="web-shop" name="Web Shop" />)
    const tile = container.firstElementChild!
    const tone = [...tile.classList].find((c) => c.startsWith("bg-tone-"))
    expect(tone).toBeDefined()
    expect(tile).toHaveAttribute("data-initial", "W")
    expect(tile).toHaveAttribute("aria-hidden", "true")
    rerender(<ProjectTile id="web-shop" name="Shop" />)
    expect(tile).toHaveClass(tone!)
    expect(tile).toHaveAttribute("data-initial", "S")
  })

  it("AC-19: rating icons and the chosen button use the status colour", () => {
    const { getByRole } = render(
      <CaseRow data={{ title: "Case", status: "failed", steps: [], expected: "" }} />,
    )
    for (const status of ["passed", "failed", "skipped"]) {
      const button = getByRole("button", { name: `Mark "Case" as ${status}` })
      expect(button.querySelector("svg")).toHaveClass(`text-${status}`)
      expect(button).toHaveClass(`aria-pressed:bg-${status}-surface`)
      expect(button).toHaveAttribute("aria-pressed", String(status === "failed"))
    }
  })
})
