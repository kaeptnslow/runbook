/** Token names from src/app/globals.css. */
export const PROJECT_TONES = ["tone-blue", "tone-violet", "tone-cyan", "tone-magenta"] as const
export type ProjectTone = (typeof PROJECT_TONES)[number]

/** Same ID, same colour, on every page and after every restart. */
export function projectTone(projectId: string): ProjectTone {
  let hash = 0
  for (const char of projectId) hash = (hash * 31 + char.codePointAt(0)!) >>> 0
  return PROJECT_TONES[hash % PROJECT_TONES.length]
}

/** First letter or digit of the name, upper case. */
export function projectInitial(name: string): string {
  const first = name.match(/[\p{L}\p{N}]/u)?.[0] ?? "#"
  const upper = first.toUpperCase()
  // "ß" would become "SS"; the tile has room for one character.
  return [...upper].length === 1 ? upper : first
}
