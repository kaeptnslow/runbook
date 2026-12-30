// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { png } from '@/test/image-fixtures'
import { openDatabase, type Database } from '@/lib/server/database'
import { screenshotFiles, type ScreenshotFiles } from '@/lib/server/screenshot-files'
import * as store from '@/lib/server/store'
import * as cases from '@/lib/server/cases-store'

let db: Database
let files: ScreenshotFiles
let dir: string
vi.mock('@/lib/server/db', () => ({ getDb: () => db, getScreenshotFiles: () => files, removeOrphanScreenshots: () => files.sweep(db) }))

const results = await import('./cases/[caseId]/results/route')
const undo = await import('./cases/[caseId]/undo/route')
const comment = await import('./results/[resultId]/route')
const upload = await import('./results/[resultId]/screenshots/route')
const shot = await import('./screenshots/[token]/route')
const rateSelected = await import('./milestones/[milestoneId]/rate-selected/route')
const passOpen = await import('./milestones/[milestoneId]/pass-open/route')

const HOST = 'runbook.lan:3000'
const same = { host: HOST, origin: `http://${HOST}`, 'sec-fetch-site': 'same-origin' }
function req(method: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://${HOST}/api/x`, {
    method,
    headers: { ...same, 'content-type': 'application/json', ...headers },
    body: method === 'GET' ? undefined : JSON.stringify(body),
  })
}
function raw(bytes: Uint8Array, type: string, headers: Record<string, string> = {}) {
  return new Request(`http://${HOST}/api/x`, { method: 'POST', headers: { ...same, 'content-type': type, ...headers }, body: new Blob([new Uint8Array(bytes)]) })
}
const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) })
let m1: number
let caseId: number

beforeEach(() => {
  db = openDatabase(':memory:')
  dir = mkdtempSync(join(tmpdir(), 'runbook-api-'))
  files = screenshotFiles(dir)
  store.createProject(db, { id: 'shop', name: 'Shop' })
  m1 = (store.createMilestone(db, 'shop', 'v1') as { value: { id: number } }).value.id
  const c = cases.createCase(db, m1, { kind: 'test', title: 'Log in', group: '', preparation: '', steps: [], criterion: '', testAccount: '', key: '' })
  caseId = (c as { value: { id: number } }).value.id
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const rate = async (status: string) => {
  const res = await results.POST(req('POST', { status }), ctx({ caseId: String(caseId) }))
  return { res, body: await res.json() }
}

describe('API: results', () => {
  it('rates, lists the history newest first and undoes (AC-1, AC-3, AC-11)', async () => {
    const first = await rate('failed')
    expect(first.res.status).toBe(201)
    expect(first.body.result).toMatchObject({ status: 'failed', origin: 'single' })
    const second = await rate('passed')
    const undone = await undo.POST(req('POST', { resultId: second.body.result.id }), ctx({ caseId: String(caseId) }))
    expect(undone.status).toBe(201)
    expect((await undone.json()).result).toMatchObject({ status: 'failed', restored: true })
    const history = await results.GET(req('GET', null), ctx({ caseId: String(caseId) }))
    expect((await history.json()).results.map((r: { status: string }) => r.status)).toEqual(['failed', 'passed', 'failed'])
  })

  it('rejects invalid status, foreign sites and unknown cases', async () => {
    expect((await rate('done')).res.status).toBe(400)
    const foreign = await results.POST(req('POST', { status: 'passed' }, { origin: 'https://evil.test', 'sec-fetch-site': 'cross-site' }), ctx({ caseId: String(caseId) }))
    expect(foreign.status).toBe(403)
    expect((await results.POST(req('POST', { status: 'passed' }), ctx({ caseId: '999' }))).status).toBe(404)
  })

  it('saves comments up to 5,000 characters and reports conflicts (AC-5, EC-4)', async () => {
    const { body } = await rate('failed')
    const id = String(body.result.id)
    const saved = await comment.PATCH(req('PATCH', { comment: 'x'.repeat(5000), expectedRevision: 1 }), ctx({ resultId: id }))
    expect(saved.status).toBe(200)
    const tooLong = await comment.PATCH(req('PATCH', { comment: 'x'.repeat(5001), expectedRevision: 2 }), ctx({ resultId: id }))
    expect(tooLong.status).toBe(400)
    const stale = await comment.PATCH(req('PATCH', { comment: 'other', expectedRevision: 1 }), ctx({ resultId: id }))
    expect(stale.status).toBe(409)
    expect(await stale.json()).toMatchObject({ code: 'stale', current: { comment: 'x'.repeat(5000) } })
  })

  it('uploads raw images, serves them safely and deletes them for good (AC-7, AC-13, EC-7)', async () => {
    const { body } = await rate('failed')
    const id = String(body.result.id)
    const added = await upload.POST(raw(png(), 'image/png'), ctx({ resultId: id }))
    expect(added.status).toBe(201)
    const token = (await added.json()).screenshots[0].token
    const served = await shot.GET(req('GET', null), ctx({ token }))
    expect(served.status).toBe(200)
    expect(served.headers.get('content-type')).toBe('image/png')
    expect(served.headers.get('x-content-type-options')).toBe('nosniff')
    expect(served.headers.get('content-security-policy')).toContain('sandbox')
    expect(served.headers.get('cache-control')).toBe('no-store')
    const removed = await shot.DELETE(req('DELETE', {}), ctx({ token }))
    expect(removed.status).toBe(200)
    expect((await shot.GET(req('GET', null), ctx({ token }))).status).toBe(404)
  })

  it('refuses uploads that are not PNG, JPEG or WebP, also when disguised (AC-9, EC-7)', async () => {
    const { body } = await rate('failed')
    const id = String(body.result.id)
    const html = new TextEncoder().encode('<html><script>alert(1)</script></html>')
    const disguised = await upload.POST(raw(html, 'image/png'), ctx({ resultId: id }))
    expect(disguised.status).toBe(415)
    expect((await disguised.json()).error).toMatch(/PNG, JPEG and WebP/)
    const form = await upload.POST(raw(png(), 'text/plain'), ctx({ resultId: id }))
    expect(form.status).toBe(415)
    const foreign = await upload.POST(raw(png(), 'image/png', { origin: 'https://evil.test', 'sec-fetch-site': 'cross-site' }), ctx({ resultId: id }))
    expect(foreign.status).toBe(403)
    const big = await upload.POST(raw(png(), 'image/png', { 'content-length': String(11 * 1024 * 1024) }), ctx({ resultId: id }))
    expect(big.status).toBe(413)
  })

  it('rates selected cases with a checked request and refuses foreign pages (AC-21, AC-19)', async () => {
    const send = (body: unknown) => rateSelected.POST(req('POST', body), ctx({ milestoneId: String(m1) }))
    const seen = [{ id: caseId, revision: 1, resultId: null }]
    expect((await send({ status: 'open', cases: seen })).status).toBe(400)
    expect((await send({ status: 'failed', cases: [] })).status).toBe(400)
    const unknown = await rateSelected.POST(req('POST', { status: 'failed', cases: seen }), ctx({ milestoneId: '99999' }))
    expect(unknown.status).toBe(404)
    const done = await send({ status: 'failed', cases: seen })
    expect(await done.json()).toEqual({ rated: [caseId], skipped: [] })
    store.completeMilestone(db, m1, { open: 0, failed: 1 })
    expect((await send({ status: 'passed', cases: seen })).status).toBe(409)
  })

  it('passes open cases and refuses every write in a completed milestone (AC-14, AC-19)', async () => {
    const passed = await passOpen.POST(req('POST', { cases: [{ id: caseId, revision: 1, resultId: null }] }), ctx({ milestoneId: String(m1) }))
    expect(await passed.json()).toEqual({ passed: [caseId], skipped: [] })
    store.completeMilestone(db, m1)
    expect((await rate('failed')).res.status).toBe(409)
    const history = await results.GET(req('GET', null), ctx({ caseId: String(caseId) }))
    expect(history.status).toBe(200)
  })
})
