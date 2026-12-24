import { expect, test, type APIRequestContext } from "@playwright/test"

// PROJ-6 Automated Runs — critical journeys. Run with `npm run test:e2e`.
// Runs arrive via MCP (plain HTTP without Origin, like a CI job or an AI tool).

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
  const id = unique("runs")
  const res = await request.post("/api/projects", { data: { name: "Runs", id }, headers: { origin: baseURL } })
  expect(res.ok()).toBeTruthy()
  const milestone = await (
    await request.post(`/api/projects/${id}/milestones`, { data: { name: "v1" }, headers: { origin: baseURL } })
  ).json()
  return { id, url: `/projects/${id}/milestones/${milestone.id}` }
}

test("AC-12: empty tab points to Connect", async ({ page, baseURL }) => {
  const { id, url } = await setup(page.request, baseURL!)
  await page.goto(url)
  await page.getByRole("tab", { name: "Automated" }).click()
  await expect(page.getByText("No automated runs yet.")).toBeVisible()
  await expect(page.getByRole("link", { name: /Connect/ })).toHaveAttribute("href", `/projects/${id}`)
})

test("AC-1/AC-8/AC-9/AC-11: a failed run shows on the tab, opens with its failures", async ({ page, baseURL }) => {
  const { id, url } = await setup(page.request, baseURL!)
  const recorded = await tool(page.request, "record_run", {
    projectId: id,
    milestone: "v1",
    name: "e2e",
    key: "ci-1",
    passed: 8,
    failed: 1,
    skipped: 0,
    version: "1.0.0",
    logUrl: "https://ci.example.com/1",
    failures: [{ name: "checkout pays", message: "Expected 200, got 500" }],
  })
  expect(recorded.isError).toBe(false)
  await tool(page.request, "record_run", { projectId: id, milestone: "v1", name: "unit", key: "ci-2", passed: 3, failed: 0, skipped: 0 })

  await page.goto(url)
  const tab = page.getByRole("tab", { name: /Automated/ })
  await expect(tab).toContainText("1 failed")
  await tab.click()
  await expect(page.locator("[data-run]")).toHaveCount(2)
  await expect(page.locator("[data-run]").first()).toHaveAttribute("data-run", "e2e")
  await page.getByRole("button", { name: /e2e/ }).click()
  await expect(page.getByText("Expected 200, got 500")).toBeVisible()
  await expect(page.getByRole("link", { name: /ci\.example\.com\/1/ })).toBeVisible()

  // A passing newer run of the same name removes the hint (AC-11).
  await tool(page.request, "record_run", { projectId: id, milestone: "v1", name: "e2e", key: "ci-3", passed: 9, failed: 0, skipped: 0 })
  await page.reload()
  await expect(page.getByRole("tab", { name: /Automated/ })).not.toContainText("failed")
})

test("AC-13: completing names failed runs and needs confirmation", async ({ page, baseURL }) => {
  const { id, url } = await setup(page.request, baseURL!)
  await tool(page.request, "record_run", {
    projectId: id, milestone: "v1", name: "build", key: "b-1", aborted: true, abortMessage: "Compilation failed",
  })
  await page.goto(url)
  await page.getByRole("button", { name: "Complete" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toContainText("The newest automated run failed for 1 name")
  await expect(dialog.getByRole("list", { name: "Failed automated runs" })).toContainText("build")
  await dialog.getByRole("button", { name: "Complete anyway" }).click()
  await expect(page.getByRole("note")).toContainText("completed and read-only")
})

test("AC-15: a run is deleted after the question", async ({ page, baseURL }) => {
  const { id, url } = await setup(page.request, baseURL!)
  await tool(page.request, "record_run", { projectId: id, milestone: "v1", name: "unit", key: "u-1", passed: 3, failed: 0, skipped: 0 })
  await page.goto(url)
  await page.getByRole("tab", { name: /Automated/ }).click()
  await page.getByRole("button", { name: /unit/ }).click()
  await page.locator(`[data-run="unit"]`).getByRole("button", { name: "Delete" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete permanently" }).click()
  await expect(page.getByText("No automated runs yet.")).toBeVisible()
})
