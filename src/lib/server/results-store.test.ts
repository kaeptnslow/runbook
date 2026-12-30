// @vitest-environment node
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { jpeg, png, webp } from "@/test/image-fixtures"
import { IMAGE_MESSAGES } from "../results.rules"
import * as cases from "./cases-store"
import { openDatabase, type Database } from "./database"
import { contentOfMilestone } from "./milestone-content"
import * as results from "./results-store"
import { screenshotFiles, type ScreenshotFiles } from "./screenshot-files"
import * as store from "./store"

let db: Database
let dir: string
let files: ScreenshotFiles
let m1: number
let m2: number

const ok = <T>(r: store.Result<T>): T => {
  if (!r.ok) throw new Error(`expected ok, got ${JSON.stringify(r)}`)
  return r.value
}

const newCase = (title = "Log in", over: Record<string, unknown> = {}, milestone = m1) =>
  ok(
    cases.createCase(db, milestone, {
      kind: "test",
      title,
      group: "",
      preparation: "",
      steps: [{ action: "Open", expected: "Shown" }],
      criterion: "",
      testAccount: "",
      key: "",
      ...over,
    }),
  )

const rate = (id: number, status: "passed" | "failed" | "skipped" | "open") =>
  ok(results.rateCase(db, id, status)).result!

beforeEach(() => {
  db = openDatabase(":memory:")
  dir = mkdtempSync(join(tmpdir(), "runbook-shots-"))
  files = screenshotFiles(dir)
  ok(store.createProject(db, { id: "shop", name: "Shop" }))
  m1 = ok(store.createMilestone(db, "shop", "v1")).id
  m2 = ok(store.createMilestone(db, "shop", "v2")).id
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

describe("rating", () => {
  it("stores each rating as an entry; the newest is the status (AC-1, AC-2, AC-12, EC-3)", () => {
    const c = newCase()
    const failed = rate(c.id, "failed")
    ok(results.updateComment(db, failed.id, "Broken", 1))
    expect(cases.getCase(db, c.id)).toMatchObject({ status: "failed", result: { comment: "Broken" } })
    rate(c.id, "passed")
    expect(cases.getCase(db, c.id)).toMatchObject({ status: "passed", result: { comment: "", screenshots: [] } })
    rate(c.id, "open")
    expect(cases.getCase(db, c.id)?.status).toBe("open")
    const history = ok(results.caseHistory(db, c.id))
    expect(history.map((r) => r.status)).toEqual(["open", "passed", "failed"])
    expect(history[2]).toMatchObject({ comment: "Broken", origin: "single" })
  })

  it("does not add an entry when an open case is set to open", () => {
    const c = newCase()
    rate(c.id, "open" as never)
    expect(ok(results.caseHistory(db, c.id))).toHaveLength(0)
  })

  it("counts statuses for progress and completion (AC-16, PROJ-2 AC-9)", () => {
    const [a, b, c] = [newCase("a"), newCase("b"), newCase("c")]
    newCase("d")
    newCase("e")
    newCase("f")
    rate(a.id, "passed")
    rate(b.id, "failed")
    rate(c.id, "skipped")
    expect(contentOfMilestone(db, m1)).toMatchObject({ cases: 6, passed: 1, failed: 1, skipped: 1, open: 3 })
    expect(store.completeMilestone(db, m1)).toMatchObject({ ok: false, code: "confirm", counts: { open: 3, failed: 1 } })
  })
})

describe("undo (AC-3)", () => {
  it("restores the previous status with comment and images as a new entry", () => {
    const c = newCase()
    const failed = rate(c.id, "failed")
    ok(results.updateComment(db, failed.id, "Broken", 1))
    ok(results.addScreenshot(db, files, failed.id, png()))
    const passed = rate(c.id, "passed")
    const restored = ok(results.undoRating(db, c.id, passed.id)).result!
    expect(restored).toMatchObject({ status: "failed", comment: "Broken", restored: true })
    expect(restored.screenshots).toHaveLength(1)
    expect(ok(results.caseHistory(db, c.id))).toHaveLength(3)
  })

  it("returns to open after the first rating and refuses when another rating came later", () => {
    const c = newCase()
    const first = rate(c.id, "passed")
    rate(c.id, "failed")
    expect(results.undoRating(db, c.id, first.id)).toMatchObject({ ok: false, status: 409, code: "superseded" })
    const d = newCase("d")
    const only = rate(d.id, "skipped")
    expect(ok(results.undoRating(db, d.id, only.id)).result?.status).toBe("open")
    expect(cases.getCase(db, d.id)?.status).toBe("open")
  })
})

describe("comments (AC-5, EC-4)", () => {
  it("saves and refuses an outdated revision with the stored text", () => {
    const c = newCase()
    const r = rate(c.id, "failed")
    const saved = ok(results.updateComment(db, r.id, "first", 1))
    expect(saved.commentRevision).toBe(2)
    const conflict = results.updateComment(db, r.id, "other window", 1)
    expect(conflict).toMatchObject({ ok: false, status: 409, code: "stale", current: { comment: "first" } })
    expect(ok(results.updateComment(db, r.id, "mine", 2)).comment).toBe("mine")
  })

  it("keeps the comments of earlier ratings unchanged (data model, rule 1)", () => {
    const c = newCase()
    const first = rate(c.id, "failed")
    ok(results.updateComment(db, first.id, "Broken", 1))
    rate(c.id, "passed")
    expect(results.updateComment(db, first.id, "rewritten", 2)).toMatchObject({ ok: false, status: 409, code: "superseded" })
    expect(ok(results.caseHistory(db, c.id))[1].comment).toBe("Broken")
  })

  it("refuses comments on open entries and in completed milestones (AC-19)", () => {
    const c = newCase()
    const r = rate(c.id, "failed")
    const open = rate(c.id, "open")
    expect(results.updateComment(db, open.id, "x", 1)).toMatchObject({ ok: false, status: 400 })
    ok(store.completeMilestone(db, m1, { open: 1, failed: 0 }))
    expect(results.updateComment(db, r.id, "x", 1)).toMatchObject({ ok: false, code: "completed" })
    expect(results.rateCase(db, c.id, "passed")).toMatchObject({ ok: false, code: "completed" })
    expect(results.undoRating(db, c.id, open.id)).toMatchObject({ ok: false, code: "completed" })
    expect(results.addScreenshot(db, files, r.id, png())).toMatchObject({ ok: false, code: "completed" })
    expect(ok(results.caseHistory(db, c.id))).toHaveLength(2)
  })
})

describe("screenshots (AC-7 to AC-9, AC-13, EC-7 to EC-9)", () => {
  it("stores PNG, JPEG and WebP up to 10 per rating", () => {
    const c = newCase()
    const r = rate(c.id, "failed")
    for (const image of [png(), jpeg(), webp()]) ok(results.addScreenshot(db, files, r.id, image))
    for (let i = 0; i < 7; i++) ok(results.addScreenshot(db, files, r.id, png()))
    const eleventh = results.addScreenshot(db, files, r.id, png())
    expect(eleventh).toMatchObject({ ok: false, error: IMAGE_MESSAGES.tooMany })
    const view = cases.getCase(db, c.id)!.result!
    expect(view.screenshots.map((s) => s.mime).slice(0, 3)).toEqual(["image/png", "image/jpeg", "image/webp"])
    expect(readdirSync(dir)).toHaveLength(10)
  })

  it("rejects disguised files and names the reason", () => {
    const c = newCase()
    const r = rate(c.id, "failed")
    const html = new TextEncoder().encode("<svg onload=alert(1)>")
    expect(results.addScreenshot(db, files, r.id, html)).toMatchObject({ ok: false, status: 415, error: IMAGE_MESSAGES.format })
    expect(results.addScreenshot(db, files, r.id, png().slice(0, 50))).toMatchObject({ ok: false, status: 422 })
    expect(readdirSync(dir)).toHaveLength(0)
  })

  it("keeps an image with the rating it was pasted into (EC-8)", () => {
    const c = newCase()
    const r = rate(c.id, "failed")
    rate(c.id, "passed")
    ok(results.addScreenshot(db, files, r.id, png()))
    const history = ok(results.caseHistory(db, c.id))
    expect(history[0].screenshots).toHaveLength(0)
    expect(history[1].screenshots).toHaveLength(1)
  })

  it("reports a full disk and keeps the data intact (EC-9)", () => {
    const c = newCase()
    const r = rate(c.id, "failed")
    const full: ScreenshotFiles = {
      ...files,
      write: () => {
        throw Object.assign(new Error("no space"), { code: "ENOSPC" })
      },
    }
    expect(results.addScreenshot(db, full, r.id, png())).toMatchObject({ ok: false, status: 507, error: IMAGE_MESSAGES.diskFull })
    expect(db.prepare("SELECT COUNT(*) AS n FROM screenshots").get()).toMatchObject({ n: 0 })
    expect(cases.getCase(db, c.id)?.status).toBe("failed")
  })

  it("deletes an image permanently from every rating and the disk (AC-13)", () => {
    const c = newCase()
    const r = rate(c.id, "failed")
    const token = ok(results.addScreenshot(db, files, r.id, png())).screenshots[0].token
    const passed = rate(c.id, "passed")
    ok(results.undoRating(db, c.id, passed.id))
    expect(results.readScreenshot(db, files, token)).not.toBeNull()
    ok(results.deleteScreenshot(db, files, token))
    expect(results.readScreenshot(db, files, token)).toBeNull()
    expect(existsSync(join(dir, token))).toBe(false)
    expect(ok(results.caseHistory(db, c.id)).every((h) => h.screenshots.length === 0)).toBe(true)
    expect(results.deleteScreenshot(db, files, token)).toMatchObject({ ok: false, status: 404 })
  })

  it("removes files of deleted cases, milestones and projects (AC-13)", () => {
    const a = newCase("a")
    const b = newCase("b", {}, m2)
    const ta = ok(results.addScreenshot(db, files, rate(a.id, "failed").id, png())).screenshots[0].token
    const tb = ok(results.addScreenshot(db, files, rate(b.id, "failed").id, png())).screenshots[0].token
    writeFileSync(join(dir, "notes.txt"), "kept")
    ok(cases.deleteCases(db, m1, [a.id]))
    expect(files.sweep(db)).toBe(1)
    expect(existsSync(join(dir, ta))).toBe(false)
    expect(existsSync(join(dir, tb))).toBe(true)
    ok(store.deleteProject(db, "shop", { confirmId: "shop", expected: { milestones: 2, cases: 1, runs: 0 } }))
    files.sweep(db)
    expect(readdirSync(dir)).toEqual(["notes.txt"])
  })
})

describe("pass open cases (AC-14, AC-15, EC-5)", () => {
  it("passes only unchanged open cases and reports the others", () => {
    const [open1, open2, failed, edited, rated] = ["a", "b", "c", "d", "e"].map((t) => newCase(t))
    rate(failed.id, "failed")
    const seen = [open1, open2, edited, rated].map((c) => ({ id: c.id, revision: c.revision, resultId: null }))
    ok(cases.updateCase(db, edited.id, { title: "d2", expectedRevision: 1 }))
    rate(rated.id, "skipped")
    const late = newCase("late")
    const outcome = ok(results.passOpenCases(db, m1, seen))
    expect(outcome).toEqual({ passed: [open1.id, open2.id], skipped: [edited.id, rated.id] })
    expect(cases.getCase(db, open1.id)).toMatchObject({ status: "passed", result: { origin: "bulk" } })
    expect(cases.getCase(db, failed.id)?.status).toBe("failed")
    expect(cases.getCase(db, rated.id)?.status).toBe("skipped")
    expect(cases.getCase(db, late.id)?.status).toBe("open")
  })

  it("is refused in a completed milestone (AC-19)", () => {
    const c = newCase()
    ok(store.completeMilestone(db, m1, { open: 1, failed: 0 }))
    expect(results.passOpenCases(db, m1, [{ id: c.id, revision: 1, resultId: null }])).toMatchObject({ ok: false, code: "completed" })
  })
})

describe("rate selected cases (AC-21, AC-22, EC-10)", () => {
  const seen = (id: number) => {
    const c = cases.getCase(db, id)!
    return { id, revision: c.revision, resultId: c.result?.id ?? null }
  }

  it("rates open and rated cases, keeps the history and leaves equal ones alone", () => {
    const [open, failed, passed] = [newCase("a"), newCase("b"), newCase("c")]
    const broken = rate(failed.id, "failed")
    ok(results.updateComment(db, broken.id, "Broken", 1))
    const good = rate(passed.id, "passed")
    ok(results.updateComment(db, good.id, "Fine", 1))
    const all = [open, failed, passed].map((c) => seen(c.id))
    expect(ok(results.rateSelectedCases(db, m1, "passed", [...all, all[0]]))).toEqual({
      rated: [open.id, failed.id],
      skipped: [passed.id],
    })
    const history = ok(results.caseHistory(db, failed.id))
    expect(history.map((r) => [r.status, r.comment, r.origin])).toEqual([
      ["passed", "", "bulk"],
      ["failed", "Broken", "single"],
    ])
    expect(cases.getCase(db, passed.id)?.result).toMatchObject({ id: good.id, comment: "Fine" })
  })

  it("leaves cases alone that were changed, rated, moved or deleted meanwhile", () => {
    const [edited, rated, moved, deleted, fine] = ["a", "b", "c", "d", "e"].map((t) => newCase(t))
    const all = [edited, rated, moved, deleted, fine].map((c) => seen(c.id))
    ok(cases.updateCase(db, edited.id, { title: "a2", expectedRevision: 1 }))
    rate(rated.id, "skipped")
    ok(cases.moveCases(db, m1, [moved.id], m2))
    db.prepare("DELETE FROM test_cases WHERE id = ?").run(deleted.id)
    expect(ok(results.rateSelectedCases(db, m1, "failed", all))).toEqual({
      rated: [fine.id],
      skipped: [edited.id, rated.id, moved.id, deleted.id],
    })
    expect(cases.getCase(db, moved.id)?.status).toBe("open")
  })

  it("is refused in a completed milestone (AC-19)", () => {
    const c = newCase()
    const all = [seen(c.id)]
    ok(store.completeMilestone(db, m1, { open: 1, failed: 0 }))
    expect(results.rateSelectedCases(db, m1, "failed", all)).toMatchObject({ ok: false, code: "completed" })
  })
})

describe("rules from PROJ-3 for rated cases (AC-18)", () => {
  it("reopens a rated case when its instructions change, unless the result is kept", () => {
    const c = newCase()
    rate(c.id, "passed")
    const renamed = ok(cases.updateCase(db, c.id, { title: "New title", expectedRevision: 1 }))
    expect(renamed).toMatchObject({ status: "passed", changed: false })
    const kept = ok(cases.updateCase(db, c.id, { preparation: "Log out first", keepResult: true, expectedRevision: 2 }))
    expect(kept.status).toBe("passed")
    const changed = ok(cases.updateCase(db, c.id, { preparation: "Clear cache", expectedRevision: 3 }))
    expect(changed).toMatchObject({ status: "open", changed: true, result: { origin: "change" } })
    expect(ok(results.caseHistory(db, c.id)).map((r) => r.status)).toEqual(["open", "passed"])
    // An open case gets no extra entry.
    ok(cases.updateCase(db, c.id, { preparation: "Again", expectedRevision: 4 }))
    expect(ok(results.caseHistory(db, c.id))).toHaveLength(2)
  })

  it("moves results and images with the case (PROJ-3 AC-17)", () => {
    const c = newCase()
    const r = rate(c.id, "failed")
    ok(results.addScreenshot(db, files, r.id, png()))
    ok(cases.moveCases(db, m1, [c.id], m2))
    const moved = cases.listCases(db, m2)[0]
    expect(moved).toMatchObject({ status: "failed", result: { screenshots: [expect.anything()] } })
    expect(contentOfMilestone(db, m2)).toMatchObject({ failed: 1 })
  })
})
