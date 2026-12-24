import { expect, test, type APIRequestContext, type Page } from "@playwright/test"

// PROJ-3 Manual Test Cases — critical browser journeys. Run with `npm run test:e2e`.
// Projects and milestones are set up through the API; each test uses its own project ID.

const unique = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`

async function api(request: APIRequestContext, baseURL: string, url: string, data: unknown) {
  const res = await request.post(url, { data, headers: { origin: baseURL } })
  expect(res.ok()).toBeTruthy()
  return res.json()
}

async function setup(page: Page, baseURL: string, milestones = ["v1", "v2"]) {
  const id = unique("cases")
  await api(page.request, baseURL, "/api/projects", { name: "Cases", id })
  const created = []
  for (const name of milestones) {
    created.push(await api(page.request, baseURL, `/api/projects/${id}/milestones`, { name }))
  }
  const url = (m: { id: number }) => `/projects/${id}/milestones/${m.id}`
  return { id, milestones: created as { id: number }[], url }
}

async function addCase(page: Page, title: string, fields: { group?: string; step?: string } = {}) {
  await page.getByRole("button", { name: "Add case" }).first().click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Title").fill(title)
  if (fields.group) await dialog.getByLabel("Group").fill(fields.group)
  if (fields.step) await dialog.getByLabel("Step 1: action").fill(fields.step)
  await dialog.getByRole("button", { name: "Add case" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
}

test.describe("PROJ-3 manual test cases", () => {
  test("AC-1/AC-5/AC-10: add a case with only a title", async ({ page, baseURL }) => {
    const { milestones, url } = await setup(page, baseURL!)
    await page.goto(url(milestones[0]))
    await expect(page.getByRole("tabpanel").getByText("No cases yet")).toBeVisible()
    await addCase(page, "Log in")
    await expect(page.getByRole("heading", { name: /General/ })).toBeVisible()
    await page.getByRole("button", { name: "Log in", exact: true }).click()
    await expect(page.getByText(/^case-\d+$/)).toBeVisible()
  })

  test("AC-7/AC-8/AC-9: grouped list with details and safe links", async ({ page, baseURL }) => {
    const { milestones, url } = await setup(page, baseURL!)
    await page.goto(url(milestones[0]))
    await addCase(page, "General case")
    await addCase(page, "Login case", { group: "Login", step: "Open https://example.com/login" })
    await addCase(page, "Admin case", { group: "admin" })
    const headings = page.locator("[role=tabpanel] h3")
    await expect(headings).toHaveText([/admin/, /Login/, /General/])
    await page.getByRole("button", { name: "Login case", exact: true }).click()
    const link = page.getByRole("link", { name: "https://example.com/login" })
    await expect(link).toHaveAttribute("target", "_blank")
    await expect(link).toHaveAttribute("rel", /noopener/)
  })

  test("AC-13/EC-8: edit a case, unsaved input asks before closing", async ({ page, baseURL }) => {
    const { milestones, url } = await setup(page, baseURL!)
    await page.goto(url(milestones[0]))
    await addCase(page, "Old title")
    await page.getByRole("button", { name: "Edit “Old title”" }).click()
    await expect(page.getByRole("dialog").getByLabel("ID")).toBeDisabled()
    await page.getByRole("dialog").getByLabel("Title").fill("New title")
    await page.getByRole("button", { name: "Cancel" }).click()
    await expect(page.getByText("Discard changes?")).toBeVisible()
    await page.getByRole("button", { name: "Keep editing" }).click()
    await page.getByRole("button", { name: "Save" }).click()
    await expect(page.getByRole("button", { name: "New title", exact: true })).toBeVisible()
  })

  test("AC-17/AC-19: move and delete selected cases", async ({ page, baseURL }) => {
    const { milestones, url } = await setup(page, baseURL!)
    await page.goto(url(milestones[0]))
    await addCase(page, "Move me")
    await addCase(page, "Delete me")
    await page.getByRole("checkbox", { name: "Select “Move me”" }).click()
    await page.getByRole("button", { name: "Move", exact: true }).click()
    await page.getByRole("dialog").getByText("v2").click()
    await page.getByRole("dialog").getByRole("button", { name: "Move", exact: true }).click()
    await expect(page.getByRole("button", { name: "Move me", exact: true })).toHaveCount(0)

    await page.getByRole("checkbox", { name: "Select “Delete me”" }).click()
    await page.getByRole("button", { name: "Delete", exact: true }).last().click()
    await expect(page.getByRole("dialog")).toContainText("Delete 1 case?")
    await page.getByRole("button", { name: "Delete permanently" }).click()
    await expect(page.getByRole("tabpanel").getByText("No cases yet")).toBeVisible()

    await page.goto(url(milestones[1]))
    await expect(page.getByRole("button", { name: "Move me", exact: true })).toBeVisible()
  })

  test("AC-20: a completed milestone is read-only", async ({ page, baseURL }) => {
    const { milestones, url } = await setup(page, baseURL!, ["v1"])
    await page.goto(url(milestones[0]))
    await addCase(page, "Read me")
    await api(page.request, baseURL!, `/api/milestones/${milestones[0].id}/complete`, {
      expected: { open: 1, failed: 0 },
    })
    await page.reload()
    await expect(page.getByRole("button", { name: "Read me", exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Add case" })).toHaveCount(0)
    await expect(page.getByRole("checkbox")).toHaveCount(0)
  })
})
