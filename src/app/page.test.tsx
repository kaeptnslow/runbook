import { render, screen } from '@testing-library/react'
import Home from './page'

vi.mock('next/font/google', () => ({
  Geist: () => ({ variable: 'font-geist' }),
}))

const DESCRIPTION =
  'Track manual tests, tasks and automated test runs for each project milestone in one place.'

describe('Home page', () => {
  it('shows the Runbook heading and a short description', () => {
    render(<Home />)
    expect(screen.getByRole('heading', { level: 1, name: 'Runbook' })).toBeInTheDocument()
    expect(screen.getByText(DESCRIPTION)).toBeInTheDocument()
  })

  it('contains no external links and no template images', () => {
    const { container } = render(<Home />)
    expect(container.querySelectorAll('a')).toHaveLength(0)
    expect(container.querySelectorAll('img')).toHaveLength(0)
  })
})

describe('Root layout metadata', () => {
  it('uses Runbook as title and a product description', async () => {
    const { metadata } = await import('./layout')
    expect(metadata.title).toBe('Runbook')
    expect(metadata.description).toBe(DESCRIPTION)
  })
})
