import { expect, test, type Page } from "@playwright/test"

// PROJ-2 Projects & Milestones — critical browser journeys. Run with `npm run test:e2e`.
// Each test uses its own project ID, so tests do not depend on each other or on existing data.

const unique = (prefix: string) => `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`

async function openNavigation(page: Page) {
  const menu = page.getByRole("button", { name: "Open navigation" })
  if (await menu.isVisible()) await menu.click()
}

async function createProject(page: Page, name: string, id: string) {
  await page.goto("/")
  await page.getByRole("button", { name: "Create project" }).first().click()
  await page.getByLabel("Name").fill(name)
  await page.getByLabel("ID", { exact: true }).fill(id)
  await page.getByRole("button", { name: "Create", exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`/projects/${id}$`))
}

async function createMilestone(page: Page, name: string) {
  await page.getByRole("button", { name: "Create milestone" }).first().click()
  await page.getByLabel("Name").fill(name)
  await page.getByRole("button", { name: "Create", exact: true }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
}

test.describe("PROJ-2 projects & milestones", () => {
  test("AC-1/AC-3/AC-6/AC-17: create project and milestone, see it in the navigation", async ({ page }) => {
    const id = unique("shop")
    await page.goto("/")
    await page.getByRole("button", { name: "Create project" }).first().click()
    await page.getByLabel("Name").fill("Web Shop")
    await expect(page.getByLabel("ID", { exact: true })).toHaveValue("web-shop")
    await page.getByLabel("ID", { exact: true }).fill(id)
    await page.getByRole("button", { name: "Create", exact: true }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${id}$`))

    await createMilestone(page, "v1.4")
    await expect(page.getByRole("list", { name: "Open milestones" }).getByRole("link", { name: "v1.4" })).toBeVisible()
    await openNavigation(page)
    const nav = page.locator("[data-slot=sidebar]").last()
    await expect(nav.getByRole("link", { name: "v1.4" }).first()).toBeVisible()

    // The same ID again is refused at the field.
    await page.goto("/")
    await page.getByRole("button", { name: "Create project" }).first().click()
    await page.getByLabel("Name").fill("Copy")
    await page.getByLabel("ID", { exact: true }).fill(id)
    await page.getByRole("button", { name: "Create", exact: true }).click()
    await expect(page.getByText("This ID is already in use")).toBeVisible()
  })

  test("AC-9/AC-10/AC-11: complete, refuse rename, reopen", async ({ page }) => {
    const id = unique("app")
    await createProject(page, "App", id)
    await createMilestone(page, "Beta")
    await page.getByRole("list", { name: "Open milestones" }).getByRole("link", { name: "Beta" }).click()
    await expect(page.getByRole("tab", { name: "Manual" })).toBeVisible()
    await expect(page.getByRole("tab", { name: "Automated" })).toBeVisible()
    await page.getByRole("button", { name: "Complete" }).click()
    await expect(page.getByText("Completed", { exact: true })).toBeVisible()
    await page.getByRole("button", { name: "Rename" }).click()
    await expect(page.getByText("This milestone is completed. Reopen it to make changes.").first()).toBeVisible()
    await page.getByRole("button", { name: "Reopen" }).click()
    await expect(page.getByRole("button", { name: "Complete" })).toBeVisible()
  })

  test("AC-14/EC-5: delete a project only with the typed ID, old link shows Not found", async ({ page }) => {
    const id = unique("gone")
    await createProject(page, "Gone", id)
    await createMilestone(page, "v1")
    await page.getByRole("button", { name: "Delete project" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toContainText("1 milestone")
    const confirm = dialog.getByRole("button", { name: "Delete project" })
    await expect(confirm).toBeDisabled()
    await dialog.getByRole("textbox").fill(id)
    await expect(confirm).toBeEnabled()
    await confirm.click()
    await expect(page).toHaveURL(/\/$/)
    await page.goto(`/projects/${id}`)
    await expect(page.getByRole("heading", { name: "Not found" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Go to all projects" })).toBeVisible()
  })

  test("AC-21: a write from another website is refused", async ({ request, baseURL }) => {
    const res = await request.post(`${baseURL}/api/projects`, {
      headers: { origin: "http://other-site.test", "content-type": "application/json" },
      data: { name: "Evil", id: unique("evil") },
    })
    expect(res.status()).toBe(403)
  })

  test("AC-18: on a phone the menu opens the navigation and closes after a choice", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 740 })
    const id = unique("mobile")
    await createProject(page, `Mobile ${id}`, id)
    await page.goto("/design-system")
    await page.getByRole("button", { name: "Open navigation" }).click()
    const sheet = page.locator("[data-mobile=true]")
    await expect(sheet).toBeVisible()
    await sheet.getByRole("link", { name: `Mobile ${id}` }).click()
    await expect(page).toHaveURL(new RegExp(`/projects/${id}$`))
    await expect(sheet).toHaveCount(0)
  })
})
