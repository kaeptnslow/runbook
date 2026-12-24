// @vitest-environment node
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { openDatabase, type Database } from "@/lib/server/database"
import { tryBegin } from "@/lib/server/maintenance"
import { recoverRestore } from "@/lib/server/restore-swap"
import { screenshotFiles } from "@/lib/server/screenshot-files"
import * as store from "@/lib/server/store"
import type { BackupContext } from "@/lib/server/backups"

let root: string
let dataDir: string
let db: Database | null

function live(): Database {
  if (!db) {
    recoverRestore(dataDir)
    db = openDatabase(join(dataDir, "runbook.db"))
  }
  return db
}
const files = () => screenshotFiles(join(dataDir, "screenshots"))

vi.mock("@/lib/server/backup-runtime", () => ({
  backupContext: (): BackupContext => ({
    dataDir,
    backupDir: join(dataDir, "backups"),
    backupDirConfigured: false,
    db: live,
    closeDb: () => {
      db?.close()
      db = null
    },
    sweepImages: () => files().sweep(live()),
    now: () => new Date(),
  }),
}))
vi.mock("@/lib/server/db", () => ({
  getDb: () => live(),
  getScreenshotFiles: () => files(),
  removeOrphanScreenshots: () => files().sweep(live()),
}))

const backupsRoute = await import("./backups/route")
const previewRoute = await import("./backups/[name]/route")
const downloadRoute = await import("./backups/[name]/download/route")
const restoreRoute = await import("./backups/[name]/restore/route")
const projectsRoute = await import("./projects/route")
const mcpRoute = await import("./mcp/route")

const HOST = "runbook.lan:3000"
const same = { host: HOST, origin: `http://${HOST}`, "sec-fetch-site": "same-origin", "content-type": "application/json" }
const post = (body: unknown, headers: Record<string, string> = same) =>
  new Request(`http://${HOST}/api/x`, { method: "POST", headers, body: JSON.stringify(body) })
const get = (headers: Record<string, string> = { host: HOST, "sec-fetch-site": "same-origin" }) =>
  new Request(`http://${HOST}/api/x`, { headers })
const ctx = (name: string) => ({ params: Promise.resolve({ name }) })

async function backUp(): Promise<string> {
  const response = await backupsRoute.POST(post({}))
  expect(response.status).toBe(201)
  return ((await response.json()) as { backup: { name: string } }).backup.name
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "runbook-backup-api-"))
  dataDir = join(root, "data")
  mkdirSync(dataDir)
  db = null
  store.createProject(live(), { id: "shop", name: "Shop" })
})
afterEach(() => {
  db?.close()
  db = null
  rmSync(root, { recursive: true, force: true })
})

describe("foreign web pages (AC-17)", () => {
  const foreign = { ...same, origin: "https://evil.example", "sec-fetch-site": "cross-site" }

  it("cannot back up or restore", async () => {
    expect((await backupsRoute.POST(post({}, foreign))).status).toBe(403)
    expect((await backupsRoute.POST(post({}, { ...same, "content-type": "text/plain" }))).status).toBe(415)
    const name = await backUp()
    const response = await restoreRoute.POST(post({ confirm: "RESTORE" }, foreign), ctx(name))
    expect(response.status).toBe(403)
    expect(readdirSync(join(dataDir, "backups"))).toEqual([name])
  })

  it("cannot download or read the overview", async () => {
    const name = await backUp()
    for (const headers of [
      { host: HOST, "sec-fetch-site": "cross-site" },
      { host: HOST, "sec-fetch-site": "same-site" },
      { host: "evil.example", "sec-fetch-site": "same-origin" },
    ]) {
      const download = await downloadRoute.GET(get(headers), ctx(name))
      expect(download.status).toBe(403)
      expect(await download.text()).not.toContain("SQLite")
      expect((await previewRoute.GET(get(headers), ctx(name))).status).toBe(403)
    }
  })
})

describe("download (AC-10)", () => {
  it("delivers the file unchanged as an attachment", async () => {
    const name = await backUp()
    const response = await downloadRoute.GET(get({ host: HOST, "sec-fetch-site": "none" }), ctx(name))
    expect(response.status).toBe(200)
    expect(response.headers.get("content-disposition")).toBe(`attachment; filename="${name}"`)
    const body = Buffer.from(await response.arrayBuffer())
    expect(body.equals(readFileSync(join(dataDir, "backups", name)))).toBe(true)
  })

  it("refuses unknown names", async () => {
    expect((await downloadRoute.GET(get(), ctx("../runbook.db"))).status).toBe(404)
  })
})

describe("restore", () => {
  it("needs exactly RESTORE (AC-13)", async () => {
    const name = await backUp()
    for (const confirm of ["restore", "RESTORE ", ""]) {
      expect((await restoreRoute.POST(post({ confirm }), ctx(name))).status).toBe(400)
    }
    expect((await restoreRoute.POST(post({}), ctx(name))).status).toBe(400)
  })

  it("shows the overview and restores (AC-12, AC-15)", async () => {
    const name = await backUp()
    store.createProject(live(), { id: "blog", name: "Blog" })
    const preview = await previewRoute.GET(get(), ctx(name))
    expect(await preview.json()).toMatchObject({
      usable: true,
      backup: { projects: 1 },
      current: { projects: 2 },
    })
    const response = await restoreRoute.POST(post({ confirm: "RESTORE" }), ctx(name))
    expect(response.status).toBe(200)
    expect(store.listProjects(live()).map((p) => p.id)).toEqual(["shop"])
  })

  it("refuses changes from the interface and MCP while a restore runs, reading goes on (EC-3)", async () => {
    const end = tryBegin("restore")!
    try {
      const created = await projectsRoute.POST(post({ id: "blog", name: "Blog" }))
      expect(created.status).toBe(423)
      expect(((await created.json()) as { error: string }).error).toMatch(/Restore in progress/)
      const mcp = (body: unknown) =>
        mcpRoute.POST(
          new Request(`http://${HOST}/api/mcp`, {
            method: "POST",
            headers: { host: HOST, "content-type": "application/json" },
            body: JSON.stringify(body),
          }),
        )
      const write = await (
        await mcp({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "create_milestone", arguments: { projectId: "shop", name: "v2" } } })
      ).json()
      expect(JSON.stringify(write)).toMatch(/Restore in progress/)
      const read = await (
        await mcp({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "list_milestones", arguments: { projectId: "shop" } } })
      ).json()
      expect(JSON.stringify(read)).not.toMatch(/Restore in progress/)
      expect((await backupsRoute.POST(post({}))).status).toBe(423)
    } finally {
      end()
    }
  })

  it("answers a second trigger with a hint (EC-4)", async () => {
    const name = await backUp()
    const end = tryBegin("backup")!
    try {
      const response = await restoreRoute.POST(post({ confirm: "RESTORE" }), ctx(name))
      expect(response.status).toBe(409)
      expect(((await response.json()) as { error: string }).error).toMatch(/already running/)
    } finally {
      end()
    }
  })
})
