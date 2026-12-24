/** Rules for the readable, fixed project ID (AC-1, AC-2, EC-7). */

export const PROJECT_ID_MIN = 2
export const PROJECT_ID_MAX = 40

const PROJECT_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

const TRANSLITERATION: Record<string, string> = {
  ä: "ae",
  ö: "oe",
  ü: "ue",
  ß: "ss",
  æ: "ae",
  ø: "oe",
  œ: "oe",
}

/** Suggests an ID from a name: "Web Shop" → "web-shop", "Prüfung" → "pruefung", "???" → "". */
export function suggestProjectId(name: string): string {
  const lowered = name.toLowerCase().replace(/[äöüßæøœ]/g, (ch) => TRANSLITERATION[ch] ?? ch)
  const ascii = lowered.normalize("NFKD").replace(/[̀-ͯ]/g, "")
  const slug = ascii.replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
  return slug.slice(0, PROJECT_ID_MAX).replace(/-+$/g, "")
}

/** Returns the reason an ID is invalid, or null when it is valid. */
export function projectIdProblem(id: string): string | null {
  if (id.length === 0) return "Enter an ID"
  if (id.length < PROJECT_ID_MIN || id.length > PROJECT_ID_MAX) {
    return `The ID must be ${PROJECT_ID_MIN} to ${PROJECT_ID_MAX} characters long`
  }
  if (!PROJECT_ID_PATTERN.test(id)) {
    return "Use only lowercase letters, digits and single hyphens, not at the start or end"
  }
  return null
}
