/** Texts of the "Connect" dialog (PROJ-5 AC-1). */

export const MCP_PATH = "/api/mcp"
export const MCP_SERVER_NAME = "runbook"

export function mcpEndpoint(origin: string): string {
  return `${origin.replace(/\/+$/, "")}${MCP_PATH}`
}

/** The common "mcpServers" format, read by most AI tools. */
export function mcpConfiguration(origin: string): string {
  return JSON.stringify(
    { mcpServers: { [MCP_SERVER_NAME]: { type: "http", url: mcpEndpoint(origin) } } },
    null,
    2,
  )
}

/** A line for the project's AI instructions, so it always sends the right project ID (AC-2). */
export function projectInstruction(projectId: string): string {
  return `Use the Runbook MCP server for manual test cases and tasks. Always pass projectId "${projectId}".`
}
