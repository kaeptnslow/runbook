/** Rules for project and milestone names (AC-2, AC-6, AC-7). */

export const NAME_MAX = 80

/** Characters, not UTF-16 units, so "ä" or an emoji count once. */
export function nameLength(name: string): number {
  return [...name].length
}

export function normalizeName(name: string): string {
  return name.normalize("NFC").trim()
}

/** Returns the reason a (normalized) name is invalid, or null when it is valid. */
export function nameProblem(name: string): string | null {
  if (name.length === 0) return "Enter a name"
  if (nameLength(name) > NAME_MAX) return `Use at most ${NAME_MAX} characters`
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f]/.test(name)) return "Line breaks and control characters are not allowed"
  return null
}

/** Key for "the same name in another spelling": "Beta" and "BETA" collide (AC-7). */
export function nameKey(name: string): string {
  return normalizeName(name).toLocaleLowerCase("en")
}
