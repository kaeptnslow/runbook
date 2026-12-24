import { THEME_STORAGE_KEY } from "./theme"
import {
  getThemeChoice,
  resetThemeStoreForTests,
  setThemeChoice,
  subscribeThemeChoice,
} from "./theme-store"

let systemDark = false
let changeHandler: (() => void) | null = null

beforeEach(() => {
  systemDark = false
  changeHandler = null
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    get matches() {
      return systemDark
    },
    media: query,
    addEventListener: (_: string, handler: () => void) => {
      changeHandler = handler
    },
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
  resetThemeStoreForTests()
  localStorage.clear()
  document.documentElement.className = ""
})

afterEach(() => vi.restoreAllMocks())

describe("theme store", () => {
  it("AC-6: starts at system", () => {
    expect(getThemeChoice()).toBe("system")
  })

  it("AC-7: stores the choice and applies it", () => {
    setThemeChoice("dark")
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark")
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    resetThemeStoreForTests()
    expect(getThemeChoice()).toBe("dark")
  })

  it("EC-2: an invalid stored value reads as system", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "sepia")
    expect(getThemeChoice()).toBe("system")
  })

  it("EC-1: blocked storage keeps the choice in memory, then falls back to system", () => {
    vi.spyOn(Object.getPrototypeOf(window.localStorage), "setItem").mockImplementation(() => {
      throw new Error("QuotaExceeded")
    })
    vi.spyOn(Object.getPrototypeOf(window.localStorage), "getItem").mockImplementation(() => {
      throw new Error("SecurityError")
    })
    expect(() => setThemeChoice("dark")).not.toThrow()
    expect(getThemeChoice()).toBe("dark")
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    resetThemeStoreForTests() // = reload
    expect(getThemeChoice()).toBe("system")
  })

  it("AC-6: on system, follows the device while the page is open", () => {
    const listener = vi.fn()
    const unsubscribe = subscribeThemeChoice(listener)
    systemDark = true
    changeHandler?.()
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    systemDark = false
    changeHandler?.()
    expect(document.documentElement.classList.contains("dark")).toBe(false)
    unsubscribe()
  })

  it("AC-6: catches a device switch that happened before subscribing", () => {
    systemDark = true
    const unsubscribe = subscribeThemeChoice(() => {})
    expect(document.documentElement.classList.contains("dark")).toBe(true)
    unsubscribe()
  })

  it("an explicit choice ignores device changes and notifies subscribers", () => {
    const listener = vi.fn()
    subscribeThemeChoice(listener)
    setThemeChoice("light")
    expect(listener).toHaveBeenCalledTimes(1)
    systemDark = true
    changeHandler?.()
    expect(document.documentElement.classList.contains("dark")).toBe(false)
  })
})
