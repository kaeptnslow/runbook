import {
  DARK_MEDIA_QUERY,
  THEME_STORAGE_KEY,
  parseThemeChoice,
  resolveTheme,
  type ThemeChoice,
} from "@/lib/theme"

/*
 * Browser-side store for the colour scheme choice. The choice lives in memory and is mirrored
 * to localStorage when the browser allows it; if not, it holds until the next reload (EC-1).
 */

let current: ThemeChoice | null = null
const listeners = new Set<() => void>()
let media: MediaQueryList | null = null

function readStored(): ThemeChoice {
  try {
    return parseThemeChoice(window.localStorage.getItem(THEME_STORAGE_KEY))
  } catch {
    return "system"
  }
}

export function getThemeChoice(): ThemeChoice {
  if (current === null) current = readStored()
  return current
}

export function getServerThemeChoice(): ThemeChoice {
  return "system"
}

function systemPrefersDark(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia(DARK_MEDIA_QUERY).matches
}

export function applyThemeChoice(choice: ThemeChoice = getThemeChoice()) {
  const resolved = resolveTheme(choice, systemPrefersDark())
  const root = document.documentElement
  root.classList.toggle("dark", resolved === "dark")
  root.style.colorScheme = resolved
}

export function setThemeChoice(next: ThemeChoice) {
  current = next
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next)
  } catch {
    // Storage blocked: keep the choice for this page view only (EC-1), no error shown.
  }
  applyThemeChoice(next)
  listeners.forEach((listener) => listener())
}

function onSystemChange() {
  if (getThemeChoice() === "system") applyThemeChoice("system")
}

export function subscribeThemeChoice(listener: () => void): () => void {
  listeners.add(listener)
  if (!media && typeof window.matchMedia === "function") {
    media = window.matchMedia(DARK_MEDIA_QUERY)
    media.addEventListener("change", onSystemChange)
    // The device may have switched between the first paint and this subscription.
    applyThemeChoice()
  }
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && media) {
      media.removeEventListener("change", onSystemChange)
      media = null
    }
  }
}

/** Test helper: forget the in-memory choice. */
export function resetThemeStoreForTests() {
  current = null
  listeners.clear()
  if (media) media.removeEventListener("change", onSystemChange)
  media = null
}
