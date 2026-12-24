import { act, fireEvent, render, screen } from "@testing-library/react"
import { ThemeToggle } from "./theme-toggle"
import { resetThemeStoreForTests } from "@/lib/theme-store"
import { THEME_STORAGE_KEY } from "@/lib/theme"

beforeEach(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
  resetThemeStoreForTests()
  localStorage.clear()
  document.documentElement.className = ""
})

describe("ThemeToggle", () => {
  it("AC-6: offers System, Light and Dark with System selected first", () => {
    render(<ThemeToggle />)
    expect(screen.getByRole("group", { name: "Theme" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Light" })).toHaveAttribute("aria-pressed", "false")
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "false")
  })

  it("AC-7: choosing Dark applies and stores it", () => {
    render(<ThemeToggle />)
    act(() => {
      fireEvent.click(screen.getByRole("button", { name: "Dark" }))
    })
    expect(screen.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true")
    expect(document.documentElement).toHaveClass("dark")
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark")
  })
})
