import type { CaseInput } from "../cases.rules"
import { openDatabase, type Database } from "./database"
import * as cases from "./cases-store"
import { contentOfMilestone } from "./milestone-content"
import * as store from "./store"

let db: Database
let m1: number
let m2: number

const ok = <T>(r: store.Result<T>): T => {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`)
  return r.value
}

const input = (over: Partial<CaseInput & { key: string; requestId: string }> = {}) => ({
  kind: "test" as const,
  title: "Log in",
  group: "",
  preparation: "",
  steps: [],
  criterion: "",
  testAccount: "",
  key: "",
  ...over,
})

beforeEach(() => {
  db = openDatabase(":memory:")
  ok(store.createProject(db, { id: "shop", name: "Shop" }))
  m1 = ok(store.createMilestone(db, "shop", "v1")).id
  m2 = ok(store.createMilestone(db, "shop", "v2")).id
})

describe("create (AC-1, AC-5, EC-3)", () => {
  it("creates an open test with an automatic, project-wide sequential key", () => {
    const a = ok(cases.createCase(db, m1, input()))
    const b = ok(cases.createCase(db, m2, input()))
    expect(a).toMatchObject({ kind: "test", status: "open", group: "", key: "case-1" })
    expect(b.key).toBe("case-2")
  })

  it("skips a number that a custom key already uses in the project", () => {
    ok(cases.createCase(db, m2, input({ key: "case-1" })))
    expect(ok(cases.createCase(db, m1, input())).key).toBe("case-2")
  })

  it("allows a custom key only once per milestone", () => {
    ok(cases.createCase(db, m1, input({ key: "login" })))
    expect(cases.createCase(db, m1, input({ key: "login" }))).toMatchObject({
      ok: false,
      status: 409,
      fieldErrors: { key: "This ID is already used in this milestone" },
    })
    ok(cases.createCase(db, m2, input({ key: "login" })))
  })

  it("creates exactly one case for a repeated request ID", () => {
    const a = ok(cases.createCase(db, m1, input({ requestId: "req-12345678" })))
    const b = ok(cases.createCase(db, m1, input({ requestId: "req-12345678" })))
    expect(b.id).toBe(a.id)
    expect(cases.listCases(db, m1)).toHaveLength(1)
  })

  it("counts cases as open in the milestone content (AC-11)", () => {
    ok(cases.createCase(db, m1, input()))
    ok(cases.createCase(db, m1, input({ kind: "task" })))
    expect(contentOfMilestone(db, m1)).toMatchObject({ cases: 2, open: 2, passed: 0 })
    expect(contentOfMilestone(db, m2)).toMatchObject({ cases: 0 })
  })
})

describe("update (AC-13 to AC-16, EC-1, EC-2)", () => {
  it("changes everything but the key and raises the instructions revision only for instructions", () => {
    const c = ok(cases.createCase(db, m1, input({ preparation: "a" })))
    const renamed = ok(cases.updateCase(db, c.id, { ...input({ title: "New", group: "G", kind: "task", criterion: "c", testAccount: "t" }), preparation: "a", expectedRevision: 1 }))
    expect(renamed).toMatchObject({ title: "New", group: "G", kind: "task", key: "case-1", revision: 2, instructionsRevision: 1 })
    const changed = ok(cases.updateCase(db, c.id, { ...input({ title: "New", group: "G", kind: "task", criterion: "c", testAccount: "t" }), preparation: "b", expectedRevision: 2 }))
    expect(changed).toMatchObject({ revision: 3, instructionsRevision: 2 })
  })

  it("leaves everything unchanged when nothing differs, even from an older window", () => {
    const c = ok(cases.createCase(db, m1, input()))
    const same = ok(cases.updateCase(db, c.id, { ...input(), expectedRevision: 1 }))
    expect(same).toEqual(c)
  })

  it("refuses a save based on an older revision and returns the current case", () => {
    const c = ok(cases.createCase(db, m1, input()))
    ok(cases.updateCase(db, c.id, { ...input({ title: "First window" }), expectedRevision: 1 }))
    const second = cases.updateCase(db, c.id, { ...input({ title: "Second window" }), expectedRevision: 1 })
    expect(second).toMatchObject({ ok: false, status: 409, code: "stale", current: { title: "First window" } })
  })

  it("reports a deleted case and creates nothing", () => {
    const c = ok(cases.createCase(db, m1, input()))
    ok(cases.deleteCases(db, m1, [c.id]))
    expect(cases.updateCase(db, c.id, { ...input(), expectedRevision: 1 })).toMatchObject({ status: 404, error: "This case no longer exists" })
    expect(cases.listCases(db, m1)).toHaveLength(0)
  })
})

describe("move and delete (AC-17 to AC-20, EC-2, EC-4, EC-5)", () => {
  it("moves cases with content and key", () => {
    const a = ok(cases.createCase(db, m1, input({ preparation: "p", steps: [{ action: "s", expected: "e" }] })))
    const b = ok(cases.createCase(db, m1, input()))
    expect(ok(cases.moveCases(db, m1, [a.id, b.id], m2))).toEqual({ moved: 2 })
    expect(cases.listCases(db, m1)).toHaveLength(0)
    expect(cases.listCases(db, m2)).toEqual([{ ...a, milestoneId: m2 }, { ...b, milestoneId: m2 }])
  })

  it("moves nothing when a key exists in the target and names the cases", () => {
    const a = ok(cases.createCase(db, m1, input({ key: "login", title: "A" })))
    const b = ok(cases.createCase(db, m1, input()))
    ok(cases.createCase(db, m2, input({ key: "login" })))
    const r = cases.moveCases(db, m1, [a.id, b.id], m2)
    expect(r).toMatchObject({ ok: false, status: 409, code: "conflict", cases: [{ id: a.id, title: "A", key: "login" }] })
    expect(!r.ok && r.error).toContain("A (login)")
    expect(cases.listCases(db, m1)).toHaveLength(2)
  })

  it("moves nothing when a case is gone, the target is completed or in another project", () => {
    const a = ok(cases.createCase(db, m1, input()))
    expect(cases.moveCases(db, m1, [a.id, 999], m2)).toMatchObject({ status: 404 })
    ok(store.completeMilestone(db, m2))
    expect(cases.moveCases(db, m1, [a.id], m2)).toMatchObject({ code: "completed" })
    ok(store.createProject(db, { id: "other", name: "Other" }))
    const foreign = ok(store.createMilestone(db, "other", "x")).id
    expect(cases.moveCases(db, m1, [a.id], foreign)).toMatchObject({ status: 400 })
    expect(cases.listCases(db, m1)).toHaveLength(1)
  })

  it("deletes all or none", () => {
    const a = ok(cases.createCase(db, m1, input()))
    const b = ok(cases.createCase(db, m1, input()))
    expect(cases.deleteCases(db, m1, [a.id, 999])).toMatchObject({ status: 404 })
    expect(cases.listCases(db, m1)).toHaveLength(2)
    expect(ok(cases.deleteCases(db, m1, [a.id, b.id]))).toEqual({ deleted: 2 })
    expect(cases.listCases(db, m1)).toHaveLength(0)
  })

  it("refuses every change in a completed milestone but keeps the cases readable", () => {
    const a = ok(cases.createCase(db, m1, input()))
    store.completeMilestone(db, m1, { open: 1, failed: 0 })
    expect(cases.createCase(db, m1, input())).toMatchObject({ code: "completed" })
    expect(cases.updateCase(db, a.id, { ...input({ title: "x" }), expectedRevision: 1 })).toMatchObject({ code: "completed" })
    expect(cases.moveCases(db, m1, [a.id], m2)).toMatchObject({ code: "completed" })
    expect(cases.deleteCases(db, m1, [a.id])).toMatchObject({ code: "completed" })
    expect(cases.listCases(db, m1)).toHaveLength(1)
  })

  it("removes cases with their milestone", () => {
    ok(cases.createCase(db, m1, input()))
    ok(store.deleteMilestone(db, m1, { cases: 1, runs: 0 }))
    expect(db.prepare("SELECT COUNT(*) AS n FROM test_cases").get()).toMatchObject({ n: 0 })
  })

  it("lists other open milestones as move targets (EC-9)", () => {
    expect(cases.moveTargets(db, "shop", m1)).toEqual([{ id: m2, name: "v2" }])
    ok(store.completeMilestone(db, m2))
    expect(cases.moveTargets(db, "shop", m1)).toEqual([])
  })
})

describe("QA follow-ups", () => {
  it("changes only the fields that are sent and checks the merged case", () => {
    const c = ok(cases.createCase(db, m1, input({ group: "G", preparation: "p", steps: [{ action: "a", expected: "e" }] })))
    const renamed = ok(cases.updateCase(db, c.id, { title: "Partial", expectedRevision: 1 }))
    expect(renamed).toMatchObject({ title: "Partial", group: "G", preparation: "p", instructionsRevision: 1 })
    expect(cases.updateCase(db, c.id, { title: " ", expectedRevision: 2 })).toMatchObject({ status: 400, fieldErrors: { title: "Enter a title" } })
  })

  it("does not reuse a request ID across milestones", () => {
    ok(cases.createCase(db, m1, input({ requestId: "same-request" })))
    expect(cases.createCase(db, m2, input({ requestId: "same-request" }))).toMatchObject({ ok: false, status: 400 })
    ok(store.completeMilestone(db, m2))
    expect(cases.createCase(db, m2, input({ requestId: "same-request" }))).toMatchObject({ code: "completed" })
  })
})

describe("Issue #18: message when one of several cases to move is gone", () => {
  it("says that one of the selected cases no longer exists and nothing was moved", () => {
    const a = ok(cases.createCase(db, m1, input()))
    const b = ok(cases.createCase(db, m1, input()))
    expect(cases.moveCases(db, m1, [a.id, b.id, 999], m2)).toMatchObject({
      ok: false,
      status: 404,
      error: "One of the selected cases no longer exists. Nothing was moved.",
    })
    expect(cases.listCases(db, m1)).toHaveLength(2)
    expect(cases.listCases(db, m2)).toHaveLength(0)
  })

  it("keeps the PROJ-3 EC-2 text for a single case", () => {
    expect(cases.moveCases(db, m1, [999], m2)).toMatchObject({
      ok: false,
      status: 404,
      error: "This case no longer exists",
    })
  })
})
