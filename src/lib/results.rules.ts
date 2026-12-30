/** Rules for results and screenshots (PROJ-4): limits, status toggle, image checks, filters. */

import type { CaseStatus } from "./case-status"

export const RESULT_LIMITS = {
  comment: 5000,
  imagesPerResult: 10,
  imageBytes: 10 * 1024 * 1024,
} as const

export type RatingStatus = Exclude<CaseStatus, "open">
export const RATING_STATUSES: readonly RatingStatus[] = ["passed", "failed", "skipped"]

/** single: one click · bulk: several cases at once · mcp: PROJ-5 · change: instructions changed */
export type ResultOrigin = "single" | "bulk" | "mcp" | "change"

export const ORIGIN_LABEL: Record<ResultOrigin, string> = {
  single: "Rated individually",
  bulk: "Rated together",
  mcp: "MCP",
  change: "Changed since last result",
}

export const CHANGED_HINT = "Changed since last result"
export const FAILED_COMMENT_HINT = "Add a comment so the failure can be fixed"

export type ImageMime = "image/png" | "image/jpeg" | "image/webp"
export const IMAGE_MIMES: readonly ImageMime[] = ["image/png", "image/jpeg", "image/webp"]

export type ScreenshotView = { token: string; url: string; mime: ImageMime; bytes: number }

export type ResultView = {
  id: number
  status: CaseStatus
  comment: string
  commentRevision: number
  origin: ResultOrigin
  restored: boolean
  createdAt: string
  screenshots: ScreenshotView[]
}

export const screenshotUrl = (token: string) => `/api/screenshots/${token}`

/** Choosing the current status again resets the case to "Open" (AC-2). */
export function nextStatus(current: CaseStatus, chosen: RatingStatus): CaseStatus {
  return current === chosen ? "open" : chosen
}

/** Line breaks unified; control characters other than line break and tab are dropped. */
export function normalizeComment(value: string): string {
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "")
}

export const commentCharCount = (value: string) => [...value].length

export function commentProblem(value: string): string | null {
  return commentCharCount(value) > RESULT_LIMITS.comment
    ? `Use at most ${RESULT_LIMITS.comment.toLocaleString("en")} characters`
    : null
}

export const IMAGE_MESSAGES = {
  format: "Only PNG, JPEG and WebP images can be added.",
  tooLarge: `This image is larger than ${RESULT_LIMITS.imageBytes / 1024 / 1024} MB.`,
  tooMany: `A result can have at most ${RESULT_LIMITS.imagesPerResult} images.`,
  damaged: "This file is damaged or not a real image.",
  empty: "The image is empty.",
  diskFull: "The server has no storage space left. The image was not saved.",
} as const

export type ImageCheck = { ok: true; mime: ImageMime } | { ok: false; error: string }

/** Quick check in the browser before uploading, by the declared type and size (AC-9). */
export function precheckImage(file: { type: string; size: number }, existing: number): string | null {
  if (!IMAGE_MIMES.includes(file.type as ImageMime)) return IMAGE_MESSAGES.format
  if (file.size > RESULT_LIMITS.imageBytes) return IMAGE_MESSAGES.tooLarge
  if (file.size === 0) return IMAGE_MESSAGES.empty
  if (existing >= RESULT_LIMITS.imagesPerResult) return IMAGE_MESSAGES.tooMany
  return null
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const startsWith = (bytes: Uint8Array, prefix: readonly number[], offset = 0) =>
  bytes.length >= offset + prefix.length && prefix.every((b, i) => bytes[offset + i] === b)
const ascii = (bytes: Uint8Array, offset: number, length: number) =>
  String.fromCharCode(...bytes.subarray(offset, offset + length))
const u32be = (b: Uint8Array, o: number) =>
  ((b[o] << 24) >>> 0) + (b[o + 1] << 16) + (b[o + 2] << 8) + b[o + 3]
const u32le = (b: Uint8Array, o: number) =>
  b[o] + (b[o + 1] << 8) + (b[o + 2] << 16) + ((b[o + 3] << 24) >>> 0)

/** PNG: signature, IHDR with a size, complete chunk chain ending in IEND. */
function validPng(b: Uint8Array): boolean {
  if (!startsWith(b, PNG_SIGNATURE) || b.length < 8 + 25 + 12) return false
  if (ascii(b, 12, 4) !== "IHDR" || u32be(b, 8) !== 13) return false
  if (u32be(b, 16) === 0 || u32be(b, 20) === 0) return false
  let offset = 8
  while (offset + 12 <= b.length) {
    const length = u32be(b, offset)
    const type = ascii(b, offset + 4, 4)
    if (!/^[A-Za-z]{4}$/.test(type)) return false
    const next = offset + 12 + length
    if (next > b.length) return false
    // Nothing may follow the end marker; appended data would be a disguised file (EC-7).
    if (type === "IEND") return next === b.length
    offset = next
  }
  return false
}

/** JPEG: start of image, a frame marker and end of image (trailing padding is tolerated). */
function validJpeg(b: Uint8Array): boolean {
  if (!startsWith(b, [0xff, 0xd8, 0xff]) || b.length < 64) return false
  let end = b.length
  while (end > 2 && b[end - 1] === 0x00) end--
  if (b[end - 2] !== 0xff || b[end - 1] !== 0xd9) return false
  // Walk the header segments until the start of scan; a frame (SOFn) must come before it.
  let offset = 2
  let frame = false
  while (offset + 4 <= end) {
    if (b[offset] !== 0xff) return false
    const marker = b[offset + 1]
    if (marker === 0xff) {
      offset++
      continue
    }
    if (marker === 0xda) return frame
    const length = (b[offset + 2] << 8) + b[offset + 3]
    if (length < 2) return false
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) frame = true
    offset += 2 + length
  }
  return false
}

/** WebP: RIFF container whose declared length matches the file, with a VP8/VP8L/VP8X chunk. */
function validWebp(b: Uint8Array): boolean {
  if (b.length < 30 || ascii(b, 0, 4) !== "RIFF" || ascii(b, 8, 4) !== "WEBP") return false
  const declared = u32le(b, 4) + 8
  if (declared !== b.length && declared + 1 !== b.length) return false
  return ["VP8 ", "VP8L", "VP8X"].includes(ascii(b, 12, 4))
}

/**
 * Recognizes the format by its content, never by name or declared type, and checks that the file
 * is structurally complete (AC-8, AC-9, EC-7).
 */
export function inspectImage(bytes: Uint8Array): ImageCheck {
  if (bytes.length === 0) return { ok: false, error: IMAGE_MESSAGES.empty }
  if (bytes.length > RESULT_LIMITS.imageBytes) return { ok: false, error: IMAGE_MESSAGES.tooLarge }
  if (startsWith(bytes, PNG_SIGNATURE)) {
    return validPng(bytes) ? { ok: true, mime: "image/png" } : { ok: false, error: IMAGE_MESSAGES.damaged }
  }
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return validJpeg(bytes)
      ? { ok: true, mime: "image/jpeg" }
      : { ok: false, error: IMAGE_MESSAGES.damaged }
  }
  if (bytes.length >= 12 && ascii(bytes, 0, 4) === "RIFF" && ascii(bytes, 8, 4) === "WEBP") {
    return validWebp(bytes)
      ? { ok: true, mime: "image/webp" }
      : { ok: false, error: IMAGE_MESSAGES.damaged }
  }
  return { ok: false, error: IMAGE_MESSAGES.format }
}

export type CaseFilter = "all" | CaseStatus
export const CASE_FILTERS: readonly CaseFilter[] = ["all", "open", "failed", "skipped", "passed"]
export const FILTER_LABEL: Record<CaseFilter, string> = {
  all: "All",
  open: "Open",
  failed: "Failed",
  skipped: "Skipped",
  passed: "Passed",
}

export function matchesFilter(status: CaseStatus, filter: CaseFilter): boolean {
  return filter === "all" || status === filter
}

/** Number of cases per filter (AC-17). */
export function filterCounts(cases: readonly { status: CaseStatus }[]): Record<CaseFilter, number> {
  const counts: Record<CaseFilter, number> = { all: cases.length, open: 0, failed: 0, skipped: 0, passed: 0 }
  for (const c of cases) counts[c.status]++
  return counts
}

/**
 * Cases shown under a filter: those that matched when it was chosen stay visible even after their
 * status changed (EC-6); cases that match now are shown as well.
 */
export function visibleCases<T extends { id: number; status: CaseStatus }>(
  cases: readonly T[],
  filter: CaseFilter,
  pinned: ReadonlySet<number>,
): T[] {
  return cases.filter((c) => matchesFilter(c.status, filter) || pinned.has(c.id))
}
