/** Rules for manual test cases (PROJ-3): limits, normalization, grouping, change detection, links. */

import type { CaseStatus } from "./case-status"
import type { ResultView } from "./results.rules"

export const CASE_LIMITS = {
  title: 200,
  group: 60,
  key: 100,
  testAccount: 100,
  criterion: 200,
  preparation: 5000,
  step: 2000,
  steps: 50,
} as const

export type CaseKind = "test" | "task"
export const CASE_KINDS: readonly CaseKind[] = ["test", "task"]

export type CaseStep = { action: string; expected: string }

/** What the operator enters. The key is only set when a case is created (AC-5, AC-13). */
export type CaseInput = {
  kind: CaseKind
  title: string
  group: string
  preparation: string
  steps: CaseStep[]
  criterion: string
  testAccount: string
}

/**
 * One case as the list shows it. The status is that of the newest result, "open" without one
 * (PROJ-4); `changed` marks a case that is open again because its instructions changed.
 */
export type CaseView = CaseInput & {
  id: number
  milestoneId: number
  key: string
  revision: number
  instructionsRevision: number
  status: CaseStatus
  result: ResultView | null
  changed: boolean
}

export const GENERAL_GROUP = "General"
export const TASKS_SECTION = "Tasks"
export const TEST_ACCOUNT_HINT = "Name only, never a password"

/** Characters, not UTF-16 units, so "ä" or an emoji count once. */
export const charCount = (value: string) => [...value].length

/** Single-line fields: no surrounding spaces. */
export function normalizeLine(value: string): string {
  return value.normalize("NFC").trim()
}

/** Multi-line fields: unified line breaks, no surrounding blank space. */
export function normalizeText(value: string): string {
  return value.normalize("NFC").replace(/\r\n?/g, "\n").trim()
}

/** Steps without action and expected result are dropped. */
export function normalizeSteps(steps: readonly CaseStep[]): CaseStep[] {
  return steps
    .map((s) => ({ action: normalizeText(s.action), expected: normalizeText(s.expected) }))
    .filter((s) => s.action !== "" || s.expected !== "")
}

export function normalizeCaseInput(input: CaseInput): CaseInput {
  return {
    kind: input.kind === "task" ? "task" : "test",
    title: normalizeLine(input.title),
    group: normalizeLine(input.group),
    preparation: normalizeText(input.preparation),
    steps: normalizeSteps(input.steps),
    criterion: normalizeLine(input.criterion),
    testAccount: normalizeLine(input.testAccount),
  }
}

// Control, format and line/paragraph separators; the zero-width joiner stays (emoji).
const INVISIBLE_IN_LINE = /(?!‍)[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u
// In multi-line text, line breaks and tabs are fine.
const INVISIBLE_IN_TEXT = /(?![‍\n\t])[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u

const tooLong = (max: number) => `Use at most ${max.toLocaleString("en")} characters`

function lineProblem(value: string, max: number): string | null {
  if (charCount(value) > max) return tooLong(max)
  if (INVISIBLE_IN_LINE.test(value))
    return "Line breaks, control and invisible characters are not allowed"
  return null
}

function textProblem(value: string, max: number): string | null {
  if (charCount(value) > max) return tooLong(max)
  if (INVISIBLE_IN_TEXT.test(value)) return "Control and invisible characters are not allowed"
  return null
}

/** Field keys match the request body; steps use "steps.<index>.action" / ".expected". */
export type CaseFieldErrors = Record<string, string>

/** Reasons per field for a normalized input; empty when valid (AC-4). */
export function caseProblems(input: CaseInput): CaseFieldErrors {
  const errors: CaseFieldErrors = {}
  const set = (key: string, problem: string | null) => {
    if (problem && !errors[key]) errors[key] = problem
  }
  set("title", input.title === "" ? "Enter a title" : lineProblem(input.title, CASE_LIMITS.title))
  set("group", lineProblem(input.group, CASE_LIMITS.group))
  set("preparation", textProblem(input.preparation, CASE_LIMITS.preparation))
  set("criterion", lineProblem(input.criterion, CASE_LIMITS.criterion))
  set("testAccount", lineProblem(input.testAccount, CASE_LIMITS.testAccount))
  if (input.steps.length > CASE_LIMITS.steps) set("steps", `Use at most ${CASE_LIMITS.steps} steps`)
  input.steps.forEach((step, i) => {
    set(`steps.${i}.action`, textProblem(step.action, CASE_LIMITS.step))
    set(`steps.${i}.expected`, textProblem(step.expected, CASE_LIMITS.step))
  })
  return errors
}

export function caseKeyProblem(key: string): string | null {
  return lineProblem(key, CASE_LIMITS.key)
}

/** "Login" and " login " are one group; "general" in any spelling is the default group (EC-6). */
export function groupKey(group: string): string {
  const key = normalizeLine(group).toLocaleUpperCase("en").toLocaleLowerCase("en")
  return key === GENERAL_GROUP.toLowerCase() ? "" : key
}

/** Automatic key, e.g. "case-12" (AC-5). */
export const autoCaseKey = (n: number) => `case-${n}`

/**
 * True when preparation, steps or expected results differ. Only then an existing result no longer
 * applies (AC-14); title, group, type, criterion and test account do not count (AC-15).
 */
export function instructionsChanged(
  before: Pick<CaseInput, "preparation" | "steps">,
  after: Pick<CaseInput, "preparation" | "steps">,
): boolean {
  if (normalizeText(before.preparation) !== normalizeText(after.preparation)) return true
  const a = normalizeSteps(before.steps)
  const b = normalizeSteps(after.steps)
  return (
    a.length !== b.length ||
    a.some((s, i) => s.action !== b[i].action || s.expected !== b[i].expected)
  )
}

/** True when nothing the operator can edit differs (AC-16). */
export function sameContent(a: CaseInput, b: CaseInput): boolean {
  const x = normalizeCaseInput(a)
  const y = normalizeCaseInput(b)
  return (
    x.kind === y.kind &&
    x.title === y.title &&
    x.group === y.group &&
    x.criterion === y.criterion &&
    x.testAccount === y.testAccount &&
    !instructionsChanged(x, y)
  )
}

export type CaseSection<T> = { key: string; label: string; cases: T[] }

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true })

/**
 * Tests by group alphabetically, then "General", all tasks last under "Tasks"; inside a section in
 * the order of creation (AC-7). A group shows the spelling of its first case (EC-6).
 */
export function groupCases<T extends { id: number; kind: CaseKind; group: string }>(
  cases: readonly T[],
): CaseSection<T>[] {
  const ordered = [...cases].sort((a, b) => a.id - b.id)
  const groups = new Map<string, CaseSection<T>>()
  const general: CaseSection<T> = { key: "general", label: GENERAL_GROUP, cases: [] }
  const tasks: CaseSection<T> = { key: "tasks", label: TASKS_SECTION, cases: [] }
  for (const c of ordered) {
    if (c.kind === "task") {
      tasks.cases.push(c)
      continue
    }
    const key = groupKey(c.group)
    if (key === "") {
      general.cases.push(c)
      continue
    }
    const section = groups.get(key) ?? {
      key: `group:${key}`,
      label: normalizeLine(c.group),
      cases: [],
    }
    section.cases.push(c)
    groups.set(key, section)
  }
  const named = [...groups.values()].sort((a, b) => collator.compare(a.label, b.label))
  return [...named, general, tasks].filter((s) => s.cases.length > 0)
}

/** Distinct group names of a milestone, for suggestions (AC-2). */
export function groupSuggestions(
  cases: readonly { id: number; kind?: CaseKind; group: string }[],
): string[] {
  const seen = new Map<string, string>()
  // Tests first, so a suggestion is spelled like the heading in the list (EC-6).
  const rank = (c: { kind?: CaseKind }) => (c.kind === "task" ? 1 : 0)
  for (const c of [...cases].sort((a, b) => rank(a) - rank(b) || a.id - b.id)) {
    const key = groupKey(c.group)
    if (key !== "" && !seen.has(key)) seen.set(key, normalizeLine(c.group))
  }
  return [...seen.values()].sort((a, b) => collator.compare(a, b))
}

export type TextSegment =
  { kind: "text"; text: string } | { kind: "link"; text: string; href: string }

const URL_PATTERN = /https?:\/\/[^\s<>"'`]+/gi

/**
 * Splits text into plain parts and http(s) addresses (AC-9). Everything else, also `javascript:`,
 * stays text (EC-7). Trailing punctuation and an unmatched closing bracket are not part of a link.
 */
export function linkify(text: string): TextSegment[] {
  const segments: TextSegment[] = []
  let last = 0
  for (const match of text.matchAll(URL_PATTERN)) {
    let url = match[0]
    while (/[.,;:!?)\]}]$/.test(url)) {
      const closing = url.at(-1)!
      const opening = { ")": "(", "]": "[", "}": "{" }[closing]
      if (opening && url.split(opening).length > url.split(closing).length - 1) break
      url = url.slice(0, -1)
    }
    if (!/^https?:\/\/[^/?#]/i.test(url)) continue
    const start = match.index
    if (start > last) segments.push({ kind: "text", text: text.slice(last, start) })
    segments.push({ kind: "link", text: url, href: url })
    last = start + url.length
  }
  if (last < text.length) segments.push({ kind: "text", text: text.slice(last) })
  return segments
}
