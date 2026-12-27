/*
 * Automatic design-system checks (PROJ-1): fixed colour values (AC-2), contrast (AC-4) and
 * agreement with docs/design-system.md (AC-3). Used by src/test/design-system.checks.test.ts.
 */
import { readdirSync, readFileSync, statSync } from "node:fs"
import { join, relative } from "node:path"
import { contrastRatio } from "@/lib/contrast"

export type Mode = "light" | "dark"
export type TokenSet = Record<string, string>

/* ---------- Tokens from the central stylesheet ---------- */

function parseBlock(css: string, selector: RegExp): TokenSet {
  const match = selector.exec(css)
  if (!match) throw new Error(`Token block ${selector} not found in the central stylesheet`)
  const start = match.index + match[0].length
  const body = css.slice(start, css.indexOf("}", start))
  const tokens: TokenSet = {}
  for (const [, name, value] of body.matchAll(/--([\w-]+)\s*:\s*([^;]+);/g)) tokens[name] = value.trim()
  return tokens
}

function resolveVars(tokens: TokenSet): TokenSet {
  const resolved: TokenSet = {}
  const lookup = (name: string, depth = 0): string => {
    const value = tokens[name]
    if (value === undefined || depth > 10) return value
    const ref = /^var\(--([\w-]+)\)$/.exec(value)
    return ref ? lookup(ref[1], depth + 1) : value
  }
  for (const name of Object.keys(tokens)) resolved[name] = lookup(name)
  return resolved
}

/** Light = `:root, .light { … }`, dark = light overridden by `.dark { … }`. */
export function parseThemeTokens(css: string): Record<Mode, TokenSet> {
  const light = parseBlock(css, /:root\s*,\s*\.light\s*\{/)
  const dark = { ...light, ...parseBlock(css, /(?:^|\n)\.dark\s*\{/) }
  return { light: resolveVars(light), dark: resolveVars(dark) }
}

/* ---------- Tokens from docs/design-system.md ---------- */

export function parseDocTokens(markdown: string): Record<Mode, TokenSet> {
  const result: Record<Mode, TokenSet> = { light: {}, dark: {} }
  for (const line of markdown.split("\n")) {
    if (!line.startsWith("|")) continue
    const cells = line.split("|").slice(1, -1).map((c) => c.trim())
    const hexes = (cell: string) => [...cell.matchAll(/`(#[0-9a-fA-F]{6})`/g)].map((m) => m[1])
    if (cells.length === 4) {
      // | `name`, `name` | purpose | `#light` | `#dark` |
      const names = [...cells[0].matchAll(/`([\w-]+)`/g)].map((m) => m[1])
      const [light] = hexes(cells[2])
      const [dark] = hexes(cells[3])
      if (!names.length || !light || !dark) continue
      for (const name of names) {
        result.light[name] = light
        result.dark[name] = dark
      }
    } else if (cells.length === 5) {
      // | Status | `name` | symbol | `#text` / `#surface` | `#text` / `#surface` |
      const name = /`([\w-]+)`/.exec(cells[1])?.[1]
      const light = hexes(cells[3])
      const dark = hexes(cells[4])
      if (!name || light.length !== 2 || dark.length !== 2) continue
      result.light[name] = light[0]
      result.light[`${name}-surface`] = light[1]
      result.dark[name] = dark[0]
      result.dark[`${name}-surface`] = dark[1]
    }
  }
  return result
}

export type TokenMismatch = { mode: Mode; token: string; doc: string; css: string | undefined }

export function compareWithDoc(
  css: Record<Mode, TokenSet>,
  doc: Record<Mode, TokenSet>,
): TokenMismatch[] {
  const mismatches: TokenMismatch[] = []
  for (const mode of ["light", "dark"] as const) {
    for (const [token, value] of Object.entries(doc[mode])) {
      const actual = css[mode][token]
      if (actual?.toUpperCase() !== value.toUpperCase())
        mismatches.push({ mode, token, doc: value, css: actual })
    }
  }
  return mismatches
}

/* ---------- Contrast ---------- */

export type ContrastPair = { fg: string; bg: string; min: number }

const TEXT = 4.5
const BORDER = 3

/** Every text colour on the backgrounds it is meant for, plus field and focus borders. */
export const CONTRAST_PAIRS: ContrastPair[] = [
  ...["background", "card", "muted", "accent"].map((bg) => ({ fg: "foreground", bg, min: TEXT })),
  ...["background", "card", "muted"].map((bg) => ({ fg: "muted-foreground", bg, min: TEXT })),
  ...["background", "card", "accent"].map((bg) => ({ fg: "primary", bg, min: TEXT })),
  ...["primary", "primary-hover", "primary-active", "destructive"].map((bg) => ({
    fg: "primary-foreground",
    bg,
    min: TEXT,
  })),
  ...["background", "card"].map((bg) => ({ fg: "destructive", bg, min: TEXT })),
  ...["passed", "failed", "skipped", "open"].flatMap((status) =>
    [`${status}-surface`, "background", "card"].map((bg) => ({ fg: status, bg, min: TEXT })),
  ),
  ...["background", "card"].map((bg) => ({ fg: "input", bg, min: BORDER })),
  ...["background", "card"].map((bg) => ({ fg: "ring", bg, min: BORDER })),
  ...["sidebar-foreground", "sidebar-muted"].flatMap((fg) =>
    ["sidebar", "sidebar-accent"].map((bg) => ({ fg, bg, min: TEXT })),
  ),
  ...["sidebar", "sidebar-accent"].map((bg) => ({ fg: "sidebar-ring", bg, min: BORDER })),
  ...["tone-blue", "tone-violet", "tone-cyan", "tone-magenta"].map((bg) => ({
    fg: "primary-foreground",
    bg,
    min: TEXT,
  })),
]

export type ContrastFailure = ContrastPair & { mode: Mode; ratio: number }

export function checkContrast(
  tokens: Record<Mode, TokenSet>,
  pairs: ContrastPair[] = CONTRAST_PAIRS,
): ContrastFailure[] {
  const failures: ContrastFailure[] = []
  for (const mode of ["light", "dark"] as const) {
    for (const pair of pairs) {
      const fg = tokens[mode][pair.fg]
      const bg = tokens[mode][pair.bg]
      if (!fg || !bg) throw new Error(`Missing token for ${pair.fg} on ${pair.bg} (${mode})`)
      const ratio = contrastRatio(fg, bg)
      if (ratio < pair.min) failures.push({ ...pair, mode, ratio })
    }
  }
  return failures
}

export function formatContrastFailure(f: ContrastFailure): string {
  return `${f.fg} on ${f.bg} (${f.mode}): ${f.ratio.toFixed(2)}:1, needs ${f.min}:1`
}

/* ---------- Fixed colour values ---------- */

const PALETTE =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose"
const UTILITY =
  "bg|text|border|border-[trblxyse]|ring|ring-offset|outline|fill|stroke|from|via|to|shadow|decoration|accent|caret|divide|placeholder"

/** CSS named colours (CSS Color Module Level 4), without transparent/currentcolor/inherit. */
const NAMED_COLORS =
  "aliceblue|antiquewhite|aqua|aquamarine|azure|beige|bisque|black|blanchedalmond|blue|blueviolet|brown|burlywood|cadetblue|chartreuse|chocolate|coral|cornflowerblue|cornsilk|crimson|cyan|darkblue|darkcyan|darkgoldenrod|darkgray|darkgreen|darkgrey|darkkhaki|darkmagenta|darkolivegreen|darkorange|darkorchid|darkred|darksalmon|darkseagreen|darkslateblue|darkslategray|darkslategrey|darkturquoise|darkviolet|deeppink|deepskyblue|dimgray|dimgrey|dodgerblue|firebrick|floralwhite|forestgreen|fuchsia|gainsboro|ghostwhite|gold|goldenrod|gray|green|greenyellow|grey|honeydew|hotpink|indianred|indigo|ivory|khaki|lavender|lavenderblush|lawngreen|lemonchiffon|lightblue|lightcoral|lightcyan|lightgoldenrodyellow|lightgray|lightgreen|lightgrey|lightpink|lightsalmon|lightseagreen|lightskyblue|lightslategray|lightslategrey|lightsteelblue|lightyellow|lime|limegreen|linen|magenta|maroon|mediumaquamarine|mediumblue|mediumorchid|mediumpurple|mediumseagreen|mediumslateblue|mediumspringgreen|mediumturquoise|mediumvioletred|midnightblue|mintcream|mistyrose|moccasin|navajowhite|navy|oldlace|olive|olivedrab|orange|orangered|orchid|palegoldenrod|palegreen|paleturquoise|palevioletred|papayawhip|peachpuff|peru|pink|plum|powderblue|purple|rebeccapurple|red|rosybrown|royalblue|saddlebrown|salmon|sandybrown|seagreen|seashell|sienna|silver|skyblue|slateblue|slategray|slategrey|snow|springgreen|steelblue|tan|teal|thistle|tomato|turquoise|violet|wheat|white|whitesmoke|yellow|yellowgreen"

const COLOR_PATTERNS: RegExp[] = [
  /#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g,
  /\b(?:rgba?|hsla?|hwb|oklch|oklab|lab|lch|color)\(/g,
  new RegExp(`(?<![\\w-])(?:${UTILITY})-(?:black|white|(?:${PALETTE})-\\d{2,3})(?![\\w-])`, "g"),
  // Tailwind arbitrary values: text-[red], bg-[color:tomato]
  new RegExp(`\\[(?:color:)?(?:${NAMED_COLORS})\\]`, "gi"),
  // Named colour as a quoted value or CSS declaration: { color: "red" }, fill="white", color: red;
  new RegExp(`(?:["'\`](?:${NAMED_COLORS})["'\`]|(?<!\\[)(?:color|background|fill|stroke|border(?:-[a-z]+)?)\\s*:\\s*(?:${NAMED_COLORS})\\b)`, "gi"),
]

export type ColorFinding = { file: string; line: number; match: string }

export function findFixedColors(file: string, source: string): ColorFinding[] {
  const findings: ColorFinding[] = []
  source.split("\n").forEach((text, index) => {
    for (const pattern of COLOR_PATTERNS) {
      for (const m of text.matchAll(pattern)) findings.push({ file, line: index + 1, match: m[0] })
    }
  })
  return findings
}

/** The central stylesheet is the only place allowed to hold colour values. */
export const CENTRAL_STYLESHEET = "src/app/globals.css"

const SCANNED = /\.(tsx?|jsx?|mjs|css)$/
const SKIPPED = /(\.test\.|\.spec\.)|^src\/test\//

export function listSourceFiles(root: string, dir = "src"): string[] {
  const files: string[] = []
  for (const entry of readdirSync(join(root, dir))) {
    const path = join(dir, entry)
    if (statSync(join(root, path)).isDirectory()) files.push(...listSourceFiles(root, path))
    else if (SCANNED.test(entry)) files.push(path.split("\\").join("/"))
  }
  return files
}

export function scanProject(root: string): ColorFinding[] {
  return listSourceFiles(root)
    .filter((file) => file !== CENTRAL_STYLESHEET && !SKIPPED.test(file))
    .flatMap((file) => findFixedColors(relative(root, join(root, file)), readFileSync(join(root, file), "utf8")))
}

/*
 * Contrast is only guaranteed for the tokens themselves (AC-4). Text colours and field/focus
 * borders with reduced opacity would bypass the contrast check, so they are not allowed.
 */
const TRANSLUCENT_CONTRAST_COLOR =
  /(?<![\w-])(?:text-[a-z-]+|border-(?:input|ring|destructive)|ring-ring|outline-(?:ring|input))\/\d+(?![\w-])/g

export type TranslucentFinding = { file: string; line: number; match: string }

export function findTranslucentContrastColors(file: string, source: string): TranslucentFinding[] {
  const findings: TranslucentFinding[] = []
  source.split("\n").forEach((text, index) => {
    for (const m of text.matchAll(TRANSLUCENT_CONTRAST_COLOR))
      findings.push({ file, line: index + 1, match: m[0] })
  })
  return findings
}

export function scanTranslucentContrastColors(root: string): TranslucentFinding[] {
  return listSourceFiles(root)
    .filter((file) => file.endsWith(".tsx") && !SKIPPED.test(file))
    .flatMap((file) => findTranslucentContrastColors(file, readFileSync(join(root, file), "utf8")))
}

export function formatTranslucentFinding(f: TranslucentFinding): string {
  return `${f.file}:${f.line} uses "${f.match}" — text and field/focus borders need the full token so their contrast is checked`
}

export function formatColorFinding(f: ColorFinding): string {
  return `${f.file}:${f.line} uses the fixed colour "${f.match}" — use a design token instead`
}
