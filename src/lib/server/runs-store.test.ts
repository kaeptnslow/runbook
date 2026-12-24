import { mkdtempSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { checkRun, type RunInput } from "../runs.rules"
import { openDatabase, type Database } from "./database"
import * as cases from "./cases-store"
import { contentOfMilestone, failingRuns } from "./milestone-content"
import * as runs from "./runs-store"
import * as store from "./store"

let db: Database
let m: number
beforeEach(() => {
  db = openDatabase(":memory:")
  ok(store.createProject(db, { id: "shop", name: "Shop" }))
  m = ok(store.createMilestone(db, "shop", "v1")).id
})

function ok<T>(r: store.Result<T>): T {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`)
  return r.value
}

let clock = Date.parse("2026-12-24T10:00:00Z")
function record(input: Partial<RunInput> & { key: string }, milestoneId = m) {
  const checked = checkRun({ name: "e2e", passed: 5, failed: 0, skipped: 0, ...input }, new Date(clock += 1000))
  if (!checked.ok) throw new Error(checked.error)
  return runs.recordRun(db, milestoneId, checked.run)
}
const failures = (n: number) => Array.from({ length: n }, (_, i) => ({ name: `t${i}`, message: `m${i}` }))

describe("recording", () => {
  it("stores a run with its details (AC-1, AC-2, AC-4)", () => {
    const { run, replaced } = ok(
      record({ key: "a", failed: 2, failures: failures(2), passedTests: [{ name: "ok" }], version: "1.2", durationSeconds: 3, logUrl: "https://ci.example.com/1" }),
    )
    expect(replaced).toBe(false)
    expect(run).toMatchObject({ outcome: "failed", failed: 2, version: "1.2", durationSeconds: 3, logUrl: "https://ci.example.com/1" })
    expect(run.failures.map((f) => f.name)).toEqual(["t0", "t1"])
    expect(run.passedTests.map((f) => f.name)).toEqual(["ok"])
  })

  it("replaces a run with the same key and name completely, refuses another name (AC-5, EC-1)", () => {
    ok(record({ key: "a", failed: 1, failures: failures(1) }))
    const second = ok(record({ key: "a", name: " E2E ", passed: 7 }))
    expect(second.replaced).toBe(true)
    expect(second.run).toMatchObject({ passed: 7, failed: 0, failures: [] })
    expect(contentOfMilestone(db, m).runs).toBe(1)
    expect(db.prepare("SELECT COUNT(*) AS n FROM run_tests").get()).toEqual({ n: 0 })
    const other = record({ key: "a", name: "unit" })
    expect(other).toMatchObject({ ok: false, status: 422 })
    expect(!other.ok && other.error).toMatch(/already belongs to the run “E2E”.*Nothing was saved/)
    expect(contentOfMilestone(db, m).runs).toBe(1)
  })

  it("never changes manual cases or their progress (AC-7)", () => {
    ok(cases.createCase(db, m, { kind: "test", title: "Login", group: "", preparation: "", steps: [], criterion: "", testAccount: "", key: "c1" }))
    const before = contentOfMilestone(db, m)
    ok(record({ key: "a", failed: 1, failures: failures(1) }))
    const after = contentOfMilestone(db, m)
    expect({ ...after, runs: 0, failedRuns: 0 }).toEqual({ ...before, runs: 0, failedRuns: 0 })
    expect(cases.listCases(db, m).map((c) => c.status)).toEqual(["open"])
  })

  it("refuses record, replace and delete in a completed milestone, reading still works (AC-16)", () => {
    const { run } = ok(record({ key: "a" }))
    ok(store.completeMilestone(db, m))
    expect(record({ key: "b" })).toMatchObject({ ok: false, code: "completed" })
    expect(record({ key: "a" })).toMatchObject({ ok: false, code: "completed" })
    expect(runs.deleteRun(db, run.id)).toMatchObject({ ok: false, code: "completed" })
    expect(runs.latestRuns(db, m)).toHaveLength(1)
  })
})

describe("reading", () => {
  it("shows one row per name with the newest run, failing first, then alphabetical (AC-8, EC-4)", () => {
    ok(record({ key: "u1", name: "unit" }))
    ok(record({ key: "a1", name: "api", failed: 1, failures: failures(1) }))
    ok(record({ key: "e1", name: "e2e", failed: 1, failures: failures(1) }))
    ok(record({ key: "e2", name: " E2E" }))
    ok(record({ key: "b1", name: "build", aborted: true, abortMessage: "compile error", passed: undefined, failed: undefined, skipped: undefined }))
    const latest = runs.latestRuns(db, m)
    expect(latest.map((r) => `${r.name}:${r.outcome}:${r.olderRuns}`)).toEqual([
      "api:failed:0",
      "build:aborted:0",
      "E2E:passed:1",
      "unit:passed:0",
    ])
    expect(contentOfMilestone(db, m).failedRuns).toBe(2)
    expect(failingRuns(db, m).map((r) => r.name)).toEqual(["api", "build"])
  })

  it("orders by the time of the run; on the same time the later entry wins (EC-2)", () => {
    ok(record({ key: "new", ranAt: "2026-12-24T09:00:00Z", failed: 1, failures: failures(1) }))
    ok(record({ key: "old", ranAt: "2026-12-23T09:00:00Z" }))
    expect(runs.latestRuns(db, m)[0].key).toBe("new")
    expect(runs.runsOfName(db, m, "e2e").map((r) => r.key)).toEqual(["new", "old"])
    ok(record({ key: "same", ranAt: "2026-12-24T09:00:00Z" }))
    expect(runs.latestRuns(db, m)[0].key).toBe("same")
  })

  it("moves the next older run up after deleting the newest (EC-7, AC-15)", () => {
    ok(record({ key: "old" }))
    const newest = ok(record({ key: "new", failed: 1, failures: failures(1) })).run
    expect(contentOfMilestone(db, m).failedRuns).toBe(1)
    ok(runs.deleteRun(db, newest.id))
    expect(runs.latestRuns(db, m).map((r) => r.key)).toEqual(["old"])
    expect(contentOfMilestone(db, m)).toMatchObject({ runs: 1, failedRuns: 0 })
    expect(db.prepare("SELECT COUNT(*) AS n FROM run_tests").get()).toEqual({ n: 0 })
    expect(runs.deleteRun(db, newest.id)).toMatchObject({ ok: false, status: 404 })
  })

  it("keeps runs with details after a restart (AC-17)", () => {
    const dir = mkdtempSync(join(tmpdir(), "runbook-runs-"))
    try {
      const file = join(dir, "runbook.db")
      const first = openDatabase(file)
      ok(store.createProject(first, { id: "p", name: "P" }))
      const id = ok(store.createMilestone(first, "p", "v1")).id
      const checked = checkRun({ name: "e2e", key: "k", passed: 1, failed: 1, skipped: 0, failures: failures(1) }, new Date())
      if (!checked.ok) throw new Error(checked.error)
      ok(runs.recordRun(first, id, checked.run))
      first.close()
      const second = openDatabase(file)
      expect(runs.latestRuns(second, id)[0]).toMatchObject({ key: "k", failures: [{ name: "t0", message: "m0" }] })
      second.close()
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})

describe("completing (AC-13, EC-6)", () => {
  it("asks when the newest run of a name failed, even without open cases", () => {
    ok(record({ key: "a", failed: 1, failures: failures(1) }))
    const asked = store.completeMilestone(db, m)
    expect(asked).toMatchObject({ ok: false, code: "confirm", counts: { open: 0, failed: 0, failedRuns: 1 }, failingRuns: [{ name: "e2e", outcome: "failed" }] })
    if (asked.ok || !("runsStamp" in asked)) throw new Error("expected a question")
    ok(store.completeMilestone(db, m, { open: 0, failed: 0, failedRuns: 1, runsStamp: asked.runsStamp }))
    expect(store.getMilestone(db, "shop", m)!.status).toBe("completed")
  })

  it("does not complete when a run arrived while the question was open", () => {
    ok(record({ key: "a", failed: 1, failures: failures(1) }))
    const asked = store.completeMilestone(db, m)
    if (asked.ok || !("runsStamp" in asked)) throw new Error("expected a question")
    ok(record({ key: "b", name: "unit" }))
    const second = store.completeMilestone(db, m, { open: 0, failed: 0, failedRuns: 1, runsStamp: asked.runsStamp })
    expect(second).toMatchObject({ ok: false, code: "confirm", error: store.MESSAGES.countsChanged })
    expect(store.getMilestone(db, "shop", m)!.status).toBe("open")
  })

  it("completes directly when all newest runs passed", () => {
    ok(record({ key: "a", failed: 1, failures: failures(1) }))
    ok(record({ key: "b" }))
    ok(store.completeMilestone(db, m))
  })
})
