import { fireEvent, render, screen } from "@testing-library/react"
import { ConnectButton } from "./connect-dialog"
import { mcpConfiguration, mcpEndpoint, projectInstruction } from "./connect"

describe("Connect (PROJ-5 AC-1)", () => {
  it("builds address and mcpServers configuration from the page address", () => {
    expect(mcpEndpoint("http://runbook.lan:3000/")).toBe("http://runbook.lan:3000/api/mcp")
    expect(JSON.parse(mcpConfiguration("http://runbook.lan:3000"))).toEqual({
      mcpServers: { runbook: { type: "http", url: "http://runbook.lan:3000/api/mcp" } },
    })
    expect(projectInstruction("shop")).toContain('"shop"')
  })

  it("shows address, project ID and configuration and copies them", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    render(<ConnectButton projectId="shop" />)
    fireEvent.click(screen.getByRole("button", { name: "Connect" }))
    const origin = window.location.origin
    expect(await screen.findByTestId("connect-address")).toHaveTextContent(`${origin}/api/mcp`)
    expect(screen.getByTestId("connect-project-id")).toHaveTextContent("shop")
    expect(screen.getByTestId("connect-configuration").textContent).toContain('"mcpServers"')
    fireEvent.click(screen.getByRole("button", { name: "Copy configuration" }))
    expect(writeText).toHaveBeenCalledWith(mcpConfiguration(origin))
    expect(await screen.findByText("Copied")).toBeInTheDocument()
  })
})
