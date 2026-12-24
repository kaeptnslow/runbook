import { readFileSync } from "node:fs"
import { join } from "node:path"
import {
  CENTRAL_STYLESHEET,
  checkContrast,
  compareWithDoc,
  findFixedColors,
  formatColorFinding,
  formatContrastFailure,
  findTranslucentContrastColors,
  formatTranslucentFinding,
  scanTranslucentContrastColors,
  parseDocTokens,
  parseThemeTokens,
  scanProject,
} from "./design-checks"

const ROOT = process.cwd()
const css = readFileSync(join(ROOT, CENTRAL_STYLESHEET), "utf8")
const doc = readFileSync(join(ROOT, "docs/design-system.md"), "utf8")

describe("Design system checks on the project", () => {
  it("AC-2: pages and components contain no fixed colour values", () => {
    const findings = scanProject(ROOT)
    expect(findings, findings.map(formatColorFinding).join("\n")).toEqual([])
  })

  it("AC-4: text has 4.5:1 and field/focus borders 3:1 in light and dark", () => {
    const failures = checkContrast(parseThemeTokens(css))
    expect(failures, failures.map(formatContrastFailure).join("\n")).toEqual([])
  })

  it("AC-4: text colours and field/focus borders are not made translucent", () => {
    const findings = scanTranslucentContrastColors(ROOT)
    expect(findings, findings.map(formatTranslucentFinding).join("\n")).toEqual([])
  })

  it("AC-3: the central stylesheet matches docs/design-system.md in light and dark", () => {
    const docTokens = parseDocTokens(doc)
    // Guard: the doc tables were actually read (14 colour rows, 4 status rows).
    expect(Object.keys(docTokens.light).length).toBeGreaterThanOrEqual(24)
    const mismatches = compareWithDoc(parseThemeTokens(css), docTokens)
    expect(
      mismatches,
      mismatches.map((m) => `${m.token} (${m.mode}): doc ${m.doc}, css ${m.css}`).join("\n"),
    ).toEqual([])
  })
})

describe("Fixed colour detection", () => {
  it("finds hex, colour functions and fixed Tailwind colours and names the file", () => {
    const source = [
      'const a = "#ff0000"',
      '<div className="bg-red-500 text-white border-t-slate-200" />',
      "color: rgb(0 0 0); background: oklch(0.5 0 0);",
      '<div className="bg-[#abc]" />',
    ].join("\n")
    const found = findFixedColors("src/components/bad.tsx", source)
    expect(found.map((f) => f.match)).toEqual([
      "#ff0000",
      "bg-red-500",
      "text-white",
      "border-t-slate-200",
      "rgb(",
      "oklch(",
      "#abc",
    ])
    expect(formatColorFinding(found[0])).toContain("src/components/bad.tsx:1")
  })

  it("finds named colours in arbitrary values, styles and CSS", () => {
    const source = [
      'const s = { color: "red" }',
      '<p className="text-[red] bg-[color:tomato]" />',
      "a { background: white; }",
    ].join("\n")
    expect(findFixedColors("src/x.tsx", source).map((f) => f.match)).toEqual([
      '"red"',
      "[red]",
      "[color:tomato]",
      "background: white",
    ])
  })

  it("ignores tokens, issue numbers and similar words", () => {
    const source =
      'className="bg-primary text-passed border-input ring-ring/50 bg-foreground/20" // see #12, fix-red-team'
    expect(findFixedColors("src/x.tsx", source)).toEqual([])
  })
})

describe("Translucent contrast colours", () => {
  it("flags text and field/focus borders with opacity, allows decorative rings", () => {
    const source = 'className="text-foreground/60 border-destructive/50 ring-ring/50 ring-foreground/10 bg-muted/50 ring-destructive/20"'
    expect(findTranslucentContrastColors("src/x.tsx", source).map((f) => f.match)).toEqual([
      "text-foreground/60",
      "border-destructive/50",
      "ring-ring/50",
    ])
  })
})

describe("Contrast check", () => {
  const tokens = {
    light: { foreground: "#777777", background: "#ffffff" },
    dark: { foreground: "#eeeeee", background: "#111111" },
  }

  it("fails a pair below the minimum and names pair, mode and value", () => {
    const failures = checkContrast(tokens, [{ fg: "foreground", bg: "background", min: 4.5 }])
    expect(failures).toHaveLength(1)
    expect(formatContrastFailure(failures[0])).toBe(
      "foreground on background (light): 4.48:1, needs 4.5:1",
    )
  })

  it("throws when a token of a pair is missing", () => {
    expect(() => checkContrast(tokens, [{ fg: "ring", bg: "background", min: 3 }])).toThrow(/ring/)
  })
})

describe("Token parsing", () => {
  it("reads light from :root/.light, dark from .dark and resolves var() references", () => {
    const sample = `:root,\n.light {\n  --a: #111111;\n  --b: var(--a);\n}\n.dark {\n  --a: #EEEEEE;\n}\n`
    const parsed = parseThemeTokens(sample)
    expect(parsed.light).toEqual({ a: "#111111", b: "#111111" })
    expect(parsed.dark.a).toBe("#EEEEEE")
  })

  it("reports a value that differs from the doc", () => {
    const mismatches = compareWithDoc(
      { light: { primary: "#000000" }, dark: { primary: "#7FA8F2" } },
      { light: { primary: "#2B62C4" }, dark: { primary: "#7fa8f2" } },
    )
    expect(mismatches).toEqual([{ mode: "light", token: "primary", doc: "#2B62C4", css: "#000000" }])
  })
})
