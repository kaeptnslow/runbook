import { expect, test, type APIRequestContext } from "@playwright/test"

// PROJ-5 MCP Access — critical journeys. Run with `npm run test:e2e`.
// The MCP client is simulated with plain HTTP requests (no Origin header, like an AI tool).

const unique = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`

let rpcId = 1

async function tool(request: APIRequestContext, name: string, args: Record<string, unknown>) {
  const res = await request.post("/api/mcp", {
    data: { jsonrpc: "2.0", id: rpcId++, method: "tools/call", params: { name, arguments: args } },
  })
  expect(res.status()).toBe(200)
  const body = await res.json()
  return {
    isError: body.result.isError === true,
    data: body.result.structuredContent as Record<string, any>,
  }
}

async function setup(request: APIRequestContext, baseURL: string) {
  const id = unique("mcp")
  const res = await request.post("/api/projects", { data: { name: "MCP", id }, headers: { origin: baseURL } })
  expect(res.ok()).toBeTruthy()
  const milestone = await (
    await request.post(`/api/projects/${id}/milestones`, { data: { name: "v1" }, headers: { origin: baseURL } })
  ).json()
  return { id, url: `/projects/${id}/milestones/${milestone.id}` }
}

test("AC-1: Connect shows address, project ID and a configuration", async ({ page, baseURL }) => {
  const { id } = await setup(page.request, baseURL!)
  await page.goto(`/projects/${id}`)
  await page.getByRole("button", { name: "Connect" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByTestId("connect-address")).toHaveText(`${baseURL}/api/mcp`)
  await expect(dialog.getByTestId("connect-project-id")).toHaveText(id)
  await expect(dialog.getByTestId("connect-configuration")).toContainText('"mcpServers"')
  await expect(dialog.getByTestId("connect-configuration")).toContainText(`${baseURL}/api/mcp`)
})

test("AC-7/AC-14/AC-15: cases entered via MCP and hints in the list", async ({ page, baseURL }) => {
  const { id, url } = await setup(page.request, baseURL!)
  const entered = await tool(page.request, "upsert_cases", {
    projectId: id,
    milestone: "v1",
    cases: [
      { key: "login", title: "Log in", steps: [{ action: "Open login", expected: "Form shown" }] },
      { key: "cart", title: "Add to cart" },
    ],
  })
  expect(entered.data.created).toEqual(["login", "cart"])
  const listed = await tool(page.request, "list_cases", { projectId: id, milestone: "v1" })
  const version = (key: string) => listed.data.cases.find((c: { key: string }) => c.key === key).version
  await tool(page.request, "set_case_status", {
    projectId: id, milestone: "v1", key: "login", status: "open", note: "Fixed the redirect", version: version("login"),
  })
  await tool(page.request, "set_case_status", {
    projectId: id, milestone: "v1", key: "cart", status: "skipped", note: "Not in this release", version: version("cart"),
  })

  await page.goto(url)
  const login = page.locator("li", { has: page.getByRole("button", { name: "Log in", exact: true }) })
  await expect(login.getByTestId("mcp-hint")).toContainText("Ready for retest")
  await expect(login.getByTestId("mcp-hint")).toContainText("Fixed the redirect")
  const cart = page.locator("li", { has: page.getByRole("button", { name: "Add to cart", exact: true }) })
  await expect(cart.getByTestId("mcp-hint")).toContainText("Set via MCP: Not in this release")

  // The next rating removes the hint (AC-14).
  await login.getByRole("button", { name: 'Mark "Log in" as passed' }).click()
  await expect(login.getByTestId("mcp-hint")).toHaveCount(0)
})

test("AC-21: requests from a foreign web page are refused", async ({ request, baseURL }) => {
  const { id } = await setup(request, baseURL!)
  const res = await request.post("/api/mcp", {
    data: { jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "list_milestones", arguments: { projectId: id } } },
    headers: { origin: "https://foreign.example", "sec-fetch-site": "cross-site" },
  })
  expect(res.status()).toBe(403)
  expect(await res.text()).not.toContain('"v1"')
})
