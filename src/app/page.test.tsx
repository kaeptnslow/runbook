import { render, screen, within } from '@testing-library/react'
import { ProjectsOverview } from '@/features/projects/projects-overview'
import type { ProjectOverview } from '@/lib/server/store'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}))

const DESCRIPTION =
  'Track manual tests, tasks and automated test runs for each project milestone in one place.'

const milestone = (id: number, name: string, status: 'open' | 'completed' = 'open') => ({
  id,
  projectId: 'web-shop',
  name,
  status,
  createdAt: '2026-12-24T10:00:00.000Z',
  completedAt: null,
  content: { cases: 0, passed: 0, failed: 0, skipped: 0, open: 0, runs: 0, failedRuns: 0 },
})

const project = (id: string, name: string, open = [milestone(1, 'v1.4')]): ProjectOverview => ({
  id,
  name,
  createdAt: '2026-12-24T10:00:00.000Z',
  openMilestones: open,
  completedMilestones: [],
})

describe('Start page (PROJ-2)', () => {
  it('shows the heading, the description and the main action', () => {
    render(<ProjectsOverview projects={[]} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Projects' })).toBeInTheDocument()
    expect(screen.getByText(DESCRIPTION)).toBeInTheDocument()
  })

  it('AC-16: without projects shows a sentence with the button to create one', () => {
    render(<ProjectsOverview projects={[]} />)
    expect(screen.getByText(/No projects yet/)).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Create project' })).toHaveLength(2)
  })

  it('AC-15: lists projects in the given order with open milestones and "No cases yet"', () => {
    render(
      <ProjectsOverview projects={[project('alpha', 'Alpha'), project('web-shop', 'Web Shop')]} />,
    )
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual(['Alpha', 'Web Shop'])
    const list = screen.getByRole('list', { name: 'Open milestones of Web Shop' })
    expect(within(list).getByRole('link', { name: 'v1.4' })).toBeInTheDocument()
    expect(within(list).getByText('No cases yet')).toBeInTheDocument()
  })

  it('AC-16: a project without milestones offers "Create milestone"', () => {
    render(<ProjectsOverview projects={[project('web-shop', 'Web Shop', [])]} />)
    expect(screen.getByText('No milestones yet.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Create milestone' })).toBeInTheDocument()
  })

  it('EC-9: names with HTML are shown as plain text', () => {
    const { container } = render(
      <ProjectsOverview projects={[project('x-1', '<img src=x onerror=alert(1)>')]} />,
    )
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument()
    expect(container.querySelectorAll('img')).toHaveLength(0)
  })
})

describe('Root layout metadata', () => {
  it('uses Runbook as title and a product description', async () => {
    vi.doMock('next/font/local', () => ({ default: () => ({ variable: 'font-local' }) }))
    vi.doMock('@/lib/server/db', () => ({ getDb: vi.fn() }))
    vi.doMock('@/lib/server/backup-runtime', () => ({ backupContext: vi.fn() }))
    const { metadata } = await import('./layout')
    expect(metadata.title).toBe('Runbook')
    expect(metadata.description).toBe(DESCRIPTION)
  })
})
