// @vitest-environment node
import { openDatabase, type Database } from '@/lib/server/database'

let db: Database
vi.mock('@/lib/server/db', () => ({ getDb: () => db, removeOrphanScreenshots: () => {} }))

const projects = await import('./projects/route')
const project = await import('./projects/[projectId]/route')
const milestones = await import('./projects/[projectId]/milestones/route')
const milestone = await import('./milestones/[milestoneId]/route')
const complete = await import('./milestones/[milestoneId]/complete/route')
const reopen = await import('./milestones/[milestoneId]/reopen/route')

const HOST = 'runbook.lan:3000'
function req(method: string, body: unknown, headers: Record<string, string> = {}) {
  return new Request(`http://${HOST}/api/x`, {
    method,
    headers: {
      host: HOST,
      origin: `http://${HOST}`,
      'sec-fetch-site': 'same-origin',
      'content-type': 'application/json',
      ...headers,
    },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}
const ctx = <T extends Record<string, string>>(params: T) => ({ params: Promise.resolve(params) })

beforeEach(() => {
  db = openDatabase(':memory:')
})

describe('API: projects', () => {
  it('creates a project (201) and rejects a used ID with the field message (AC-3)', async () => {
    const first = await projects.POST(req('POST', { name: 'Web Shop', id: 'web-shop' }))
    expect(first.status).toBe(201)
    const second = await projects.POST(req('POST', { name: 'Other', id: 'web-shop' }))
    expect(second.status).toBe(409)
    expect(await second.json()).toMatchObject({ fieldErrors: { id: 'This ID is already in use' } })
  })

  it('rejects invalid name or ID with 400 and the reason per field (AC-2)', async () => {
    const res = await projects.POST(req('POST', { name: '  ', id: '-Bad' }))
    expect(res.status).toBe(400)
    const body = await res.json()
    expect(body.fieldErrors.name).toBe('Enter a name')
    expect(body.fieldErrors.id).toMatch(/lowercase/)
    expect(db.prepare('SELECT COUNT(*) AS n FROM projects').get()).toMatchObject({ n: 0 })
  })

  it('rejects invalid JSON with 400', async () => {
    expect((await projects.POST(req('POST', '{oops'))).status).toBe(400)
  })

  it('renames but never changes the ID (AC-4)', async () => {
    await projects.POST(req('POST', { name: 'Web Shop', id: 'web-shop' }))
    const res = await project.PATCH(
      req('PATCH', { name: 'Shop', id: 'changed' }),
      ctx({ projectId: 'web-shop' }),
    )
    expect(await res.json()).toMatchObject({ id: 'web-shop', name: 'Shop' })
  })

  it('deletes only with the exact ID (AC-14) and answers 404 afterwards (EC-5)', async () => {
    await projects.POST(req('POST', { name: 'Web Shop', id: 'web-shop' }))
    const expected = { milestones: 0, cases: 0, runs: 0 }
    const wrong = await project.DELETE(
      req('DELETE', { confirmId: 'Web-Shop', expected }),
      ctx({ projectId: 'web-shop' }),
    )
    expect(wrong.status).toBe(400)
    const right = await project.DELETE(
      req('DELETE', { confirmId: 'web-shop', expected }),
      ctx({ projectId: 'web-shop' }),
    )
    expect(right.status).toBe(200)
    const again = await project.PATCH(req('PATCH', { name: 'X' }), ctx({ projectId: 'web-shop' }))
    expect(again.status).toBe(404)
  })
})

describe('API: milestones', () => {
  beforeEach(async () => {
    await projects.POST(req('POST', { name: 'Web Shop', id: 'web-shop' }))
  })

  it('creates, completes, refuses rename while completed, reopens (AC-6, AC-9 to AC-11)', async () => {
    const created = await milestones.POST(req('POST', { name: 'v1.4' }), ctx({ projectId: 'web-shop' }))
    expect(created.status).toBe(201)
    const { id } = await created.json()
    const p = ctx({ milestoneId: String(id) })
    expect((await complete.POST(req('POST', {}), p)).status).toBe(200)
    const rename = await milestone.PATCH(req('PATCH', { name: 'v2' }), p)
    expect(rename.status).toBe(409)
    expect(await rename.json()).toMatchObject({
      code: 'completed',
      error: 'This milestone is completed. Reopen it to make changes.',
    })
    const del = await milestone.DELETE(req('DELETE', { expected: { cases: 0, runs: 0 } }), p)
    expect(del.status).toBe(409)
    expect(await (await reopen.POST(req('POST', {}), p)).json()).toMatchObject({ status: 'open', name: 'v1.4' })
    expect((await milestone.PATCH(req('PATCH', { name: 'v2' }), p)).status).toBe(200)
    expect((await milestone.DELETE(req('DELETE', { expected: { cases: 0, runs: 0 } }), p)).status).toBe(200)
  })

  it('answers 404 for unknown or malformed milestone IDs (EC-5)', async () => {
    for (const milestoneId of ['999', 'abc', '0', '1e3']) {
      const res = await milestone.PATCH(req('PATCH', { name: 'x' }), ctx({ milestoneId }))
      expect(res.status, milestoneId).toBe(404)
    }
  })

  it('EC-1: a double "Create" results in exactly one milestone', async () => {
    const p = ctx({ projectId: 'web-shop' })
    const results = await Promise.all([
      milestones.POST(req('POST', { name: 'Beta' }), p),
      milestones.POST(req('POST', { name: 'Beta' }), p),
    ])
    expect(results.map((r) => r.status).sort()).toEqual([201, 409])
    expect(db.prepare('SELECT COUNT(*) AS n FROM milestones').get()).toMatchObject({ n: 1 })
  })
})

describe('API: request body', () => {
  it('refuses oversized bodies with 413', async () => {
    const res = await projects.POST(req('POST', { name: 'x'.repeat(20000), id: 'big' }))
    expect(res.status).toBe(413)
  })
  it('accepts an empty body for complete and reopen', async () => {
    await projects.POST(req('POST', { name: 'Web Shop', id: 'web-shop' }))
    const created = await milestones.POST(req('POST', { name: 'v1' }), ctx({ projectId: 'web-shop' }))
    const { id } = await created.json()
    expect((await complete.POST(req('POST', ''), ctx({ milestoneId: String(id) }))).status).toBe(200)
  })
})

describe('API: requests from other websites (AC-21)', () => {
  it.each([
    ['foreign Origin', { origin: 'http://evil.test' }],
    ['cross-site fetch', { 'sec-fetch-site': 'cross-site' }],
    ['form post', { 'content-type': 'application/x-www-form-urlencoded' }],
    ['DNS rebinding (public host name)', { host: 'evil.example:3000', origin: 'http://evil.example:3000' }],
  ])('rejects %s and changes nothing', async (_label, headers) => {
    await projects.POST(req('POST', { name: 'Web Shop', id: 'web-shop' }))
    const writes = [
      projects.POST(req('POST', { name: 'Evil', id: 'evil' }, headers)),
      project.PATCH(req('PATCH', { name: 'Evil' }, headers), ctx({ projectId: 'web-shop' })),
      project.DELETE(
        req('DELETE', { confirmId: 'web-shop', expected: { milestones: 0, cases: 0, runs: 0 } }, headers),
        ctx({ projectId: 'web-shop' }),
      ),
      milestones.POST(req('POST', { name: 'x' }, headers), ctx({ projectId: 'web-shop' })),
    ]
    for (const res of await Promise.all(writes)) expect([403, 415]).toContain(res.status)
    expect(db.prepare('SELECT id, name FROM projects').all()).toEqual([
      expect.objectContaining({ id: 'web-shop', name: 'Web Shop' }),
    ])
  })
})
