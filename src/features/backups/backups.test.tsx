import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import type { BackupEntry } from "@/lib/server/backups"
import { BackupsView } from "./backups-view"

const refresh = vi.fn()
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh }) }))
const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  refresh.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})
afterEach(() => vi.unstubAllGlobals())

const reply = (status: number, body: unknown) =>
  Promise.resolve(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }))

const entry = (over: Partial<BackupEntry> = {}): BackupEntry => ({
  name: "runbook-backup-2026-12-24T03-00-00.000Z-daily.sqlite",
  kind: "daily",
  label: "weekly",
  createdAt: "2026-12-24T03:00:00.000Z",
  size: 2048,
  usable: true,
  ...over,
})

const view = (backups: BackupEntry[], folderConfigured = true) =>
  render(
    <BackupsView
      backups={backups}
      folder="/backups"
      folderConfigured={folderConfigured}
      folderError={null}
      running={null}
      restored={false}
    />,
  )

describe("Backups page", () => {
  it("shows the empty state with Back up now (AC-9) and the folder hint (AC-7)", () => {
    view([], false)
    expect(screen.getByText("No backups yet")).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Back up now" })).toHaveLength(2)
    expect(screen.getByText(/do not\s+protect against a failure of that disk/)).toBeInTheDocument()
  })

  it("lists date, type, size and actions; unusable ones cannot be restored (AC-8, AC-10, EC-1)", () => {
    view([
      entry(),
      entry({ name: "runbook-backup-2026-12-23T03-00-00.000Z-manual.sqlite", kind: "manual", label: "manual", usable: false, reason: "The file is damaged." }),
    ])
    expect(screen.getByText("Weekly")).toBeInTheDocument()
    expect(screen.getAllByText("2.0 KB")).toHaveLength(2)
    expect(screen.getByText("The file is damaged.")).toBeInTheDocument()
    const links = screen.getAllByRole("link", { name: /Download backup/ })
    expect(links).toHaveLength(1)
    expect(links[0]).toHaveAttribute("href", `/api/backups/${encodeURIComponent(entry().name)}/download`)
    const restore = screen.getAllByRole("button", { name: /Restore backup/ })
    expect(restore[0]).toBeEnabled()
    expect(restore[1]).toBeDisabled()
  })

  it("shows progress and the result of Back up now (AC-3)", async () => {
    let resolve!: (r: Response) => void
    fetchMock.mockReturnValueOnce(new Promise<Response>((r) => (resolve = r)))
    view([])
    fireEvent.click(screen.getAllByRole("button", { name: "Back up now" })[0])
    expect(await screen.findByText(/Backing up… Reading/)).toBeInTheDocument()
    resolve(await reply(201, { backup: entry({ kind: "manual", label: "manual" }) }))
    expect(await screen.findByText(/Backup created and checked/)).toBeInTheDocument()
    expect(refresh).toHaveBeenCalled()
  })

  it("shows the reason when a backup fails (EC-5)", async () => {
    fetchMock.mockReturnValueOnce(reply(500, { error: "The backup failed: The backup folder is full." }))
    view([])
    fireEvent.click(screen.getAllByRole("button", { name: "Back up now" })[0])
    expect(await screen.findByText("The backup failed: The backup folder is full.")).toBeInTheDocument()
  })
})

describe("Restore dialog", () => {
  it("shows the overview and enables Restore only for exactly RESTORE (AC-12, AC-13)", async () => {
    fetchMock.mockReturnValueOnce(
      reply(200, {
        name: entry().name,
        createdAt: entry().createdAt,
        label: "weekly",
        usable: true,
        backup: { projects: 2, cases: 30, images: 4 },
        current: { projects: 3, cases: 41, images: 7 },
      }),
    )
    view([entry()])
    fireEvent.click(screen.getByRole("button", { name: /Restore backup/ }))
    expect(await screen.findByText("In backup")).toBeInTheDocument()
    expect(screen.getByText("30")).toBeInTheDocument()
    expect(screen.getByText("41")).toBeInTheDocument()
    expect(screen.getByText(/current state will be replaced/)).toBeInTheDocument()
    const button = screen.getByRole("button", { name: "Restore" })
    const input = screen.getByLabelText("Type RESTORE to confirm")
    expect(button).toBeDisabled()
    for (const typed of ["restore", "RESTOR", "RESTORE "]) {
      fireEvent.change(input, { target: { value: typed } })
      expect(button).toBeDisabled()
    }
    fireEvent.change(input, { target: { value: "RESTORE" } })
    expect(button).toBeEnabled()

    fetchMock.mockReturnValueOnce(reply(500, { error: "The current state could not be backed up, so nothing was replaced. Reason: The backup folder is full." }))
    fireEvent.click(button)
    expect(await screen.findByText(/nothing was replaced/)).toBeInTheDocument()
    await waitFor(() => expect(fetchMock).toHaveBeenLastCalledWith(
      `/api/backups/${encodeURIComponent(entry().name)}/restore`,
      expect.objectContaining({ method: "POST", body: JSON.stringify({ confirm: "RESTORE" }) }),
    ))
  })

  it("explains why a backup cannot be restored (EC-1, EC-6)", async () => {
    fetchMock.mockReturnValueOnce(
      reply(200, { name: entry().name, createdAt: entry().createdAt, label: "weekly", usable: false, reason: "This backup is from a newer version of Runbook.", backup: null, current: { projects: 1, cases: 1, images: 0 } }),
    )
    view([entry()])
    fireEvent.click(screen.getByRole("button", { name: /Restore backup/ }))
    expect(await screen.findByText(/newer version of Runbook/)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Restore" })).toBeNull()
  })
})
