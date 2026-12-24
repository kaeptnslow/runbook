// @vitest-environment node
import { openDatabase, type Database } from "@/lib/server/database"
import * as store from "@/lib/server/store"
import * as cases from "@/lib/server/cases-store"

let db: Database
vi.mock("@/lib/server/db", () => ({
  getDb: () => db,
  getScreenshotFiles: () => ({ read: () => null, sweep: () => undefined }),
  removeOrphanScreenshots: () => undefined,
}))

const mcp = await import("./mcp/route")
const history = await import("./milestones/[milestoneId]/runs/route")
const runRoute = await import("./runs/[runId]/route")
const complete = await import("./milestones/[milestoneId]/complete/route")

const HOST = "runbook.lan:3000"
let nextId = 1

type ToolAnswer = { isError?: boolean; data: Record<string, any> }

async function call(name: string, args: Record<string, unknown>): Promise<ToolAnswer> {
  const res = await mcp.POST(
    new Request(`http://${HOST}/api/mcp`, {
      method: "POST",
      headers: { host: HOST, "content-type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: nextId++, method: "tools/call", params: { name, arguments: args } }),
    }),
  )
  expect(res.status).toBe(200)
  const body = await res.json()
  expect(body.error).toBeUndefined()
  return { isError: body.result.isError, data: JSON.parse(body.result.content[0].text) }
}

function uiReq(method: string, url = `http://${HOST}/api/x`, body: unknown = {}, headers: Record<string, string> = {}) {
  return new Request(url, {
    method,
    headers: { host: HOST, origin: `http://${HOST}`, "sec-fetch-site": "same-origin", "content-type": "application/json", ...headers },
    body: method === "GET" ? undefined : JSON.stringify(body),
  })
}
const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) })

const ok = <T>(r: store.Result<T>): T => {
  if (!r.ok) throw new Error(JSON.stringify(r))
  return r.value
}

const P = "shop"
let m1: number
const run = (extra: Record<string, unknown> = {}) => ({
  projectId: P,
  milestone: "v1.0",
  name: "e2e",
  key: "ci-1",
  passed: 10,
  failed: 0,
  skipped: 0,
  ...extra,
})
const failures = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `test ${i}`, message: `Expected ${i}` }))

beforeEach(() => {
  db = openDatabase(":memory:")
  ok(store.createProject(db, { id: P, name: "Shop" }))
  ok(store.createProject(db, { id: "other", name: "Other" }))
  m1 = ok(store.createMilestone(db, P, "v1.0")).id
})
afterEach(() => db.close())

describe("MCP: record_run", () => {
  it("is offered in the tool list", async () => {
    const res = await mcp.POST(
      new Request(`http://${HOST}/api/mcp`, {
        method: "POST",
        headers: { host: HOST, "content-type": "application/json" },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }),
      }),
    )
    const names = (await res.json()).result.tools.map((t: { name: string }) => t.name)
    expect(names).toEqual(expect.arrayContaining(["record_run", "list_runs", "get_run", "delete_run"]))
  })

  it("stores a run and replaces it by key (AC-1, AC-5)", async () => {
    const first = await call("record_run", run({ failed: 1, failures: failures(1), version: "1.4.0", durationSeconds: 12 }))
    expect(first.data).toMatchObject({ recorded: true, replaced: false, run: { result: "failed", failed: 1, version: "1.4.0" } })
    const again = await call("record_run", run({ passed: 11 }))
    expect(again.data).toMatchObject({ recorded: true, replaced: true, run: { result: "passed", passed: 11 } })
    const other = await call("record_run", run({ name: "unit" }))
    expect(other.isError).toBe(true)
    expect(other.data.error).toMatch(/already belongs to the run “e2e”/)
    expect(store.getMilestone(db, P, m1)!.content.runs).toBe(1)
  })

  it("names the reason when the failure details do not match (AC-2) or the run is empty (AC-6)", async () => {
    const r = await call("record_run", run({ failed: 2, failures: failures(1) }))
    expect(r.isError).toBe(true)
    expect(r.data.error).toMatch(/failed is 2, but 1 failures were described.*Nothing was saved/)
    const empty = await call("record_run", run({ passed: 0 }))
    expect(empty.data.error).toMatch(/without a single test/)
    const aborted = await call("record_run", run({ key: "b", passed: undefined, failed: undefined, skipped: undefined, aborted: true, abortMessage: "Build failed" }))
    expect(aborted.data.run).toMatchObject({ result: "did-not-finish", resultLabel: "Did not finish", abortMessage: "Build failed" })
    expect(store.getMilestone(db, P, m1)!.content.runs).toBe(1)
  })

  it("rejects an unknown project or milestone and a future time (AC-2 of PROJ-5, EC-8)", async () => {
    expect((await call("record_run", run({ projectId: "nope" }))).data.error).toMatch(/Unknown project ID/)
    expect((await call("record_run", run({ milestone: "v9" }))).data.error).toMatch(/not found/)
    const future = new Date(Date.now() + 10 * 60 * 1000).toISOString()
    expect((await call("record_run", run({ ranAt: future }))).data.error).toMatch(/5 minutes in the future/)
    expect((await call("record_run", run({ ranAt: "2026-13-01T00:00:00Z" }))).data.error).toMatch(/not a valid time/)
  })

  it("refuses record and delete in a completed milestone, list still works (AC-16)", async () => {
    await call("record_run", run())
    ok(store.completeMilestone(db, m1))
    const r = await call("record_run", run({ key: "b" }))
    expect(r.data.error).toMatch(/completed and read-only.*Nothing was saved/)
    expect((await call("delete_run", { projectId: P, milestone: "v1.0", key: "ci-1" })).data.error).toMatch(/completed/)
    expect((await call("list_runs", { projectId: P, milestone: "v1.0" })).data.runs).toHaveLength(1)
  })

  it("leaves manual cases untouched (AC-7)", async () => {
    ok(cases.createCase(db, m1, { kind: "test", title: "Login", group: "", preparation: "", steps: [], criterion: "", testAccount: "", key: "c1" }))
    await call("record_run", run({ failed: 1, failures: failures(1) }))
    expect(store.getMilestone(db, P, m1)!.content).toMatchObject({ cases: 1, open: 1, failed: 0, runs: 1, failedRuns: 1 })
  })
})

describe("MCP: reading and deleting (AC-14, AC-15)", () => {
  it("lists the newest run per name with optional history and details, in pages", async () => {
    await call("record_run", run({ key: "e-old", ranAt: "2026-12-01T10:00:00Z" }))
    await call("record_run", run({ key: "e-new", ranAt: "2026-12-02T10:00:00Z", failed: 1, failures: failures(1) }))
    await call("record_run", run({ key: "u", name: "unit" }))
    const plain = await call("list_runs", { projectId: P, milestone: "v1.0" })
    expect(plain.data).toMatchObject({ total: 2, hasMore: false, failedNames: 1 })
    expect(plain.data.runs.map((r: any) => `${r.name}:${r.key}:${r.olderRuns}`)).toEqual(["e2e:e-new:1", "unit:u:0"])
    expect(plain.data.runs[0].failures).toBeUndefined()
    const full = await call("list_runs", { projectId: P, milestone: "v1.0", name: "E2E", includeHistory: true, includeDetails: true })
    expect(full.data.runs).toHaveLength(1)
    expect(full.data.runs[0].failures).toEqual([{ name: "test 0", message: "Expected 0" }])
    expect(full.data.runs[0].history.map((r: any) => r.key)).toEqual(["e-old"])
    const paged = await call("list_runs", { projectId: P, milestone: "v1.0", limit: 1 })
    expect(paged.data).toMatchObject({ returned: 1, hasMore: true, nextOffset: 1 })
    const got = await call("get_run", { projectId: P, milestone: "v1.0", key: "e-new" })
    expect(got.data.run).toMatchObject({ key: "e-new", result: "failed" })
    expect((await call("get_run", { projectId: "other", milestone: "v1.0", key: "e-new" })).isError).toBe(true)
  })

  it("shows how many failures have details (AC-3)", async () => {
    await call("record_run", run({ failed: 250, failures: failures(100) }))
    const got = await call("get_run", { projectId: P, milestone: "v1.0", key: "ci-1" })
    expect(got.data.run.failuresNote).toBe("100 of 250 failures shown")
    expect(got.data.run.failures).toHaveLength(100)
  })

  it("deletes in two steps", async () => {
    await call("record_run", run({ failed: 1, failures: failures(1) }))
    const preview = await call("delete_run", { projectId: P, milestone: "v1.0", key: "ci-1" })
    expect(preview.data).toMatchObject({ deleted: false, needsConfirmation: true, counts: { runs: 1, tests: 1 } })
    expect(store.getMilestone(db, P, m1)!.content.runs).toBe(1)
    expect((await call("delete_run", { projectId: P, milestone: "v1.0", key: "ci-1", confirm: "wrong" })).isError).toBe(true)
    const done = await call("delete_run", { projectId: P, milestone: "v1.0", key: "ci-1", confirm: preview.data.confirmation })
    expect(done.data.deleted).toBe(true)
    expect(store.getMilestone(db, P, m1)!.content.runs).toBe(0)
  })
})

describe("completing with failed runs (AC-13, EC-6)", () => {
  it("MCP: names the failed runs and completes only after confirmation; a new run stops it", async () => {
    await call("record_run", run({ failed: 2, failures: failures(2) }))
    const first = await call("complete_milestone", { projectId: P, milestone: "v1.0" })
    expect(first.data).toMatchObject({ completed: false, counts: { open: 0, failed: 0, failedRuns: 1 }, failedRuns: [{ name: "e2e", result: "failed", failed: 2 }] })
    expect(first.data.message).toMatch(/^Milestone “v1.0” has failed automated runs: the newest run failed for 1 name: “e2e” \(2 failed\)\./)
    await call("record_run", run({ key: "u", name: "unit" }))
    const stale = await call("complete_milestone", { projectId: P, milestone: "v1.0", confirm: first.data.confirmation })
    expect(stale.isError).toBe(true)
    expect(store.getMilestone(db, P, m1)!.status).toBe("open")
    const done = await call("complete_milestone", { projectId: P, milestone: "v1.0", confirm: stale.data.confirmation })
    expect(done.data.completed).toBe(true)
  })

  it("a passing run arriving while the question is open stops the completion (EC-6)", async () => {
    await call("record_run", run({ failed: 1, failures: failures(1) }))
    const first = await call("complete_milestone", { projectId: P, milestone: "v1.0" })
    await call("record_run", run({ key: "ci-2" }))
    const stale = await call("complete_milestone", { projectId: P, milestone: "v1.0", confirm: first.data.confirmation })
    expect(stale.isError).toBe(true)
    expect(store.getMilestone(db, P, m1)!.status).toBe("open")

    const p = ctx({ milestoneId: String(m1) })
    await call("record_run", run({ key: "ci-3", failed: 1, failures: failures(1) }))
    const body = await (await complete.POST(uiReq("POST"), p)).json()
    await call("record_run", run({ key: "ci-4" }))
    const expected = { ...body.counts, runsStamp: body.runsStamp }
    const again = await complete.POST(uiReq("POST", undefined, { expected }), p)
    expect(again.status).toBe(409)
    const now = await again.json()
    expect(now).toMatchObject({ counts: { failedRuns: 0 }, failingRuns: [] })
    expect(store.getMilestone(db, P, m1)!.status).toBe("open")
    expect((await complete.POST(uiReq("POST", undefined, { expected: { ...now.counts, runsStamp: now.runsStamp } }), p)).status).toBe(200)
  })

  it("UI: asks with the failed runs, then completes with the shown state", async () => {
    await call("record_run", run({ aborted: true, abortMessage: "Build failed", passed: undefined, failed: undefined, skipped: undefined }))
    const p = ctx({ milestoneId: String(m1) })
    const asked = await complete.POST(uiReq("POST"), p)
    expect(asked.status).toBe(409)
    const body = await asked.json()
    expect(body).toMatchObject({ code: "confirm", counts: { failedRuns: 1 }, failingRuns: [{ name: "e2e", outcome: "aborted" }] })
    const expected = { ...body.counts, runsStamp: body.runsStamp }
    expect((await complete.POST(uiReq("POST", undefined, { expected }), p)).status).toBe(200)
  })

  it("no runs: no extra question", async () => {
    expect((await complete.POST(uiReq("POST"), ctx({ milestoneId: String(m1) }))).status).toBe(200)
  })
})

describe("UI endpoints", () => {
  it("returns the runs of a name newest first (AC-10)", async () => {
    await call("record_run", run({ key: "a", ranAt: "2026-12-01T10:00:00Z" }))
    await call("record_run", run({ key: "b", ranAt: "2026-12-02T10:00:00Z" }))
    const res = await history.GET(uiReq("GET", `http://${HOST}/api/milestones/${m1}/runs?name=E2E`), ctx({ milestoneId: String(m1) }))
    expect((await res.json()).runs.map((r: { key: string }) => r.key)).toEqual(["b", "a"])
    const missing = await history.GET(uiReq("GET", `http://${HOST}/api/milestones/999/runs?name=e2e`), ctx({ milestoneId: "999" }))
    expect(missing.status).toBe(404)
  })

  it("deletes a run, refuses foreign pages and completed milestones (AC-15, AC-16)", async () => {
    const recorded = await call("record_run", run())
    void recorded
    const id = (db.prepare("SELECT id FROM automated_runs").get() as { id: number }).id
    const p = ctx({ runId: String(id) })
    const foreign = await runRoute.DELETE(uiReq("DELETE", undefined, {}, { origin: "https://evil.example", "sec-fetch-site": "cross-site" }), p)
    expect(foreign.status).toBe(403)
    ok(store.completeMilestone(db, m1))
    expect((await runRoute.DELETE(uiReq("DELETE"), p)).status).toBe(409)
    ok(store.reopenMilestone(db, m1))
    expect((await runRoute.DELETE(uiReq("DELETE"), p)).status).toBe(200)
    expect((await runRoute.DELETE(uiReq("DELETE"), p)).status).toBe(404)
  })
})
