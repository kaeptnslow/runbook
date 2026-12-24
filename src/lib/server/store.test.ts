import { openDatabase, type Database } from "./database"
import * as store from "./store"

let db: Database
beforeEach(() => {
  db = openDatabase(":memory:")
})

const ok = <T>(r: store.Result<T>): T => {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`)
  return r.value
}

describe("projects", () => {
  it("creates, lists alphabetically and renames without changing the ID (AC-4, AC-15)", () => {
    ok(store.createProject(db, { id: "zeta", name: "zeta" }))
    ok(store.createProject(db, { id: "web-shop", name: "Web Shop" }))
    ok(store.createProject(db, { id: "alpha", name: "alpha" }))
    expect(store.listProjects(db).map((p) => p.name)).toEqual(["alpha", "Web Shop", "zeta"])
    ok(store.renameProject(db, "web-shop", "Online Shop"))
    expect(store.getProject(db, "web-shop")?.name).toBe("Online Shop")
  })

  it("rejects a used ID, also on a double create (AC-3, EC-1, EC-2)", () => {
    ok(store.createProject(db, { id: "web-shop", name: "Web Shop" }))
    const second = store.createProject(db, { id: "web-shop", name: "Other" })
    expect(second).toMatchObject({ ok: false, status: 409, fieldErrors: { id: "This ID is already in use" } })
    expect(store.listProjects(db)).toHaveLength(1)
    expect(store.getProject(db, "web-shop")?.name).toBe("Web Shop")
  })

  it("deletes the project with all milestones only with the exact ID and current numbers (AC-14, EC-4)", () => {
    ok(store.createProject(db, { id: "web-shop", name: "Web Shop" }))
    const m = ok(store.createMilestone(db, "web-shop", "v1"))
    ok(store.createMilestone(db, "web-shop", "v2"))
    ok(store.completeMilestone(db, m.id))
    expect(store.projectDeletionCounts(db, "web-shop")).toEqual({ milestones: 2, completed: 1, cases: 0, runs: 0 })

    expect(
      store.deleteProject(db, "web-shop", { confirmId: "web-sho", expected: { milestones: 2, cases: 0, runs: 0 } }),
    ).toMatchObject({ ok: false, status: 400 })
    expect(
      store.deleteProject(db, "web-shop", { confirmId: "web-shop", expected: { milestones: 1, cases: 0, runs: 0 } }),
    ).toMatchObject({ ok: false, status: 409, code: "confirm", counts: { milestones: 2 } })
    expect(store.getProject(db, "web-shop")).not.toBeNull()

    ok(store.deleteProject(db, "web-shop", { confirmId: "web-shop", expected: { milestones: 2, cases: 0, runs: 0 } }))
    expect(store.getProject(db, "web-shop")).toBeNull()
    expect(db.prepare("SELECT COUNT(*) AS n FROM milestones").get()).toEqual(
      expect.objectContaining({ n: 0 }),
    )
  })
})

describe("milestones", () => {
  beforeEach(() => {
    ok(store.createProject(db, { id: "web-shop", name: "Web Shop" }))
    ok(store.createProject(db, { id: "app", name: "App" }))
  })

  it("creates open milestones, newest first (AC-6, AC-17)", () => {
    ok(store.createMilestone(db, "web-shop", "v1.4"))
    ok(store.createMilestone(db, "web-shop", "Beta"))
    const project = store.getProject(db, "web-shop")!
    expect(project.openMilestones.map((m) => [m.name, m.status])).toEqual([
      ["Beta", "open"],
      ["v1.4", "open"],
    ])
  })

  it("rejects the same name in any case within a project, allows it elsewhere (AC-7)", () => {
    ok(store.createMilestone(db, "web-shop", "Beta"))
    expect(store.createMilestone(db, "web-shop", "BETA")).toMatchObject({ ok: false, status: 409, code: "duplicate" })
    ok(store.createMilestone(db, "app", "beta"))
    const other = ok(store.createMilestone(db, "web-shop", "Gamma"))
    expect(store.renameMilestone(db, other.id, "beta")).toMatchObject({ ok: false, code: "duplicate" })
    expect(store.getMilestone(db, "web-shop", other.id)?.name).toBe("Gamma")
  })

  it("renames an open milestone (AC-8) and refuses while completed (AC-10, EC-3)", () => {
    const m = ok(store.createMilestone(db, "web-shop", "v1"))
    ok(store.renameMilestone(db, m.id, "v1.0"))
    ok(store.completeMilestone(db, m.id))
    expect(store.renameMilestone(db, m.id, "v1.1")).toMatchObject({
      ok: false,
      status: 409,
      code: "completed",
      error: store.MESSAGES.completed,
    })
    expect(store.requireWritableMilestone(db, m.id)).toMatchObject({ ok: false, code: "completed" })
    expect(store.getMilestone(db, "web-shop", m.id)?.name).toBe("v1.0")
  })

  it("completes directly without open cases and reopens unchanged (AC-9, AC-11)", () => {
    const m = ok(store.createMilestone(db, "web-shop", "v1"))
    expect(ok(store.completeMilestone(db, m.id)).status).toBe("completed")
    const project = store.getProject(db, "web-shop")!
    expect(project.openMilestones).toHaveLength(0)
    expect(project.completedMilestones.map((x) => x.name)).toEqual(["v1"])
    const reopened = ok(store.reopenMilestone(db, m.id))
    expect(reopened).toMatchObject({ status: "open", name: "v1", completedAt: null })
  })

  it("deletes only open milestones with current numbers (AC-12, AC-13)", () => {
    const m = ok(store.createMilestone(db, "web-shop", "v1"))
    ok(store.completeMilestone(db, m.id))
    expect(store.deleteMilestone(db, m.id, { cases: 0, runs: 0 })).toMatchObject({ ok: false, code: "completed" })
    ok(store.reopenMilestone(db, m.id))
    expect(store.deleteMilestone(db, m.id, { cases: 1, runs: 0 })).toMatchObject({ ok: false, code: "confirm" })
    ok(store.deleteMilestone(db, m.id, { cases: 0, runs: 0 }))
    expect(store.getMilestone(db, "web-shop", m.id)).toBeNull()
  })

  it("finds a milestone only under its own project (EC-5)", () => {
    const m = ok(store.createMilestone(db, "web-shop", "v1"))
    expect(store.getMilestone(db, "app", m.id)).toBeNull()
    expect(store.getMilestone(db, "web-shop", 9999)).toBeNull()
    expect(store.createMilestone(db, "missing", "v1")).toMatchObject({ ok: false, status: 404 })
  })
})

describe("persistence (AC-20)", () => {
  it("keeps data in the file across restarts", async () => {
    const { mkdtempSync, rmSync } = await import("node:fs")
    const { join } = await import("node:path")
    const { tmpdir } = await import("node:os")
    const dir = mkdtempSync(join(tmpdir(), "runbook-"))
    const file = join(dir, "runbook.db")
    const first = openDatabase(file)
    ok(store.createProject(first, { id: "web-shop", name: "Web Shop" }))
    ok(store.createMilestone(first, "web-shop", "v1"))
    first.close()
    const second = openDatabase(file)
    expect(store.getProject(second, "web-shop")?.openMilestones.map((m) => m.name)).toEqual(["v1"])
    second.close()
    rmSync(dir, { recursive: true, force: true })
  })
})
