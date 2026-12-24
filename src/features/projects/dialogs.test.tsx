import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { NameDialog } from './name-dialog'
import { CopyIdButton } from './copy-id-button'
import { DeleteProjectButton } from './project-actions'

const push = vi.fn()
const refresh = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push, refresh }) }))

const fetchMock = vi.fn()
beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const reply = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } }))

function openCreateProject(onSaved = vi.fn()) {
  render(<NameDialog mode={{ kind: 'create-project' }} open onOpenChange={() => {}} onSaved={onSaved} />)
  return onSaved
}

describe('Create project dialog', () => {
  it('AC-1/EC-7: suggests the ID from the name until the ID is edited', () => {
    openCreateProject()
    const name = screen.getByLabelText('Name')
    const id = screen.getByLabelText('ID')
    fireEvent.change(name, { target: { value: 'Web Shop' } })
    expect(id).toHaveValue('web-shop')
    fireEvent.change(name, { target: { value: '???' } })
    expect(id).toHaveValue('')
    fireEvent.change(id, { target: { value: 'my-id' } })
    fireEvent.change(name, { target: { value: 'Prüfung' } })
    expect(id).toHaveValue('my-id')
  })

  it('AC-2: shows the reason at the field and sends nothing', async () => {
    openCreateProject()
    fireEvent.change(screen.getByLabelText('ID'), { target: { value: 'A' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText('Enter a name')).toBeInTheDocument()
    expect(screen.getByText(/2 to 40 characters long/)).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('AC-3: shows "This ID is already in use" at the ID field', async () => {
    fetchMock.mockReturnValue(reply(409, { error: 'This ID is already in use', code: 'duplicate', fieldErrors: { id: 'This ID is already in use' } }))
    openCreateProject()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Web Shop' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText('This ID is already in use')).toBeInTheDocument()
  })

  it('EC-6: keeps the input when saving fails and offers "Try again"', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('network')).mockReturnValueOnce(reply(201, { id: 'web-shop' }))
    const onSaved = openCreateProject()
    fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Web Shop' } })
    fireEvent.click(screen.getByRole('button', { name: 'Create' }))
    expect(await screen.findByText(/Could not save/)).toBeInTheDocument()
    expect(screen.getByLabelText('Name')).toHaveValue('Web Shop')
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }))
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith({ id: 'web-shop' }))
  })
})

describe('Copy ID', () => {
  it('AC-5: copies and confirms', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<CopyIdButton id="web-shop" />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy ID' }))
    expect(await screen.findByRole('button', { name: 'Copied' })).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledWith('web-shop')
  })

  it('EC-8: selects the ID when the clipboard is refused', async () => {
    const writeText = vi.fn().mockRejectedValue(new Error('denied'))
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    render(<CopyIdButton id="web-shop" />)
    fireEvent.click(screen.getByRole('button', { name: 'Copy ID' }))
    expect(await screen.findByText(/The ID is selected/)).toBeInTheDocument()
    expect(window.getSelection()?.toString()).toBe('web-shop')
  })
})

describe('Delete project', () => {
  it('AC-14: names the numbers and enables the button only for the exact ID', async () => {
    render(
      <DeleteProjectButton
        projectId="web-shop"
        name="Web Shop"
        counts={{ milestones: 3, completed: 1, cases: 0, runs: 0 }}
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Delete project' }))
    expect(await screen.findByText(/3 milestones \(1 completed\), 0 cases and 0 automated runs/)).toBeInTheDocument()
    const confirm = () => screen.getAllByRole('button', { name: 'Delete project' }).at(-1)!
    expect(confirm()).toBeDisabled()
    const input = screen.getByLabelText(/to confirm/)
    fireEvent.change(input, { target: { value: 'Web-Shop' } })
    expect(confirm()).toBeDisabled()
    fireEvent.change(input, { target: { value: 'web-shop' } })
    expect(confirm()).toBeEnabled()
  })

  it('EC-4: shows the new numbers and deletes nothing when content was added', async () => {
    fetchMock.mockReturnValue(
      reply(409, { error: 'The content has changed since you opened this dialog. Check the new numbers.', code: 'confirm', counts: { milestones: 4, cases: 0, runs: 0 } }),
    )
    render(<DeleteProjectButton projectId="web-shop" name="Web Shop" counts={{ milestones: 3, completed: 0, cases: 0, runs: 0 }} />)
    fireEvent.click(screen.getByRole('button', { name: 'Delete project' }))
    fireEvent.change(await screen.findByLabelText(/to confirm/), { target: { value: 'web-shop' } })
    fireEvent.click(screen.getAllByRole('button', { name: 'Delete project' }).at(-1)!)
    expect(await screen.findByText(/content has changed/)).toBeInTheDocument()
    expect(screen.getByText(/4 milestones/)).toBeInTheDocument()
    expect(push).not.toHaveBeenCalled()
  })
})
