import { render, screen } from '@testing-library/react'
import Home from './page'

vi.mock('next/font/local', () => ({
  default: () => ({ variable: 'font-local' }),
}))

beforeAll(() => {
  window.matchMedia = vi.fn().mockImplementation((query: string) => ({
    matches: false,
    media: query,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia
})

const DESCRIPTION =
  'Track manual tests, tasks and automated test runs for each project milestone in one place.'

describe('Home page', () => {
  it('shows the Runbook heading and a short description', () => {
    render(<Home />)
    expect(screen.getByRole('heading', { level: 1, name: 'Runbook' })).toBeInTheDocument()
    expect(screen.getByText(DESCRIPTION)).toBeInTheDocument()
  })

  it('links only to the design system and shows no template images', () => {
    const { container } = render(<Home />)
    const links = container.querySelectorAll('a')
    expect(links).toHaveLength(1)
    expect(screen.getByRole('link', { name: 'Design System' })).toHaveAttribute('href', '/design-system')
    expect(container.querySelectorAll('img')).toHaveLength(0)
  })

  it('offers the theme switch (System, Light, Dark)', () => {
    render(<Home />)
    expect(screen.getByRole('group', { name: 'Theme' })).toBeInTheDocument()
  })
})

describe('Root layout metadata', () => {
  it('uses Runbook as title and a product description', async () => {
    const { metadata } = await import('./layout')
    expect(metadata.title).toBe('Runbook')
    expect(metadata.description).toBe(DESCRIPTION)
  })
})
