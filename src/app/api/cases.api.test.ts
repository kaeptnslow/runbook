// @vitest-environment node
import { openDatabase, type Database } from '@/lib/server/database'
import * as store from '@/lib/server/store'

let db: Database
vi.mock('@/lib/server/db', () => ({ getDb: () => db, removeOrphanScreenshots: () => {} }))

const milestoneCases = await import('./milestones/[milestoneId]/cases/route')
const move = await import('./milestones/[milestoneId]/cases/move/route')
const oneCase = await import('./cases/[caseId]/route')

const HOST = 'runbook.lan:3000'
function req(method: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://${HOST}/api/x`, {
    method,
    headers: { host: HOST, origin: `http://${HOST}`, 'sec-fetch-site': 'same-origin', 'content-type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}
const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) })
let m1: number
let m2: number

beforeEach(() => {
  db = openDatabase(':memory:')
  store.createProject(db, { id: 'shop', name: 'Shop' })
  m1 = (store.createMilestone(db, 'shop', 'v1') as { value: { id: number } }).value.id
  m2 = (store.createMilestone(db, 'shop', 'v2') as { value: { id: number } }).value.id
})

const create = (body: unknown, milestoneId = m1) =>
  milestoneCases.POST(req('POST', body), ctx({ milestoneId: String(milestoneId) }))

describe('API: cases', () => {
  it('creates a case from a title only (201, AC-1)', async () => {
    const res = await create({ title: 'Log in' })
    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ title: 'Log in', kind: 'test', group: '', key: 'case-1', status: 'open' })
  })

  it('accepts a full case with 50 long steps (AC-2, AC-4)', async () => {
    const steps = Array.from({ length: 50 }, () => ({ action: 'a'.repeat(2000), expected: 'e'.repeat(2000) }))
    const res = await create({ title: 'Big', kind: 'task', group: 'G', preparation: 'p'.repeat(5000), steps, criterion: 'c', testAccount: 'admin', key: 'big' })
    expect(res.status).toBe(201)
  })

  it('rejects invalid fields with the reason per field and saves nothing (AC-4)', async () => {
    const res = await create({ title: '', group: 'g'.repeat(61), steps: [{ action: 'a'.repeat(2001), expected: '' }] })
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.fieldErrors).toMatchObject({ title: 'Enter a title', group: expect.stringMatching(/60/), 'steps.0.action': expect.stringMatching(/2,000/) })
    expect(db.prepare('SELECT COUNT(*) AS n FROM test_cases').get()).toMatchObject({ n: 0 })
  })

  it('rejects writes from foreign sites', async () => {
    const res = await milestoneCases.POST(req('POST', { title: 'x' }, { origin: 'https://evil.test', 'sec-fetch-site': 'cross-site' }), ctx({ milestoneId: String(m1) }))
    expect(res.status).toBe(403)
  })

  it('edits, ignores a changed key and refuses an outdated revision (AC-13, EC-1)', async () => {
    const c = await (await create({ title: 'Log in' })).json()
    const first = await oneCase.PATCH(req('PATCH', { title: 'Sign in', key: 'other', expectedRevision: 1 }), ctx({ caseId: String(c.id) }))
    expect(await first.json()).toMatchObject({ title: 'Sign in', key: 'case-1', revision: 2 })
    const second = await oneCase.PATCH(req('PATCH', { title: 'Late', expectedRevision: 1 }), ctx({ caseId: String(c.id) }))
    expect(second.status).toBe(409)
    expect(await second.json()).toMatchObject({ code: 'stale', current: { title: 'Sign in' } })
  })

  it('reports a missing case (EC-2)', async () => {
    const res = await oneCase.PATCH(req('PATCH', { title: 'x', expectedRevision: 1 }), ctx({ caseId: '42' }))
    expect(res.status).toBe(404)
    expect(await res.json()).toMatchObject({ error: 'This case no longer exists' })
  })

  it('moves and deletes selected cases (AC-17, AC-19)', async () => {
    const a = await (await create({ title: 'A' })).json()
    const b = await (await create({ title: 'B' })).json()
    const moved = await move.POST(req('POST', { caseIds: [a.id], targetMilestoneId: m2 }), ctx({ milestoneId: String(m1) }))
    expect(await moved.json()).toEqual({ moved: 1 })
    const deleted = await milestoneCases.DELETE(req('DELETE', { caseIds: [b.id] }), ctx({ milestoneId: String(m1) }))
    expect(await deleted.json()).toEqual({ deleted: 1 })
  })

  it('refuses every write in a completed milestone (AC-20)', async () => {
    const c = await (await create({ title: 'A' })).json()
    store.completeMilestone(db, m1, { open: 1, failed: 0 })
    expect((await create({ title: 'B' })).status).toBe(409)
    expect((await oneCase.PATCH(req('PATCH', { title: 'x', expectedRevision: 1 }), ctx({ caseId: String(c.id) }))).status).toBe(409)
    expect((await move.POST(req('POST', { caseIds: [c.id], targetMilestoneId: m2 }), ctx({ milestoneId: String(m1) }))).status).toBe(409)
    expect((await milestoneCases.DELETE(req('DELETE', { caseIds: [c.id] }), ctx({ milestoneId: String(m1) }))).status).toBe(409)
  })
})
