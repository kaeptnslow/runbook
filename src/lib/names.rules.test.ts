import { nameKey, nameProblem, normalizeName } from "./names.rules"

describe("names (AC-2, AC-6, AC-7)", () => {
  it("accepts 1 to 80 characters in any spelling", () => {
    for (const name of ["v1.4", "Beta", "x", "ü".repeat(80), "<b>bold</b>"]) {
      expect(nameProblem(normalizeName(name))).toBeNull()
    }
  })
  it("rejects empty, blank, too long and control characters", () => {
    expect(nameProblem(normalizeName("   "))).toBe("Enter a name")
    expect(nameProblem("x".repeat(81))).toBe("Use at most 80 characters")
    expect(nameProblem("a\nb")).toEqual(expect.any(String))
  })
  it("compares names regardless of case", () => {
    expect(nameKey("BETA")).toBe(nameKey("beta"))
    expect(nameKey(" Prüfung ")).toBe(nameKey("PRÜFUNG"))
  })
})
