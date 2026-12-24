// @vitest-environment node
import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { png } from "@/test/image-fixtures"
import { openDatabase, type Database } from "@/lib/server/database"
import { screenshotFiles, type ScreenshotFiles } from "@/lib/server/screenshot-files"
import * as store from "@/lib/server/store"
import * as cases from "@/lib/server/cases-store"
import * as results from "@/lib/server/results-store"

let db: Database
let files: ScreenshotFiles
let dir: string
vi.mock("@/lib/server/db", () => ({
  getDb: () => db,
  getScreenshotFiles: () => files,
  removeOrphanScreenshots: () => files.sweep(db),
}))

const route = await import("./mcp/route")

/** An MCP client outside the browser: no Origin, no Sec-Fetch-Site. */
const HOST = "runbook.lan:3000"
let nextId = 1

function post(body: unknown, headers: Record<string, string> = {}) {
  return route.POST(
    new Request(`http://${HOST}/api/mcp`, {
      method: "POST",
      headers: {
        host: HOST,
        "content-type": "application/json",
        accept: "application/json, text/event-stream",
        ...headers,
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  )
}

type ToolAnswer = {
  isError?: boolean
  data: Record<string, any>
  content: { type: string; text?: string; data?: string; mimeType?: string }[]
}

async function call(name: string, args: Record<string, unknown>): Promise<ToolAnswer> {
  const res = await post({ jsonrpc: "2.0", id: nextId++, method: "tools/call", params: { name, arguments: args } })
  expect(res.status).toBe(200)
  const body = await res.json()
  expect(body.error).toBeUndefined()
  const result = body.result
  return { isError: result.isError, data: JSON.parse(result.content[0].text), content: result.content }
}

const ok = <T>(r: store.Result<T>): T => {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r.value
}

const P = "shop"
let m1: number

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "runbook-mcp-"))
  db = openDatabase(":memory:")
  files = screenshotFiles(join(dir, "screenshots"))
  ok(store.createProject(db, { id: P, name: "Shop" }))
  ok(store.createProject(db, { id: "other", name: "Other" }))
  m1 = ok(store.createMilestone(db, P, "v1.0")).id
})
afterEach(() => {
  db.close()
  rmSync(dir, { recursive: true, force: true })
})

const login = { key: "login", title: "Log in", steps: [{ action: "Open login", expected: "Form shown" }] }

describe("protocol", () => {
  it("initializes, lists tools and answers notifications with 202", async () => {
    const init = await (
      await post({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } })
    ).json()
    expect(init.result.protocolVersion).toBe("2025-06-18")
    expect(init.result.capabilities.tools).toBeDefined()
    expect((await post({ jsonrpc: "2.0", method: "notifications/initialized" })).status).toBe(202)
    const list = await (await post({ jsonrpc: "2.0", id: 2, method: "tools/list" })).json()
    const names = list.result.tools.map((t: { name: string }) => t.name)
    expect(names).toEqual(
      expect.arrayContaining(["list_milestones", "upsert_cases", "list_cases", "get_case", "set_case_status", "delete_cases", "delete_milestone", "delete_project", "complete_milestone", "reopen_milestone", "create_milestone", "rename_milestone"]),
    )
    for (const t of list.result.tools) expect(t.inputSchema.type).toBe("object")
  })

  it("answers unknown methods, invalid JSON and GET properly", async () => {
    expect((await (await post({ jsonrpc: "2.0", id: 1, method: "nope" })).json()).error.code).toBe(-32601)
    expect((await post("{oops")).status).toBe(400)
    expect((await route.GET()).status).toBe(405)
  })
})

describe("AC-21: foreign web pages", () => {
  it.each([
    [{ origin: "https://evil.example", "sec-fetch-site": "cross-site" }],
    [{ origin: "https://evil.example" }],
    [{ "sec-fetch-site": "cross-site" }],
    [{ host: "evil.example" }],
    [{ "content-type": "text/plain" }],
  ])("refuses %o before reading anything", async (headers) => {
    const res = await post({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_milestones", arguments: { projectId: P } } }, headers)
    expect([403, 415]).toContain(res.status)
    expect(JSON.stringify(await res.json())).not.toContain("v1.0")
  })

  it("refuses a foreign page that tries to change something", async () => {
    const res = await post(
      { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "create_milestone", arguments: { projectId: P, name: "evil" } } },
      { origin: "https://evil.example", "sec-fetch-site": "cross-site" },
    )
    expect(res.status).toBe(403)
    expect(store.getProject(db, P)!.openMilestones).toHaveLength(1)
  })
})

describe("AC-2, AC-3: project ID", () => {
  it("unknown project ID changes nothing and names the reason", async () => {
    const r = await call("upsert_cases", { projectId: "nope", milestone: "v1.0", cases: [login] })
    expect(r.isError).toBe(true)
    expect(r.data.error).toMatch(/Unknown project ID “nope”/)
    expect(cases.listCases(db, m1)).toHaveLength(0)
  })

  it("only sees milestones of its own project", async () => {
    ok(store.createMilestone(db, "other", "v9"))
    const r = await call("list_milestones", { projectId: P })
    expect(r.data.milestones.map((m: { name: string }) => m.name)).toEqual(["v1.0"])
    const foreign = await call("list_cases", { projectId: P, milestone: "v9" })
    expect(foreign.isError).toBe(true)
  })
})

describe("AC-4 to AC-6: milestones", () => {
  it("lists name, state and counts per status", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login, { key: "b", title: "B" }] })
    const id = cases.listCases(db, m1)[0].id
    ok(results.rateCase(db, id, "failed"))
    const r = await call("list_milestones", { projectId: P })
    expect(r.data.milestones[0]).toMatchObject({ name: "v1.0", status: "open", counts: { cases: 2, open: 1, failed: 1, passed: 0, skipped: 0 } })
  })

  it("creates and renames with the PROJ-2 rules", async () => {
    expect((await call("create_milestone", { projectId: P, name: " v1.1 " })).data.milestone.name).toBe("v1.1")
    const dup = await call("create_milestone", { projectId: P, name: "V1.1" })
    expect(dup.isError).toBe(true)
    expect(dup.data.error).toMatch(/already exists/)
    expect((await call("create_milestone", { projectId: P, name: "" })).isError).toBe(true)
    expect((await call("create_milestone", { projectId: P, name: "x".repeat(81) })).data.error).toMatch(/80/)
    expect((await call("rename_milestone", { projectId: P, milestone: "v1.1", newName: "v1.0" })).isError).toBe(true)
    expect((await call("rename_milestone", { projectId: P, milestone: "v1.1", newName: "v2" })).data.milestone.name).toBe("v2")
    expect(store.getProject(db, P)!.openMilestones.map((m) => m.name).sort()).toEqual(["v1.0", "v2"])
  })

  it("completes directly without open/failed cases, else only after confirmation; reopens", async () => {
    ok(store.createMilestone(db, P, "empty"))
    expect((await call("complete_milestone", { projectId: P, milestone: "empty" })).data.completed).toBe(true)

    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const first = await call("complete_milestone", { projectId: P, milestone: "v1.0" })
    expect(first.data).toMatchObject({ completed: false, counts: { open: 1, failed: 0 } })
    expect(store.getMilestone(db, P, m1)!.status).toBe("open")
    // EC-2: the numbers change between preview and confirmation.
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "x", title: "X" }] })
    const stale = await call("complete_milestone", { projectId: P, milestone: "v1.0", confirm: first.data.confirmation })
    expect(stale.isError).toBe(true)
    expect(stale.data.counts).toEqual({ open: 2, failed: 0, failedRuns: 0 })
    expect(store.getMilestone(db, P, m1)!.status).toBe("open")
    const done = await call("complete_milestone", { projectId: P, milestone: "v1.0", confirm: stale.data.confirmation })
    expect(done.data.completed).toBe(true)
    expect(store.getMilestone(db, P, m1)!.status).toBe("completed")
    expect((await call("reopen_milestone", { projectId: P, milestone: "v1.0" })).data.milestone.status).toBe("open")
  })
})

describe("AC-7 to AC-11: entering cases", () => {
  it("saves new, reports changed and unchanged, keeps omitted fields and absent cases", async () => {
    const first = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login, { key: "b", title: "B", group: "Cart" }] })
    expect(first.data).toMatchObject({ created: ["login", "b"], updated: [], unchanged: [] })
    const second = await call("upsert_cases", { projectId: P, milestone: "V1.0", cases: [{ key: "login", title: "Sign in" }, { key: "c", title: "C" }] })
    expect(second.data).toMatchObject({ created: ["c"], updated: ["login"], unchanged: [] })
    const all = cases.listCases(db, m1)
    expect(all).toHaveLength(3)
    const loginCase = all.find((c) => c.key === "login")!
    expect(loginCase.title).toBe("Sign in")
    expect(loginCase.steps).toEqual(login.steps)
    expect(all.find((c) => c.key === "b")!.group).toBe("Cart")
    // EC-1: the same command again creates nothing.
    const again = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "login", title: "Sign in" }, { key: "c", title: "C" }] })
    expect(again.data).toMatchObject({ created: [], updated: [], unchanged: ["login", "c"] })
    expect(cases.listCases(db, m1)).toHaveLength(3)
  })

  it("stores up to 100 cases; more saves nothing and names the limit", async () => {
    const many = (n: number) => Array.from({ length: n }, (_, i) => ({ key: `k${i}`, title: `T${i}` }))
    const over = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: many(101) })
    expect(over.isError).toBe(true)
    expect(over.data.error).toMatch(/100/)
    expect(cases.listCases(db, m1)).toHaveLength(0)
    expect((await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: many(100) })).data.created).toHaveLength(100)
  })

  it("EC-3: an invalid case or a duplicate key saves nothing and names case and reason", async () => {
    const invalid = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login, { key: "long", title: "x".repeat(201) }] })
    expect(invalid.isError).toBe(true)
    expect(invalid.data.error).toMatch(/Case 2 \(key “long”\).*title.*200/)
    const twice = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login, { ...login }] })
    expect(twice.data.error).toMatch(/twice/)
    const noKey = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ title: "No key" }] })
    expect(noKey.data.error).toMatch(/key/)
    const noTitle = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "new" }] })
    expect(noTitle.data.error).toMatch(/title is required/)
    expect(cases.listCases(db, m1)).toHaveLength(0)
    // All or none also when the failing case comes after valid ones that touch the database.
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const mixed = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "login", title: "Renamed" }, { key: "z", title: "" }] })
    expect(mixed.isError).toBe(true)
    expect(cases.listCases(db, m1).map((c) => c.title)).toEqual(["Log in"])
  })

  it("AC-9: changed instructions reopen a rated case, other changes keep the result", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const id = cases.listCases(db, m1)[0].id
    ok(results.rateCase(db, id, "passed"))
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "login", title: "Renamed", group: "Auth" }] })
    expect(cases.getCase(db, id)!.status).toBe("passed")
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "login", preparation: "Clear cookies" }] })
    const after = cases.getCase(db, id)!
    expect(after.status).toBe("open")
    expect(after.changed).toBe(true)
  })

  it("AC-11: unknown milestone creates nothing and names the existing ones", async () => {
    const r = await call("upsert_cases", { projectId: P, milestone: "v1.4", cases: [login] })
    expect(r.isError).toBe(true)
    expect(r.data.error).toMatch(/“v1.0” \(open\)/)
    expect(store.getProject(db, P)!.openMilestones).toHaveLength(1)
  })
})

describe("AC-12, AC-13: reading", () => {
  it("lists with status filter and pages", async () => {
    const many = Array.from({ length: 60 }, (_, i) => ({ key: `k${i}`, title: `T${i}` }))
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: many })
    const id = cases.listCases(db, m1)[3].id
    ok(results.rateCase(db, id, "failed"))
    const failed = await call("list_cases", { projectId: P, milestone: "v1.0", status: "failed" })
    expect(failed.data.cases).toHaveLength(1)
    expect(failed.data.cases[0]).toMatchObject({ key: "k3", title: "T3", status: "failed", origin: "manual", imageCount: 0 })
    expect(failed.data.cases[0].ratedAt).toBeTruthy()
    const p1 = await call("list_cases", { projectId: P, milestone: "v1.0" })
    expect(p1.data).toMatchObject({ total: 60, returned: 50, hasMore: true, nextOffset: 50 })
    const p2 = await call("list_cases", { projectId: P, milestone: "v1.0", offset: 50 })
    expect(p2.data).toMatchObject({ returned: 10, hasMore: false, nextOffset: null })
  })

  it("returns images of the current result as image content, history on request, EC-5", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const id = cases.listCases(db, m1)[0].id
    const first = ok(results.rateCase(db, id, "failed")).result!
    ok(results.addScreenshot(db, files, first.id, png()))
    ok(results.updateComment(db, first.id, "Button missing", 1))
    const second = ok(results.rateCase(db, id, "failed")).result!
    ok(results.addScreenshot(db, files, second.id, png()))
    const withImages = ok(results.addScreenshot(db, files, second.id, png()))

    const list = await call("list_cases", { projectId: P, milestone: "v1.0" })
    expect(list.data.cases[0].imageCount).toBe(2)
    expect(list.content.some((c) => c.type === "image")).toBe(false)

    const plain = await call("get_case", { projectId: P, milestone: "v1.0", key: "login" })
    expect(plain.content.filter((c) => c.type === "image")).toHaveLength(2)
    expect(plain.content.find((c) => c.type === "image")!.mimeType).toBe("image/png")
    expect(plain.data.history).toBeUndefined()

    const full = await call("get_case", { projectId: P, milestone: "v1.0", key: "login", includeHistory: true })
    expect(full.content.filter((c) => c.type === "image")).toHaveLength(3)
    expect(full.data.history).toHaveLength(2)
    expect(full.data.history[1].comment).toBe("Button missing")

    // EC-5: a missing file does not break the answer.
    files.remove(withImages.screenshots[0].token)
    const broken = await call("get_case", { projectId: P, milestone: "v1.0", key: "login" })
    expect(broken.isError).toBeUndefined()
    expect(broken.content.filter((c) => c.type === "image")).toHaveLength(1)
    expect(broken.data.imageWarnings).toHaveLength(1)
    expect(broken.data.case.title).toBe("Log in")
  })
})

describe("AC-14 to AC-17: setting a status", () => {
  async function prepared() {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const id = cases.listCases(db, m1)[0].id
    const failed = ok(results.rateCase(db, id, "failed")).result!
    ok(results.addScreenshot(db, files, failed.id, png()))
    ok(results.updateComment(db, failed.id, "Broken", 1))
    const read = await call("get_case", { projectId: P, milestone: "v1.0", key: "login" })
    return { id, version: read.data.case.version as string }
  }

  it("AC-14: open with a note means ready for retest; earlier comment and images stay in the history", async () => {
    const { id, version } = await prepared()
    const r = await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "open", note: "Fixed the button", version })
    expect(r.data.case).toMatchObject({ status: "open", readyForRetest: true, comment: "Fixed the button", origin: "mcp" })
    const history = ok(results.caseHistory(db, id))
    expect(history[0]).toMatchObject({ status: "open", origin: "mcp", comment: "Fixed the button" })
    expect(history[1]).toMatchObject({ status: "failed", comment: "Broken" })
    expect(history[1].screenshots).toHaveLength(1)
    // EC-1: the same command again adds no second entry.
    const again = await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "open", note: "Fixed the button", version })
    expect(again.isError).toBeUndefined()
    expect(ok(results.caseHistory(db, id))).toHaveLength(2)
    // The next rating removes the hint; the note stays in the history.
    ok(results.rateCase(db, id, "passed"))
    const list = await call("list_cases", { projectId: P, milestone: "v1.0" })
    expect(list.data.cases[0].readyForRetest).toBe(false)
    expect(ok(results.caseHistory(db, id))[1].comment).toBe("Fixed the button")
  })

  it("AC-15: passed/failed/skipped with a reason has origin MCP", async () => {
    const { id, version } = await prepared()
    const r = await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "skipped", note: "Feature removed", version })
    expect(r.data.case).toMatchObject({ status: "skipped", origin: "mcp", comment: "Feature removed" })
    expect(cases.getCase(db, id)!.result).toMatchObject({ origin: "mcp", status: "skipped" })
  })

  it.each([
    [undefined, /note is required/],
    ["   ", /empty/],
    ["x".repeat(5001), /5,000/],
  ])("AC-16: note %#: nothing changes", async (note, reason) => {
    const { id, version } = await prepared()
    const r = await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "open", note, version })
    expect(r.isError).toBe(true)
    expect(r.data.error).toMatch(reason)
    expect(ok(results.caseHistory(db, id))).toHaveLength(1)
  })

  it("AC-16: a reason of exactly 5,000 characters is accepted", async () => {
    const { version } = await prepared()
    const r = await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "passed", note: "y".repeat(5000), version })
    expect(r.isError).toBeUndefined()
  })

  it("AC-17: refused when the case was rated or changed since reading, with the new state", async () => {
    const { id, version } = await prepared()
    ok(results.rateCase(db, id, "passed"))
    const r = await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "open", note: "Retest", version })
    expect(r.isError).toBe(true)
    expect(r.data.current).toMatchObject({ status: "passed" })
    expect(cases.getCase(db, id)!.status).toBe("passed")
    // A comment change by the operator also counts.
    const fresh = r.data.current.version
    const latest = cases.getCase(db, id)!.result!
    ok(results.updateComment(db, latest.id, "Looks good", latest.commentRevision))
    expect((await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "open", note: "Retest", version: fresh })).isError).toBe(true)
    expect((await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "open", note: "Retest" })).data.error).toMatch(/version is required/)
  })
})

describe("AC-18 to AC-20: deleting and protection", () => {
  it("AC-18: deleting cases needs a second, confirming command; EC-2 changed numbers", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login, { key: "b", title: "B" }] })
    const id = cases.listCases(db, m1)[0].id
    const rated = ok(results.rateCase(db, id, "failed")).result!
    ok(results.addScreenshot(db, files, rated.id, png()))
    const preview = await call("delete_cases", { projectId: P, milestone: "v1.0", keys: ["login"] })
    expect(preview.data).toMatchObject({ deleted: false, counts: { cases: 1, results: 1, images: 1 } })
    expect(preview.data.message).toMatch(/permanently/)
    expect(cases.listCases(db, m1)).toHaveLength(2)
    ok(results.rateCase(db, id, "passed"))
    const stale = await call("delete_cases", { projectId: P, milestone: "v1.0", keys: ["login"], confirm: preview.data.confirmation })
    expect(stale.isError).toBe(true)
    expect(stale.data.counts.results).toBe(2)
    expect(cases.listCases(db, m1)).toHaveLength(2)
    const done = await call("delete_cases", { projectId: P, milestone: "v1.0", keys: ["login"], confirm: stale.data.confirmation })
    expect(done.data.deleted).toBe(true)
    expect(cases.listCases(db, m1).map((c) => c.key)).toEqual(["b"])
    expect(db.prepare("SELECT COUNT(*) AS n FROM screenshots").get()).toEqual({ n: 0 })
    const unknown = await call("delete_cases", { projectId: P, milestone: "v1.0", keys: ["nope"] })
    expect(unknown.data.error).toMatch(/“nope”/)
  })

  it("AC-18: deleting a milestone in two steps", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const preview = await call("delete_milestone", { projectId: P, milestone: "v1.0" })
    expect(preview.data.counts).toMatchObject({ cases: 1 })
    expect(store.getMilestone(db, P, m1)).not.toBeNull()
    expect((await call("delete_milestone", { projectId: P, milestone: "v1.0", confirm: "wrong" })).isError).toBe(true)
    await call("delete_milestone", { projectId: P, milestone: "v1.0", confirm: preview.data.confirmation })
    expect(store.getMilestone(db, P, m1)).toBeNull()
  })

  it("AC-19: deleting the project needs the exact project ID and takes completed milestones", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    ok(store.createMilestone(db, P, "old"))
    await call("complete_milestone", { projectId: P, milestone: "old" })
    const preview = await call("delete_project", { projectId: P })
    expect(preview.data.counts).toMatchObject({ milestones: 2, completedMilestones: 1, cases: 1 })
    const wrongId = await call("delete_project", { projectId: P, confirm: preview.data.confirmation, confirmProjectId: "SHOP" })
    expect(wrongId.isError).toBe(true)
    expect(store.getProject(db, P)).not.toBeNull()
    const done = await call("delete_project", { projectId: P, confirm: preview.data.confirmation, confirmProjectId: P })
    expect(done.data.deleted).toBe(true)
    expect(store.getProject(db, P)).toBeNull()
    expect(store.getProject(db, "other")).not.toBeNull()
  })

  it("AC-20: a completed milestone refuses changes and deletions, but can be reopened", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const read = await call("get_case", { projectId: P, milestone: "v1.0", key: "login" })
    const preview = await call("complete_milestone", { projectId: P, milestone: "v1.0" })
    await call("complete_milestone", { projectId: P, milestone: "v1.0", confirm: preview.data.confirmation })
    const attempts = [
      await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "login", title: "X" }] }),
      await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "passed", note: "ok", version: read.data.case.version }),
      await call("delete_cases", { projectId: P, milestone: "v1.0", keys: ["login"] }),
      await call("delete_milestone", { projectId: P, milestone: "v1.0" }),
      await call("rename_milestone", { projectId: P, milestone: "v1.0", newName: "v1" }),
    ]
    for (const r of attempts) {
      expect(r.isError).toBe(true)
      expect(r.data.error).toMatch(/completed/)
    }
    expect(cases.listCases(db, m1)[0].title).toBe("Log in")
    expect((await call("reopen_milestone", { projectId: P, milestone: "v1.0" })).data.milestone.status).toBe("open")
  })
})

describe("QA findings", () => {
  it("EC-2: swapped content with equal numbers is not deleted", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const preview = await call("delete_milestone", { projectId: P, milestone: "v1.0" })
    const old = cases.listCases(db, m1)[0].id
    ok(cases.deleteCases(db, m1, [old]))
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "new", title: "New" }] })
    const r = await call("delete_milestone", { projectId: P, milestone: "v1.0", confirm: preview.data.confirmation })
    expect(r.isError).toBe(true)
    expect(store.getMilestone(db, P, m1)).not.toBeNull()
  })

  it("EC-2: completing with swapped open cases needs a new confirmation", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const preview = await call("complete_milestone", { projectId: P, milestone: "v1.0" })
    ok(results.rateCase(db, cases.listCases(db, m1)[0].id, "passed"))
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "new", title: "New" }] })
    const r = await call("complete_milestone", { projectId: P, milestone: "v1.0", confirm: preview.data.confirmation })
    expect(r.isError).toBe(true)
    expect(store.getMilestone(db, P, m1)!.status).toBe("open")
  })

  it("AC-16: an invisible note counts as empty", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const read = await call("get_case", { projectId: P, milestone: "v1.0", key: "login" })
    const r = await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "passed", note: "\u200b\u0000 ", version: read.data.case.version })
    expect(r.isError).toBe(true)
  })

  it("AC-17: a new image changes the version", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const rated = ok(results.rateCase(db, cases.listCases(db, m1)[0].id, "failed")).result!
    const read = await call("get_case", { projectId: P, milestone: "v1.0", key: "login" })
    ok(results.addScreenshot(db, files, rated.id, png()))
    const r = await call("set_case_status", { projectId: P, milestone: "v1.0", key: "login", status: "open", note: "Fixed", version: read.data.case.version })
    expect(r.isError).toBe(true)
  })

  it("EC-5: a damaged image file is reported, not sent", async () => {
    await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [login] })
    const rated = ok(results.rateCase(db, cases.listCases(db, m1)[0].id, "failed")).result!
    const view = ok(results.addScreenshot(db, files, rated.id, png()))
    files.remove(view.screenshots[0].token)
    files.write(view.screenshots[0].token, new TextEncoder().encode("garbage-not-a-png"))
    const r = await call("get_case", { projectId: P, milestone: "v1.0", key: "login" })
    expect(r.content.some((c) => c.type === "image")).toBe(false)
    expect(r.data.imageWarnings).toHaveLength(1)
  })

  it("refuses lone surrogates and names wrong types", async () => {
    const r = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ key: "\ud800x", title: "X" }] })
    expect(r.data.error).toMatch(/invalid Unicode/)
    expect(cases.listCases(db, m1)).toHaveLength(0)
    expect((await call("list_milestones", { projectId: 5 })).data.error).toMatch(/projectId must be text/)
    expect((await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: [{ title: "X" }] })).data.error).toMatch(/key is required\. Nothing was changed\./)
  })
})


describe("Issue #18: MCP follow-ups from the PROJ-5 acceptance", () => {
  it("AC-7: names the limit of 100 cases and says only once that nothing was saved", async () => {
    const many = Array.from({ length: 101 }, (_, i) => ({ key: `k${i}`, title: `T${i}` }))
    const over = await call("upsert_cases", { projectId: P, milestone: "v1.0", cases: many })
    expect(over.isError).toBe(true)
    expect(over.data.error).toMatch(/100/)
    expect(over.data.error.match(/Nothing was (saved|changed)/g)).toHaveLength(1)
    expect(cases.listCases(db, m1)).toHaveLength(0)
  })

  it("AC-5: renaming to a name in use adds “Nothing was changed.”", async () => {
    ok(store.createMilestone(db, P, "v2"))
    const r = await call("rename_milestone", { projectId: P, milestone: "v2", newName: "V1.0" })
    expect(r.isError).toBe(true)
    expect(r.data.error).toBe("A milestone with this name already exists in this project. Nothing was changed.")
    expect(store.getProject(db, P)!.openMilestones.map((m) => m.name).sort()).toEqual(["v1.0", "v2"])
  })

  it("EC-1: creating an existing open milestone again succeeds and changes nothing", async () => {
    const first = await call("create_milestone", { projectId: P, name: "v1.1" })
    expect(first.data).toMatchObject({ created: true, milestone: { name: "v1.1" } })
    const again = await call("create_milestone", { projectId: P, name: " v1.1 " })
    expect(again.isError).toBeFalsy()
    expect(again.data).toMatchObject({ created: false, alreadyExists: true, milestone: { name: "v1.1", status: "open" } })
    expect(again.data.message).toMatch(/already (existed|exists).*Nothing was changed\./)
    expect(store.getProject(db, P)!.openMilestones.map((m) => m.name).sort()).toEqual(["v1.0", "v1.1"])
  })

  it("EC-1: still refuses a completed milestone or a name that differs only in case", async () => {
    const caseOnly = await call("create_milestone", { projectId: P, name: "V1.0" })
    expect(caseOnly.isError).toBe(true)
    expect(caseOnly.data.error).toMatch(/already exists.*Nothing was changed\./)
    ok(store.createMilestone(db, P, "old"))
    await call("complete_milestone", { projectId: P, milestone: "old" })
    const completed = await call("create_milestone", { projectId: P, name: "old" })
    expect(completed.isError).toBe(true)
    expect(completed.data.error).toMatch(/already exists.*Nothing was changed\./)
    expect(store.getProject(db, P)!.openMilestones.map((m) => m.name)).toEqual(["v1.0"])
  })
})
