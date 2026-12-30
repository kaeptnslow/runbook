import { randomBytes } from "node:crypto"
import type { CaseStatus } from "../case-status"
import {
  IMAGE_MESSAGES,
  RESULT_LIMITS,
  inspectImage,
  screenshotUrl,
  type ImageMime,
  type ResultOrigin,
  type ResultView,
  type ScreenshotView,
} from "../results.rules"
import { transaction, type Database } from "./database"
import { isDiskFull, type ScreenshotFiles } from "./screenshot-files"
import { requireWritableMilestone, type Result } from "./store"

/**
 * Data access and rules for results and screenshots (PROJ-4). Every rating is its own entry; the
 * newest one is the status of the case (data model, rule 1). Every write checks that the milestone
 * is open inside the same transaction (AC-19).
 */

export const RESULT_MESSAGES = {
  caseGone: "This case no longer exists",
  resultGone: "This result no longer exists",
  screenshotGone: "This image no longer exists",
  notRated: "Rate the case before adding a comment or an image",
  notCurrent: "This result is no longer the current one. Its comment can no longer be changed.",
  superseded: "This case was rated again in another window, so Undo is no longer possible.",
  staleComment: "This comment was changed in another window.",
} as const

type ResultRow = {
  id: number
  case_id: number
  status: CaseStatus
  comment: string
  comment_revision: number
  origin: ResultOrigin
  restored: number
  created_at: string
}

const RESULT_COLUMNS = "id, case_id, status, comment, comment_revision, origin, restored, created_at"

const now = () => new Date().toISOString()

const toScreenshot = (row: { token: string; mime: string; bytes: number }): ScreenshotView => ({
  token: row.token,
  url: screenshotUrl(row.token),
  mime: row.mime as ImageMime,
  bytes: row.bytes,
})

function screenshotsOf(db: Database, resultIds: readonly number[]): Map<number, ScreenshotView[]> {
  const map = new Map<number, ScreenshotView[]>()
  if (resultIds.length === 0) return map
  const rows = db
    .prepare(
      `SELECT l.result_id, s.token, s.mime, s.bytes FROM result_screenshots l
       JOIN screenshots s ON s.id = l.screenshot_id
       WHERE l.result_id IN (SELECT value FROM json_each(?))
       ORDER BY l.result_id, l.position, s.id`,
    )
    .all(JSON.stringify(resultIds)) as { result_id: number; token: string; mime: string; bytes: number }[]
  for (const row of rows) {
    const list = map.get(row.result_id) ?? []
    list.push(toScreenshot(row))
    map.set(row.result_id, list)
  }
  return map
}

function toResults(db: Database, rows: readonly ResultRow[]): ResultView[] {
  const shots = screenshotsOf(
    db,
    rows.map((r) => r.id),
  )
  return rows.map((row) => ({
    id: row.id,
    status: row.status,
    comment: row.comment,
    commentRevision: row.comment_revision,
    origin: row.origin,
    restored: row.restored === 1,
    createdAt: row.created_at,
    screenshots: shots.get(row.id) ?? [],
  }))
}

/** The newest result of each case; cases without one are missing from the map. */
export function latestResults(db: Database, caseIds: readonly number[]): Map<number, ResultView> {
  if (caseIds.length === 0) return new Map()
  const rows = db
    .prepare(
      `SELECT ${RESULT_COLUMNS} FROM results WHERE id IN (
         SELECT MAX(id) FROM results WHERE case_id IN (SELECT value FROM json_each(?)) GROUP BY case_id
       )`,
    )
    .all(JSON.stringify(caseIds)) as ResultRow[]
  const views = toResults(db, rows)
  return new Map(views.map((view, i) => [rows[i].case_id, view]))
}

function latestRow(db: Database, caseId: number): ResultRow | undefined {
  return db
    .prepare(`SELECT ${RESULT_COLUMNS} FROM results WHERE case_id = ? ORDER BY id DESC LIMIT 1`)
    .get(caseId) as ResultRow | undefined
}

function getResultRow(db: Database, id: number): ResultRow | undefined {
  return db.prepare(`SELECT ${RESULT_COLUMNS} FROM results WHERE id = ?`).get(id) as
    | ResultRow
    | undefined
}

function viewOf(db: Database, id: number): ResultView {
  return toResults(db, [getResultRow(db, id)!])[0]
}

/** The case must exist and its milestone must be open. */
function writableCase(db: Database, caseId: number): Result<{ milestoneId: number }> {
  const row = db.prepare("SELECT milestone_id FROM test_cases WHERE id = ?").get(caseId) as
    | { milestone_id: number }
    | undefined
  if (!row) return { ok: false, status: 404, error: RESULT_MESSAGES.caseGone }
  const writable = requireWritableMilestone(db, row.milestone_id)
  if (!writable.ok) return writable
  return { ok: true, value: { milestoneId: row.milestone_id } }
}

function insertResult(
  db: Database,
  caseId: number,
  entry: { status: CaseStatus; comment?: string; origin: ResultOrigin; restored?: boolean },
): number {
  const result = db
    .prepare(
      "INSERT INTO results (case_id, status, comment, origin, restored, created_at) VALUES (?, ?, ?, ?, ?, ?)",
    )
    .run(caseId, entry.status, entry.comment ?? "", entry.origin, entry.restored ? 1 : 0, now())
  return Number(result.lastInsertRowid)
}

export type RatingOutcome = { result: ResultView | null }

/**
 * Stores a rating as a new entry; the newest entry counts (AC-1, AC-2, AC-12, EC-3). Setting an
 * open case to "Open" again changes nothing.
 */
export function rateCase(db: Database, caseId: number, status: CaseStatus): Result<RatingOutcome> {
  return transaction(db, () => {
    const writable = writableCase(db, caseId)
    if (!writable.ok) return writable
    const latest = latestRow(db, caseId)
    if (status === "open" && (!latest || latest.status === "open")) {
      return { ok: true, value: { result: latest ? viewOf(db, latest.id) : null } }
    }
    const id = insertResult(db, caseId, { status, origin: "single" })
    return { ok: true, value: { result: viewOf(db, id) } }
  })
}

/**
 * Takes back the change that created `resultId`: the state before it (status, comment, images,
 * origin) becomes current again as a new entry (AC-3). Refused when another rating came later.
 */
export function undoRating(db: Database, caseId: number, resultId: number): Result<RatingOutcome> {
  return transaction(db, () => {
    const writable = writableCase(db, caseId)
    if (!writable.ok) return writable
    const latest = latestRow(db, caseId)
    if (!latest || latest.id !== resultId) {
      return { ok: false, status: 409, code: "superseded", error: RESULT_MESSAGES.superseded } as const
    }
    const previous = db
      .prepare(`SELECT ${RESULT_COLUMNS} FROM results WHERE case_id = ? AND id < ? ORDER BY id DESC LIMIT 1`)
      .get(caseId, resultId) as ResultRow | undefined
    const id = insertResult(db, caseId, {
      status: previous?.status ?? "open",
      comment: previous?.comment ?? "",
      origin: previous?.origin ?? "single",
      restored: true,
    })
    if (previous) {
      db.prepare(
        `INSERT INTO result_screenshots (result_id, screenshot_id, position)
         SELECT ?, screenshot_id, position FROM result_screenshots WHERE result_id = ?`,
      ).run(id, previous.id)
    }
    return { ok: true, value: { result: viewOf(db, id) } }
  })
}

/** The result must exist, be a rating (not "Open") and its milestone open. */
function writableRating(db: Database, resultId: number): Result<ResultRow> {
  const row = getResultRow(db, resultId)
  if (!row) return { ok: false, status: 404, error: RESULT_MESSAGES.resultGone }
  const writable = writableCase(db, row.case_id)
  if (!writable.ok) return writable
  if (row.status === "open") return { ok: false, status: 400, error: RESULT_MESSAGES.notRated }
  return { ok: true, value: row }
}

/**
 * Saves the comment of one rating (AC-5). A save based on an older revision is refused with the
 * stored text, so nothing is overwritten silently (EC-4).
 */
export function updateComment(
  db: Database,
  resultId: number,
  comment: string,
  expectedRevision: number,
): Result<ResultView> {
  return transaction(db, () => {
    const writable = writableRating(db, resultId)
    if (!writable.ok) return writable
    const row = writable.value
    if (row.comment === comment) return { ok: true, value: viewOf(db, resultId) }
    // Earlier ratings stay as they were (data model, rule 1); only images may still arrive (EC-8).
    if (latestRow(db, row.case_id)?.id !== row.id) {
      return { ok: false, status: 409, code: "superseded", error: RESULT_MESSAGES.notCurrent } as const
    }
    if (row.comment_revision !== expectedRevision) {
      return {
        ok: false,
        status: 409,
        code: "stale",
        error: RESULT_MESSAGES.staleComment,
        current: viewOf(db, resultId),
      } as const
    }
    db.prepare("UPDATE results SET comment = ?, comment_revision = comment_revision + 1 WHERE id = ?").run(
      comment,
      resultId,
    )
    return { ok: true, value: viewOf(db, resultId) }
  })
}

/**
 * Adds an image to the rating it was pasted into, even if the case was rated again meanwhile
 * (EC-8). Format, size, count and structure are checked here (AC-8, AC-9, EC-7); a full disk
 * leaves everything as it was (EC-9).
 */
export function addScreenshot(
  db: Database,
  files: ScreenshotFiles,
  resultId: number,
  bytes: Uint8Array,
): Result<ResultView> {
  const check = inspectImage(bytes)
  if (!check.ok) {
    const status = check.error === IMAGE_MESSAGES.tooLarge ? 413 : check.error === IMAGE_MESSAGES.format ? 415 : 422
    return { ok: false, status, error: check.error }
  }
  return transaction(db, () => {
    const writable = writableRating(db, resultId)
    if (!writable.ok) return writable
    const { n, last } = db
      .prepare("SELECT COUNT(*) AS n, COALESCE(MAX(position), 0) AS last FROM result_screenshots WHERE result_id = ?")
      .get(resultId) as { n: number; last: number }
    if (n >= RESULT_LIMITS.imagesPerResult) {
      return { ok: false, status: 400, error: IMAGE_MESSAGES.tooMany } as const
    }
    const token = randomBytes(16).toString("hex")
    try {
      files.write(token, bytes)
    } catch (error) {
      if (isDiskFull(error)) return { ok: false, status: 507, error: IMAGE_MESSAGES.diskFull } as const
      throw error
    }
    try {
      const inserted = db
        .prepare("INSERT INTO screenshots (case_id, token, mime, bytes, created_at) VALUES (?, ?, ?, ?, ?)")
        .run(writable.value.case_id, token, check.mime, bytes.length, now())
      db.prepare("INSERT INTO result_screenshots (result_id, screenshot_id, position) VALUES (?, ?, ?)").run(
        resultId,
        Number(inserted.lastInsertRowid),
        last + 1,
      )
    } catch (error) {
      files.remove(token)
      if (isDiskFull(error) || /SQLITE_FULL|database or disk is full/i.test(String(error))) {
        return { ok: false, status: 507, error: IMAGE_MESSAGES.diskFull } as const
      }
      throw error
    }
    return { ok: true, value: viewOf(db, resultId) }
  })
}

/** Removes an image everywhere, permanently: all ratings, the database and the file (AC-13). */
export function deleteScreenshot(
  db: Database,
  files: ScreenshotFiles,
  token: string,
): Result<{ deleted: true }> {
  const result = transaction(db, (): Result<{ deleted: true }> => {
    const row = db.prepare("SELECT id, case_id FROM screenshots WHERE token = ?").get(token) as
      | { id: number; case_id: number }
      | undefined
    if (!row) return { ok: false, status: 404, error: RESULT_MESSAGES.screenshotGone }
    const writable = writableCase(db, row.case_id)
    if (!writable.ok) return writable
    db.prepare("DELETE FROM screenshots WHERE id = ?").run(row.id)
    return { ok: true, value: { deleted: true } }
  })
  if (result.ok) files.remove(token)
  return result
}

/** The stored image with its recognized format, or null when it no longer exists. */
export function readScreenshot(
  db: Database,
  files: ScreenshotFiles,
  token: string,
): { mime: ImageMime; bytes: Buffer } | null {
  const row = db.prepare("SELECT mime FROM screenshots WHERE token = ?").get(token) as
    | { mime: ImageMime }
    | undefined
  if (!row) return null
  const bytes = files.read(token)
  return bytes ? { mime: row.mime, bytes } : null
}

/** All ratings of a case, newest first (AC-11). */
export function caseHistory(db: Database, caseId: number): Result<ResultView[]> {
  const exists = db.prepare("SELECT 1 FROM test_cases WHERE id = ?").get(caseId)
  if (!exists) return { ok: false, status: 404, error: RESULT_MESSAGES.caseGone }
  const rows = db
    .prepare(`SELECT ${RESULT_COLUMNS} FROM results WHERE case_id = ? ORDER BY id DESC`)
    .all(caseId) as ResultRow[]
  return { ok: true, value: toResults(db, rows) }
}

/** A case as the confirmation showed it: its revision and its newest result. */
export type SeenCase = { id: number; revision: number; resultId: number | null }

/**
 * Gives the confirmed cases one status in a single transaction. Cases that were changed, rated,
 * moved or deleted since the confirmation opened, or that `accepts` refuses, stay as they are.
 */
function rateSeenCases(
  db: Database,
  milestoneId: number,
  status: CaseStatus,
  cases: readonly SeenCase[],
  accepts: (current: CaseStatus) => boolean,
): Result<{ rated: number[]; skipped: number[] }> {
  return transaction(db, () => {
    const writable = requireWritableMilestone(db, milestoneId)
    if (!writable.ok) return writable
    const getCase = db.prepare("SELECT milestone_id, revision FROM test_cases WHERE id = ?")
    const seen = new Set<number>()
    const rated: number[] = []
    const skipped: number[] = []
    for (const item of cases) {
      if (seen.has(item.id)) continue
      seen.add(item.id)
      const row = getCase.get(item.id) as { milestone_id: number; revision: number } | undefined
      const latest = row ? latestRow(db, item.id) : undefined
      const unchanged =
        row &&
        row.milestone_id === milestoneId &&
        row.revision === item.revision &&
        (latest?.id ?? null) === item.resultId
      if (!unchanged || !accepts(latest?.status ?? "open")) {
        skipped.push(item.id)
        continue
      }
      insertResult(db, item.id, { status, origin: "bulk" })
      rated.push(item.id)
    }
    return { ok: true, value: { rated, skipped } }
  })
}

/** "Pass open cases": only cases that are still open become "Passed" (AC-14, EC-5). */
export function passOpenCases(
  db: Database,
  milestoneId: number,
  cases: readonly SeenCase[],
): Result<{ passed: number[]; skipped: number[] }> {
  const outcome = rateSeenCases(db, milestoneId, "passed", cases, (current) => current === "open")
  if (!outcome.ok) return outcome
  return { ok: true, value: { passed: outcome.value.rated, skipped: outcome.value.skipped } }
}

/**
 * "Pass selected" and "Fail selected" (AC-21, EC-10): earlier ratings stay in the history; a case
 * that already has the status keeps its comment and images (AC-22).
 */
export function rateSelectedCases(
  db: Database,
  milestoneId: number,
  status: "passed" | "failed",
  cases: readonly SeenCase[],
): Result<{ rated: number[]; skipped: number[] }> {
  return rateSeenCases(db, milestoneId, status, cases, (current) => current !== status)
}

/**
 * Called by the case store inside its transaction when the instructions of a case changed
 * (PROJ-3 AC-14): a rated case goes back to "Open", the earlier result stays in the history.
 */
export function recordInstructionsChange(db: Database, caseId: number): void {
  const latest = latestRow(db, caseId)
  if (latest && latest.status !== "open") insertResult(db, caseId, { status: "open", origin: "change" })
}


/**
 * A status set by a project via MCP (PROJ-5 AC-14, AC-15): a new entry with origin "mcp" whose
 * comment is the note or reason. Called inside the caller's transaction after its checks.
 */
export function recordMcpResult(
  db: Database,
  caseId: number,
  status: CaseStatus,
  note: string,
): ResultView {
  const id = insertResult(db, caseId, { status, comment: note, origin: "mcp" })
  return viewOf(db, id)
}

/** Number of results and images of the given cases, for the deletion preview (PROJ-5 AC-18). */
export function attachmentCounts(
  db: Database,
  caseIds: readonly number[],
): { results: number; images: number } {
  if (caseIds.length === 0) return { results: 0, images: 0 }
  const ids = JSON.stringify(caseIds)
  const { results } = db
    .prepare("SELECT COUNT(*) AS results FROM results WHERE case_id IN (SELECT value FROM json_each(?))")
    .get(ids) as { results: number }
  const { images } = db
    .prepare("SELECT COUNT(*) AS images FROM screenshots WHERE case_id IN (SELECT value FROM json_each(?))")
    .get(ids) as { images: number }
  return { results, images }
}
