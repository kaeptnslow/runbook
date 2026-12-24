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
  // Control, format (e.g. zero-width space, direction overrides) and line/paragraph separators.
  // The zero-width joiner stays allowed, it is part of many emoji.
  if (/(?!\u200d)[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(name)) {
    return "Line breaks, control and invisible characters are not allowed"
  }
  return null
}

/** Key for "the same name in another spelling": "Beta" and "BETA" collide (AC-7). */
export function nameKey(name: string): string {
  // Upper then lower case folds special cases too: "Straße" and "STRASSE" collide.
  return normalizeName(name).toLocaleUpperCase("en").toLocaleLowerCase("en")
}
