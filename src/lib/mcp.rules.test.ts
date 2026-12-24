import { caseVersion, confirmationToken, isReadyForRetest, isSetViaMcp, noteProblem, page } from "./mcp.rules"

describe("MCP rules", () => {
  it("AC-17: the version changes with revision, result and comment", () => {
    const base = { revision: 1, resultId: 4, commentRevision: 1 }
    const v = caseVersion(base)
    expect(caseVersion({ ...base, revision: 2 })).not.toBe(v)
    expect(caseVersion({ ...base, resultId: 5 })).not.toBe(v)
    expect(caseVersion({ ...base, commentRevision: 2 })).not.toBe(v)
    expect(caseVersion({ revision: 1, resultId: null, commentRevision: null })).toBe("1.0.0.0")
  })

  it("EC-2: the confirmation depends on action, target and numbers, not on their order", () => {
    const t = confirmationToken("delete", "p/1", { cases: 2, images: 1 })
    expect(t).toMatch(/^[0-9a-f]{16}$/)
    expect(confirmationToken("delete", "p/1", { images: 1, cases: 2 })).toBe(t)
    expect(confirmationToken("delete", "p/1", { cases: 3, images: 1 })).not.toBe(t)
    expect(confirmationToken("delete", "p/2", { cases: 2, images: 1 })).not.toBe(t)
    expect(confirmationToken("complete", "p/1", { cases: 2, images: 1 })).not.toBe(t)
  })

  it("AC-16: a note is required, not blank and at most 5,000 characters", () => {
    expect(noteProblem(undefined, "note")).toMatch(/required/)
    expect(noteProblem(" \n ", "reason")).toMatch(/empty/)
    expect(noteProblem("😀".repeat(5000), "note")).toBeNull()
    expect(noteProblem("x".repeat(5001), "note")).toMatch(/5,000/)
  })

  it("AC-14/AC-15: recognizes hints from the newest result", () => {
    expect(isReadyForRetest({ status: "open", origin: "mcp" })).toBe(true)
    expect(isReadyForRetest({ status: "open", origin: "change" })).toBe(false)
    expect(isSetViaMcp({ status: "failed", origin: "mcp" })).toBe(true)
    expect(isSetViaMcp({ status: "open", origin: "mcp" })).toBe(false)
    expect(isSetViaMcp(null)).toBe(false)
  })

  it("AC-12: pages say whether more follow", () => {
    const items = Array.from({ length: 5 }, (_, i) => i)
    expect(page(items, 0, 2)).toMatchObject({ items: [0, 1], hasMore: true, nextOffset: 2, total: 5 })
    expect(page(items, 4, 2)).toMatchObject({ items: [4], hasMore: false, nextOffset: null })
    expect(page(items, 9, 2)).toMatchObject({ items: [], hasMore: false, returned: 0 })
  })
})
