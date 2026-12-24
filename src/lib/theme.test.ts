import { THEME_INIT_SCRIPT, THEME_STORAGE_KEY, parseThemeChoice, resolveTheme } from "./theme"

function mockSystemDark(dark: boolean) {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: dark && query.includes("dark"),
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
}

function runInitScript() {
  new Function(THEME_INIT_SCRIPT)()
}

describe("theme choice", () => {
  it("EC-2: anything but light/dark is system", () => {
    expect(parseThemeChoice("light")).toBe("light")
    expect(parseThemeChoice("dark")).toBe("dark")
    for (const value of [null, undefined, "", "purple", "Dark", 1]) {
      expect(parseThemeChoice(value)).toBe("system")
    }
  })

  it("system follows the device, explicit choices win", () => {
    expect(resolveTheme("system", true)).toBe("dark")
    expect(resolveTheme("system", false)).toBe("light")
    expect(resolveTheme("light", true)).toBe("light")
    expect(resolveTheme("dark", false)).toBe("dark")
  })
})

describe("theme init script (runs before first paint)", () => {
  afterEach(() => {
    localStorage.clear()
    document.documentElement.className = ""
    vi.restoreAllMocks()
  })

  it("AC-7: applies a stored dark choice even when the device is light", () => {
    mockSystemDark(false)
    localStorage.setItem(THEME_STORAGE_KEY, "dark")
    runInitScript()
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    expect(document.documentElement.style.colorScheme).toBe("dark")
  })

  it("AC-6: without a choice it follows the device", () => {
    mockSystemDark(true)
    runInitScript()
    expect(document.documentElement.classList.contains("dark")).toBe(true)
  })

  it("EC-2: an invalid stored value falls back to system", () => {
    mockSystemDark(false)
    localStorage.setItem(THEME_STORAGE_KEY, "purple")
    document.documentElement.classList.add("dark")
    runInitScript()
    expect(document.documentElement.classList.contains("dark")).toBe(false)
    expect(document.documentElement.classList.contains("purple")).toBe(false)
  })

  it("EC-1: blocked storage does not throw and uses system", () => {
    mockSystemDark(true)
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("SecurityError")
    })
    expect(runInitScript).not.toThrow()
    expect(document.documentElement.classList.contains("dark")).toBe(true)
  })
})
