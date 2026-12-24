/** Rules of automated runs (PROJ-6) without input/output: limits, checks, outcome, order. */

import { nameKey, nameProblem, normalizeName } from "./names.rules"

export const RUN_LIMITS = {
  /** Name of a run (AC-1). */
  name: 80,
  /** Key of a run from the project (AC-1). */
  key: 100,
  /** Details of failed tests that are kept; more failures are counted only (AC-3). */
  failureDetails: 100,
  /** Passed or skipped tests that may be listed one by one, per kind (AC-4). */
  listedTests: 1000,
  /** Length of a message before it is shortened (EC-3). */
  message: 5000,
  /** Name of a single test. */
  testName: 1000,
  version: 100,
  logUrl: 2000,
  /** Highest number of tests per kind. */
  count: 10_000_000,
  /** How far a given time may lie in the future (EC-8). */
  futureToleranceMs: 5 * 60 * 1000,
} as const

export type RunOutcome = "passed" | "failed" | "aborted"
export type RunTestStatus = "failed" | "passed" | "skipped"

export const RUN_OUTCOME_LABEL: Record<RunOutcome, string> = {
  passed: "Passed",
  failed: "Failed",
  aborted: "Did not finish",
}

/** A single test as stored and shown. */
export type RunTestView = { name: string; message: string; truncated: boolean }

/** A run as the UI and MCP read it. */
export type RunView = {
  id: number
  key: string
  name: string
  outcome: RunOutcome
  passed: number
  failed: number
  skipped: number
  aborted: boolean
  abortMessage: string
  abortMessageTruncated: boolean
  ranAt: string
  receivedAt: string
  durationSeconds: number | null
  version: string | null
  logUrl: string | null
  failures: RunTestView[]
  passedTests: RunTestView[]
  skippedTests: RunTestView[]
}

/** The newest run of a name with the number of older runs of that name (AC-8, AC-10). */
export type LatestRunView = RunView & { olderRuns: number }

/** Aborted runs and runs with failures never count as passed (AC-6, product decision). */
export function runOutcome(run: { aborted: boolean; failed: number }): RunOutcome {
  if (run.aborted) return "aborted"
  return run.failed > 0 ? "failed" : "passed"
}

export const isFailing = (outcome: RunOutcome) => outcome !== "passed"

/** "100 of 250 failures shown" when not every failure has details (AC-3). */
export function failuresShownText(run: { failed: number; failures: readonly unknown[] }): string | null {
  if (run.failures.length >= run.failed) return null
  return `${run.failures.length.toLocaleString("en")} of ${run.failed.toLocaleString("en")} failures shown`
}

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true })

/** Failing names first, otherwise alphabetical (AC-8). */
export function sortLatestRuns<T extends { name: string; outcome: RunOutcome }>(runs: readonly T[]): T[] {
  return [...runs].sort(
    (a, b) =>
      Number(isFailing(b.outcome)) - Number(isFailing(a.outcome)) ||
      collator.compare(a.name, b.name) ||
      a.name.localeCompare(b.name),
  )
}

/** Only http and https addresses are clickable (EC-5). */
export function isHttpUrl(value: string): boolean {
  if (!/^https?:\/\/[^/?#\s]/i.test(value)) return false
  try {
    const url = new URL(value)
    return url.protocol === "http:" || url.protocol === "https:"
  } catch {
    return false
  }
}

/** "850 ms", "12.5 s", "3 min 4 s", "1 h 2 min". */
export function formatDuration(seconds: number): string {
  if (seconds < 1) return `${Math.round(seconds * 1000)} ms`
  if (seconds < 60) return `${Math.round(seconds * 10) / 10} s`
  const total = Math.round(seconds)
  if (total < 3600) return `${Math.floor(total / 60)} min ${total % 60} s`
  return `${Math.floor(total / 3600)} h ${Math.floor((total % 3600) / 60)} min`
}

// ---------- Checking a run before it is stored ----------

const charCount = (value: string) => [...value].length

/** Shortens to the limit in characters, not UTF-16 units (EC-3). */
export function truncateMessage(value: string): { text: string; truncated: boolean } {
  const text = value.normalize("NFC").replace(/\r\n?/g, "\n").trim()
  const chars = [...text]
  if (chars.length <= RUN_LIMITS.message) return { text, truncated: false }
  return { text: chars.slice(0, RUN_LIMITS.message).join(""), truncated: true }
}

const ISO_TIME =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.\d{1,9})?)?(Z|[+-]\d{2}:\d{2})$/i

/** A time with date, time of day and time zone; null when invalid (EC-8). */
export function parseRunTime(value: string): Date | null {
  const match = ISO_TIME.exec(value.trim())
  if (!match) return null
  const [, y, mo, d, h, mi, s] = match
  const month = Number(mo)
  const day = Number(d)
  if (month < 1 || month > 12 || day < 1) return null
  const daysInMonth = new Date(Date.UTC(Number(y), month, 0)).getUTCDate()
  if (day > daysInMonth || Number(h) > 23 || Number(mi) > 59 || Number(s ?? 0) > 59) return null
  const time = Date.parse(value.trim())
  return Number.isNaN(time) ? null : new Date(time)
}

export type RunTestInput = { name: string; message?: string }

export type RunInput = {
  name: string
  key: string
  passed?: number
  failed?: number
  skipped?: number
  aborted?: boolean
  abortMessage?: string
  ranAt?: string
  durationSeconds?: number
  version?: string
  logUrl?: string
  failures?: readonly RunTestInput[]
  passedTests?: readonly RunTestInput[]
  skippedTests?: readonly RunTestInput[]
}

export type StoredTest = { status: RunTestStatus; name: string; message: string; truncated: boolean }

/** A checked run, ready to be stored. */
export type CheckedRun = {
  key: string
  name: string
  nameKey: string
  passed: number
  failed: number
  skipped: number
  aborted: boolean
  abortMessage: string
  abortMessageTruncated: boolean
  ranAt: string
  durationSeconds: number | null
  version: string | null
  logUrl: string | null
  tests: StoredTest[]
}

type Check = { ok: true; run: CheckedRun } | { ok: false; error: string }

const NOT_SAVED = " Nothing was saved."
const refuse = (error: string): Check => ({ ok: false, error: `${error}${NOT_SAVED}` })

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= RUN_LIMITS.count
}

/** Checks the tests of one kind; returns the stored form or a reason. */
function checkTests(
  list: readonly RunTestInput[],
  field: string,
  status: RunTestStatus,
  messageRequired: boolean,
): { ok: true; tests: StoredTest[] } | { ok: false; error: string } {
  const tests: StoredTest[] = []
  for (const [index, item] of list.entries()) {
    const where = `${field}[${index}]`
    const name = (item.name ?? "").normalize("NFC").trim()
    if (name === "") return { ok: false, error: `${where}: every test needs a name.` }
    if (charCount(name) > RUN_LIMITS.testName) {
      return { ok: false, error: `${where}: the test name is longer than ${RUN_LIMITS.testName} characters.` }
    }
    const message = truncateMessage(item.message ?? "")
    if (messageRequired && message.text === "") {
      return { ok: false, error: `${where} (“${name}”): every failed test needs a message.` }
    }
    tests.push({ status, name, message: message.text, truncated: message.truncated })
  }
  return { ok: true, tests }
}

/**
 * Checks a run as a project sends it (AC-1 to AC-6, EC-3, EC-8). Nothing here touches the
 * database; replacing and the read-only rule are checked by the store.
 */
export function checkRun(input: RunInput, now: Date): Check {
  const name = normalizeName(input.name)
  const problem = nameProblem(name)
  if (problem) return refuse(`name: ${problem}.`)
  const key = input.key.normalize("NFC").trim()
  if (key === "") return refuse("key: Enter the run's own ID from the project.")
  if (charCount(key) > RUN_LIMITS.key) return refuse(`key: Use at most ${RUN_LIMITS.key} characters.`)
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(key)) return refuse("key: Line breaks and control characters are not allowed.")

  const aborted = input.aborted === true
  const counts: Record<"passed" | "failed" | "skipped", number> = { passed: 0, failed: 0, skipped: 0 }
  for (const field of ["passed", "failed", "skipped"] as const) {
    const value = input[field]
    if (value === undefined) {
      if (!aborted) {
        return refuse(`${field} is required: the number of ${field} tests (0 if none).`)
      }
      continue
    }
    if (!isCount(value)) return refuse(`${field} must be a whole number from 0 to ${RUN_LIMITS.count.toLocaleString("en")}.`)
    counts[field] = value
  }

  const abort = truncateMessage(input.abortMessage ?? "")
  if (aborted && abort.text === "") {
    return refuse("abortMessage is required for an aborted run: say why it did not finish.")
  }
  if (!aborted && abort.text !== "") {
    return refuse("abortMessage is only for aborted runs. Set aborted to true or leave it out.")
  }
  if (!aborted && counts.passed + counts.failed + counts.skipped === 0) {
    return refuse(
      "A run without a single test is not accepted. Send the numbers of passed, failed and skipped tests, or mark the run as aborted with a message.",
    )
  }

  // Failures: one detail per failure, or at least 100 when there are more than 100 (AC-2, AC-3).
  const failures = input.failures ?? []
  const required = Math.min(counts.failed, RUN_LIMITS.failureDetails)
  if (counts.failed <= RUN_LIMITS.failureDetails) {
    if (failures.length !== counts.failed) {
      return refuse(
        `failed is ${counts.failed}, but ${failures.length} failures were described. Send exactly one entry with name and message per failed test.`,
      )
    }
  } else if (failures.length < required || failures.length > counts.failed) {
    return refuse(
      `failed is ${counts.failed}, but ${failures.length} failures were described. With more than ${RUN_LIMITS.failureDetails} failures, describe at least ${RUN_LIMITS.failureDetails} and at most ${counts.failed}.`,
    )
  }
  // Every entry is checked; only the first 100 are kept (AC-3).
  const checkedFailures = checkTests(failures, "failures", "failed", true)
  if (!checkedFailures.ok) return refuse(checkedFailures.error)
  checkedFailures.tests.splice(RUN_LIMITS.failureDetails)

  const listed: StoredTest[] = []
  for (const [field, kind] of [
    ["passedTests", "passed"],
    ["skippedTests", "skipped"],
  ] as const) {
    const list = input[field] ?? []
    if (list.length > counts[kind]) {
      return refuse(`${field} lists ${list.length} tests, but ${kind} is ${counts[kind]}.`)
    }
    if (list.length > RUN_LIMITS.listedTests) {
      return refuse(`${field} lists more than ${RUN_LIMITS.listedTests.toLocaleString("en")} tests. Send at most ${RUN_LIMITS.listedTests.toLocaleString("en")}.`)
    }
    const checked = checkTests(list, field, kind, false)
    if (!checked.ok) return refuse(checked.error)
    listed.push(...checked.tests)
  }

  let ranAt = now.toISOString()
  if (input.ranAt !== undefined) {
    const time = parseRunTime(input.ranAt)
    if (!time) {
      return refuse(
        `ranAt “${input.ranAt}” is not a valid time. Use ISO 8601 with time zone, e.g. “2026-12-24T10:15:00Z”, or leave it out to use the time of sending.`,
      )
    }
    if (time.getTime() > now.getTime() + RUN_LIMITS.futureToleranceMs) {
      return refuse(
        `ranAt “${input.ranAt}” lies more than 5 minutes in the future (server time ${now.toISOString()}). Check the clock or leave ranAt out.`,
      )
    }
    ranAt = time.toISOString()
  }

  let durationSeconds: number | null = null
  if (input.durationSeconds !== undefined) {
    const d = input.durationSeconds
    if (typeof d !== "number" || !Number.isFinite(d) || d < 0 || d > 10_000_000) {
      return refuse("durationSeconds must be a number of seconds from 0 to 10,000,000.")
    }
    durationSeconds = d
  }

  const version = input.version === undefined ? "" : input.version.normalize("NFC").trim()
  if (charCount(version) > RUN_LIMITS.version) return refuse(`version: Use at most ${RUN_LIMITS.version} characters.`)
  if (/[\p{Cc}\p{Zl}\p{Zp}]/u.test(version)) return refuse("version: Line breaks and control characters are not allowed.")
  const logUrl = input.logUrl === undefined ? "" : input.logUrl.trim()
  if (charCount(logUrl) > RUN_LIMITS.logUrl) return refuse(`logUrl: Use at most ${RUN_LIMITS.logUrl} characters.`)

  return {
    ok: true,
    run: {
      key,
      name,
      nameKey: nameKey(name),
      ...counts,
      aborted,
      abortMessage: abort.text,
      abortMessageTruncated: abort.truncated,
      ranAt,
      durationSeconds,
      version: version || null,
      logUrl: logUrl || null,
      tests: [...checkedFailures.tests, ...listed],
    },
  }
}
