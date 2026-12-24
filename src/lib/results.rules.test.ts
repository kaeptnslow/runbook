// @vitest-environment node
import { jpeg, png, webp } from "@/test/image-fixtures"
import {
  IMAGE_MESSAGES,
  RESULT_LIMITS,
  commentProblem,
  filterCounts,
  inspectImage,
  nextStatus,
  normalizeComment,
  precheckImage,
  visibleCases,
} from "./results.rules"

describe("nextStatus", () => {
  it("sets the chosen status and resets on the same one (AC-1, AC-2)", () => {
    expect(nextStatus("open", "failed")).toBe("failed")
    expect(nextStatus("passed", "failed")).toBe("failed")
    expect(nextStatus("failed", "failed")).toBe("open")
  })
})

describe("comments", () => {
  it("allows 5,000 characters, counts characters not code units (AC-5)", () => {
    expect(commentProblem("ä".repeat(5000))).toBeNull()
    expect(commentProblem("😀".repeat(5000))).toBeNull()
    expect(commentProblem("a".repeat(5001))).toMatch(/5,000/)
  })
  it("unifies line breaks and drops control characters", () => {
    expect(normalizeComment("a\r\nb\rc\u0000d\te")).toBe("a\nb\ncd\te")
  })
})

describe("inspectImage (AC-8, AC-9, EC-7)", () => {
  it("recognizes PNG, JPEG and WebP by content", () => {
    expect(inspectImage(png())).toEqual({ ok: true, mime: "image/png" })
    expect(inspectImage(jpeg())).toEqual({ ok: true, mime: "image/jpeg" })
    expect(inspectImage(webp())).toEqual({ ok: true, mime: "image/webp" })
  })
  it("rejects other formats with the reason", () => {
    const gif = new TextEncoder().encode("GIF89a" + "x".repeat(50))
    expect(inspectImage(gif)).toEqual({ ok: false, error: IMAGE_MESSAGES.format })
    const html = new TextEncoder().encode("<html><script>alert(1)</script></html>")
    expect(inspectImage(html)).toEqual({ ok: false, error: IMAGE_MESSAGES.format })
    expect(inspectImage(new Uint8Array())).toEqual({ ok: false, error: IMAGE_MESSAGES.empty })
  })
  it("rejects damaged or disguised images", () => {
    const cut = png().slice(0, 40)
    expect(inspectImage(cut)).toEqual({ ok: false, error: IMAGE_MESSAGES.damaged })
    const fake = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, ...new TextEncoder().encode("<script>alert(1)</script>".repeat(3))])
    expect(inspectImage(fake)).toEqual({ ok: false, error: IMAGE_MESSAGES.damaged })
    expect(inspectImage(jpeg().slice(0, -2))).toEqual({ ok: false, error: IMAGE_MESSAGES.damaged })
    const appended = new Uint8Array([...png(), ...new TextEncoder().encode("<html><script>alert(1)</script>")])
    expect(inspectImage(appended)).toEqual({ ok: false, error: IMAGE_MESSAGES.damaged })
    const w = webp()
    expect(inspectImage(w.slice(0, w.length - 4))).toEqual({ ok: false, error: IMAGE_MESSAGES.damaged })
  })
  it("rejects images over 10 MB", () => {
    const big = new Uint8Array(RESULT_LIMITS.imageBytes + 1)
    expect(inspectImage(big)).toEqual({ ok: false, error: IMAGE_MESSAGES.tooLarge })
  })
})

describe("precheckImage", () => {
  it("names the reason before uploading (AC-9)", () => {
    expect(precheckImage({ type: "image/png", size: 10 }, 0)).toBeNull()
    expect(precheckImage({ type: "image/gif", size: 10 }, 0)).toBe(IMAGE_MESSAGES.format)
    expect(precheckImage({ type: "image/png", size: RESULT_LIMITS.imageBytes + 1 }, 0)).toBe(IMAGE_MESSAGES.tooLarge)
    expect(precheckImage({ type: "image/webp", size: 10 }, 10)).toBe(IMAGE_MESSAGES.tooMany)
  })
})

describe("filters (AC-17, EC-6)", () => {
  const cases = [
    { id: 1, status: "open" as const },
    { id: 2, status: "failed" as const },
    { id: 3, status: "passed" as const },
    { id: 4, status: "open" as const },
  ]
  it("counts every filter", () => {
    expect(filterCounts(cases)).toEqual({ all: 4, open: 2, failed: 1, skipped: 0, passed: 1 })
  })
  it("keeps cases that matched when the filter was chosen", () => {
    const rated = cases.map((c) => (c.id === 1 ? { ...c, status: "passed" as const } : c))
    expect(visibleCases(rated, "open", new Set([1, 4])).map((c) => c.id)).toEqual([1, 4])
    expect(visibleCases(rated, "open", new Set()).map((c) => c.id)).toEqual([4])
    expect(visibleCases(rated, "all", new Set()).map((c) => c.id)).toEqual([1, 2, 3, 4])
  })
})
