import { fireEvent, render, screen } from "@testing-library/react"
import { EmptyState, ErrorState, ListSkeleton } from "./list-states"

describe("List states (AC-14)", () => {
  it("loading shows placeholder rows", () => {
    const { container } = render(<ListSkeleton rows={4} />)
    expect(screen.getByRole("status", { name: "Loading" })).toBeInTheDocument()
    expect(container.querySelectorAll("[data-slot=skeleton-row]")).toHaveLength(4)
  })

  it("empty shows a sentence and the next step", () => {
    render(<EmptyState message="No cases yet." action={<button>Add a case</button>} />)
    expect(screen.getByText("No cases yet.")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Add a case" })).toBeInTheDocument()
  })

  it("error shows the message and 'Try again'", () => {
    const onRetry = vi.fn()
    render(<ErrorState message="Could not load." onRetry={onRetry} />)
    expect(screen.getByRole("alert")).toHaveTextContent("Could not load.")
    fireEvent.click(screen.getByRole("button", { name: "Try again" }))
    expect(onRetry).toHaveBeenCalledOnce()
  })
})
