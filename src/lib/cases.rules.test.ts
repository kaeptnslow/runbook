import {
  caseProblems,
  groupCases,
  groupKey,
  groupSuggestions,
  instructionsChanged,
  linkify,
  normalizeCaseInput,
  sameContent,
  type CaseInput,
} from "./cases.rules"

const base: CaseInput = {
  kind: "test",
  title: "Log in",
  group: "",
  preparation: "Open the app",
  steps: [{ action: "Click Login", expected: "Form opens" }],
  criterion: "",
  testAccount: "",
}

describe("caseProblems (AC-4)", () => {
  it("needs only a title", () => {
    expect(caseProblems(normalizeCaseInput({ ...base, title: "x", preparation: "", steps: [] }))).toEqual({})
    expect(caseProblems(normalizeCaseInput({ ...base, title: "   " }))).toEqual({ title: "Enter a title" })
  })

  it("enforces every limit at its field, counting characters not code units", () => {
    expect(caseProblems({ ...base, title: "ä".repeat(200) })).toEqual({})
    expect(caseProblems({ ...base, title: "😀".repeat(201) }).title).toMatch(/200/)
    expect(caseProblems({ ...base, group: "g".repeat(61) }).group).toMatch(/60/)
    expect(caseProblems({ ...base, testAccount: "a".repeat(101) }).testAccount).toMatch(/100/)
    expect(caseProblems({ ...base, criterion: "c".repeat(201) }).criterion).toMatch(/200/)
    expect(caseProblems({ ...base, preparation: "p".repeat(5001) }).preparation).toMatch(/5,000/)
    expect(caseProblems({ ...base, preparation: "p".repeat(5000) })).toEqual({})
    const steps = [{ action: "a", expected: "e".repeat(2001) }, { action: "a".repeat(2001), expected: "" }]
    expect(caseProblems({ ...base, steps })).toEqual({
      "steps.0.expected": "Use at most 2,000 characters",
      "steps.1.action": "Use at most 2,000 characters",
    })
    const many = Array.from({ length: 51 }, () => ({ action: "a", expected: "" }))
    expect(caseProblems({ ...base, steps: many }).steps).toMatch(/50 steps/)
    expect(caseProblems({ ...base, steps: many.slice(1) })).toEqual({})
  })

  it("rejects line breaks in single-line fields but keeps them in texts", () => {
    expect(caseProblems({ ...base, title: "a\nb" }).title).toMatch(/Line breaks/)
    expect(caseProblems({ ...base, preparation: "a\nb\tc" })).toEqual({})
  })
})

describe("normalizeCaseInput", () => {
  it("trims, unifies line breaks and drops empty steps", () => {
    const n = normalizeCaseInput({
      ...base,
      title: "  Log in ",
      preparation: " a\r\nb ",
      steps: [{ action: " ", expected: "" }, { action: "x", expected: " y " }],
    })
    expect(n).toMatchObject({ title: "Log in", preparation: "a\nb", steps: [{ action: "x", expected: "y" }] })
  })
})

describe("instructionsChanged (AC-14, AC-15)", () => {
  it("is true only for preparation, steps or expected results", () => {
    expect(instructionsChanged(base, { ...base, preparation: "Other" })).toBe(true)
    expect(instructionsChanged(base, { ...base, steps: [{ action: "Click Login", expected: "Other" }] })).toBe(true)
    expect(instructionsChanged(base, { ...base, steps: [...base.steps, { action: "More", expected: "" }] })).toBe(true)
    expect(instructionsChanged(base, { ...base, steps: [] })).toBe(true)
    const meta: CaseInput = { ...base, title: "New", group: "G", kind: "task", criterion: "c", testAccount: "t" }
    expect(instructionsChanged(base, meta)).toBe(false)
    expect(instructionsChanged(base, { ...base, preparation: " Open the app\r\n" })).toBe(false)
  })

  it("sameContent compares every editable field (AC-16)", () => {
    expect(sameContent(base, { ...base, title: " Log in " })).toBe(true)
    expect(sameContent(base, { ...base, criterion: "AC-1" })).toBe(false)
  })
})

describe("groupCases (AC-7, EC-6)", () => {
  it("sorts groups alphabetically, then General, then all tasks, each in creation order", () => {
    const cases = [
      { id: 1, kind: "test" as const, group: "" },
      { id: 2, kind: "task" as const, group: "Zeta" },
      { id: 3, kind: "test" as const, group: "zeta" },
      { id: 4, kind: "test" as const, group: "Alpha" },
      { id: 5, kind: "test" as const, group: " ZETA " },
      { id: 6, kind: "test" as const, group: "general" },
      { id: 7, kind: "task" as const, group: "" },
    ]
    const sections = groupCases(cases)
    expect(sections.map((s) => [s.label, s.cases.map((c) => c.id)])).toEqual([
      ["Alpha", [4]],
      ["zeta", [3, 5]],
      ["General", [1, 6]],
      ["Tasks", [2, 7]],
    ])
  })

  it("groupKey folds case and surrounding spaces", () => {
    expect(groupKey(" Login ")).toBe(groupKey("LOGIN"))
    expect(groupKey("General")).toBe("")
  })

  it("suggests each existing group once in its first spelling (AC-2)", () => {
    expect(groupSuggestions([{ id: 2, group: "login" }, { id: 1, group: "Login" }, { id: 3, group: "" }, { id: 4, group: "Admin" }])).toEqual(["Admin", "Login"])
  })
})

describe("linkify (AC-9, EC-7)", () => {
  it("turns http and https addresses into links and keeps the rest as text", () => {
    expect(linkify("See https://example.com/a?b=1, then http://x.test.")).toEqual([
      { kind: "text", text: "See " },
      { kind: "link", text: "https://example.com/a?b=1", href: "https://example.com/a?b=1" },
      { kind: "text", text: ", then " },
      { kind: "link", text: "http://x.test", href: "http://x.test" },
      { kind: "text", text: "." },
    ])
  })

  it("keeps balanced brackets and drops an unmatched one", () => {
    expect(linkify("(https://e.test/wiki/A_(b))")[1]).toMatchObject({ href: "https://e.test/wiki/A_(b)" })
  })

  it("never links javascript: or other schemes", () => {
    for (const text of ["javascript:alert(1)", "<a href='javascript:x'>x</a>", "ftp://e.test", "https://"]) {
      expect(linkify(text).every((s) => s.kind === "text")).toBe(true)
    }
  })
})
