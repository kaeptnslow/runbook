/** Colour scheme choice of the operator, kept per browser (PROJ-1, AC-6/AC-7). */
export type ThemeChoice = "system" | "light" | "dark"
export type ResolvedTheme = "light" | "dark"

export const THEME_STORAGE_KEY = "runbook-theme"
export const THEME_CHOICES: readonly ThemeChoice[] = ["system", "light", "dark"]
export const DARK_MEDIA_QUERY = "(prefers-color-scheme: dark)"

/** Anything other than "light" or "dark" — missing, empty or invalid — means "system" (EC-2). */
export function parseThemeChoice(value: unknown): ThemeChoice {
  return value === "light" || value === "dark" ? value : "system"
}

export function resolveTheme(choice: ThemeChoice, systemPrefersDark: boolean): ResolvedTheme {
  if (choice === "system") return systemPrefersDark ? "dark" : "light"
  return choice
}

/**
 * Runs in <head> before the first paint, so the stored scheme is applied without the other
 * one flashing (AC-7). Kept self-contained: it is inlined as a string.
 */
export const THEME_INIT_SCRIPT = `(function(){try{var c=null;try{c=window.localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)})}catch(e){}if(c!=="light"&&c!=="dark")c="system";var d=c==="dark"||(c==="system"&&window.matchMedia(${JSON.stringify(
  DARK_MEDIA_QUERY,
)}).matches);var r=document.documentElement;r.classList.toggle("dark",d);r.style.colorScheme=d?"dark":"light"}catch(e){}})()`
