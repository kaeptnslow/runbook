import { expect, test, type APIRequestContext, type Page } from "@playwright/test"

// PROJ-4 Results & Screenshots — critical browser journeys. Run with `npm run test:e2e`.
// Projects, milestones and cases are set up through the API; each test uses its own project ID.

const unique = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}${Math.floor(Math.random() * 1e4)}`

async function api(request: APIRequestContext, baseURL: string, url: string, data: unknown) {
  const res = await request.post(url, { data, headers: { origin: baseURL } })
  expect(res.ok()).toBeTruthy()
  return res.json()
}

async function setup(page: Page, baseURL: string, titles: { title: string; kind?: string }[]) {
  const id = unique("results")
  await api(page.request, baseURL, "/api/projects", { name: "Results", id })
  const milestone = await api(page.request, baseURL, `/api/projects/${id}/milestones`, { name: "v1" })
  const cases = []
  for (const t of titles) {
    cases.push(await api(page.request, baseURL, `/api/milestones/${milestone.id}/cases`, t))
  }
  const url = `/projects/${id}/milestones/${milestone.id}`
  return { id, milestone, cases, url }
}

/** Pastes a generated PNG into the focused element, as the clipboard would (AC-7). */
async function pasteImage(page: Page, type = "image/png") {
  await page.evaluate(async (mime) => {
    const canvas = document.createElement("canvas")
    canvas.width = 40
    canvas.height = 30
    const ctx = canvas.getContext("2d")!
    ctx.fillStyle = "#c00"
    ctx.fillRect(0, 0, 40, 30)
    const blob: Blob =
      mime === "image/png"
        ? await new Promise((resolve) => canvas.toBlob((b) => resolve(b!), "image/png"))
        : new Blob(["GIF89a not really"], { type: mime })
    const data = new DataTransfer()
    data.items.add(new File([blob], "shot", { type: mime }))
    const target = document.activeElement ?? document.body
    target.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }))
  }, type)
}

test.describe("PROJ-4 results and screenshots", () => {
  test("AC-1/AC-2/AC-3/AC-16: rate with one click, reset and undo", async ({ page, baseURL }) => {
    const { url } = await setup(page, baseURL!, [{ title: "Log in" }, { title: "Log out" }])
    await page.goto(url)
    await page.getByRole("button", { name: 'Mark "Log in" as passed' }).click()
    const row = page.locator("li", { has: page.getByRole("button", { name: "Log in", exact: true }) })
    await expect(row.locator("[data-status=passed]").first()).toBeVisible()
    await expect(page.getByText("1 passed, 0 failed, 0 skipped, 1 open")).toBeVisible()
    await expect(page.getByRole("button", { name: "Undo" })).toBeVisible()

    await page.getByRole("button", { name: 'Mark "Log in" as passed' }).click()
    await expect(row.locator("[data-status=open]").first()).toBeVisible()
    await page.getByRole("button", { name: "Undo" }).click()
    await expect(row.locator("[data-status=passed]").first()).toBeVisible()
    await expect(page.getByRole("button", { name: "Undo" })).toHaveCount(0)
    await page.reload()
    await expect(row.locator("[data-status=passed]").first()).toBeVisible()
  })

  test("AC-4/AC-5/AC-6/AC-7/AC-10/AC-11: fail with comment and pasted screenshot", async ({ page, baseURL }) => {
    test.skip(test.info().project.name !== "chromium", "Clipboard events are created in Chromium")
    const { url } = await setup(page, baseURL!, [{ title: "Checkout" }])
    await page.goto(url)
    await page.getByRole("button", { name: 'Mark "Checkout" as failed' }).click()
    const comment = page.getByLabel("Comment")
    await expect(comment).toBeFocused()
    await expect(page.getByText("Add a comment so the failure can be fixed").first()).toBeVisible()
    await comment.fill("Button does nothing")
    await expect(page.getByText("Saved")).toBeVisible({ timeout: 4000 })
    await pasteImage(page)
    await expect(page.getByRole("button", { name: "Open image 1 of 1" })).toBeVisible()
    await page.getByRole("button", { name: "Open image 1 of 1" }).click()
    await expect(page.getByRole("dialog")).toBeVisible()
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog")).toHaveCount(0)

    await page.reload()
    await page.getByRole("button", { name: "Checkout", exact: true }).click()
    await expect(page.getByLabel("Comment")).toHaveValue("Button does nothing")
    await page.getByRole("button", { name: /^History of/ }).click()
    await expect(page.getByRole("dialog")).toContainText("Button does nothing")
  })

  test("AC-9: a file in another format is refused with the reason", async ({ page, baseURL }) => {
    test.skip(test.info().project.name !== "chromium", "Clipboard events are created in Chromium")
    const { url } = await setup(page, baseURL!, [{ title: "Upload" }])
    await page.goto(url)
    await page.getByRole("button", { name: 'Mark "Upload" as failed' }).click()
    await expect(page.getByLabel("Comment")).toBeFocused()
    await pasteImage(page, "image/gif")
    await expect(page.getByText(/Only PNG, JPEG and WebP images can be added/)).toBeVisible()
  })

  test("AC-14/AC-15/AC-17: pass open cases and filter", async ({ page, baseURL }) => {
    const { url } = await setup(page, baseURL!, [
      { title: "Test A" },
      { title: "Task B", kind: "task" },
      { title: "Test C" },
    ])
    await page.goto(url)
    await page.getByRole("button", { name: 'Mark "Test C" as failed' }).click()
    await expect(page.getByRole("button", { name: /Failed\s*1/ })).toBeVisible()
    await page.getByRole("button", { name: "Pass open cases" }).click()
    const dialog = page.getByRole("dialog")
    await expect(dialog).toContainText("Pass 2 open cases?")
    await expect(dialog).toContainText("Tests (1)")
    await expect(dialog).toContainText("Tasks (1)")
    await dialog.getByRole("button", { name: "Pass 2 cases" }).click()
    await expect(page.getByText("2 cases passed.")).toBeVisible()
    await expect(page.getByText(/Passed together with others/).first()).toBeVisible()

    await page.getByRole("button", { name: /^Failed\s*1$/ }).click()
    await expect(page.getByRole("button", { name: "Test C", exact: true })).toBeVisible()
    await expect(page.getByRole("button", { name: "Test A", exact: true })).toHaveCount(0)
  })

  test("AC-4/AC-21/AC-22/AC-23: rows close and ticked cases are rated together", async ({ page, baseURL }) => {
    const { url } = await setup(page, baseURL!, [{ title: "One" }, { title: "Two" }, { title: "Three" }])
    await page.goto(url)
    const title = (name: string) => page.getByRole("button", { name, exact: true })
    for (const [name, status] of [["One", "passed"], ["Two", "skipped"]]) {
      await title(name).click()
      await expect(title(name)).toHaveAttribute("aria-expanded", "true")
      await page.getByRole("button", { name: `Mark "${name}" as ${status}` }).click()
      await expect(title(name)).toHaveAttribute("aria-expanded", "false")
    }
    await page.getByRole("checkbox", { name: "Select “Two”" }).click()
    await page.getByRole("checkbox", { name: "Select “Three”" }).click()
    await page.getByRole("button", { name: "Fail selected" }).click()
    await page.getByRole("dialog").getByRole("button", { name: "Fail 2 cases" }).click()
    await expect(page.getByText("2 cases failed.")).toBeVisible()
    await expect(page.getByRole("status").filter({ hasText: "2 cases failed." })).toBeFocused()
    await expect(page.getByText("1 passed, 2 failed, 0 skipped, 0 open")).toBeVisible()
    await expect(page.getByText("2 selected")).toHaveCount(0)

    await page.getByRole("button", { name: /^Failed\s*2$/ }).click()
    await page.getByRole("checkbox", { name: "Select all" }).click()
    await expect(page.getByText("2 selected")).toBeVisible()
    await page.getByRole("button", { name: /^All\s*3$/ }).click()
    await expect(page.getByText("2 selected")).toBeVisible()
    await page.getByRole("button", { name: /^Passed\s*1$/ }).click()
    await expect(page.getByText("2 selected")).toHaveCount(0)
  })

  test("AC-19: a completed milestone shows results read-only", async ({ page, baseURL }) => {
    const { url, milestone, cases } = await setup(page, baseURL!, [{ title: "Done" }])
    await api(page.request, baseURL!, `/api/cases/${cases[0].id}/results`, { status: "failed" })
    await api(page.request, baseURL!, `/api/milestones/${milestone.id}/complete`, {
      expected: { open: 0, failed: 1 },
    })
    await page.goto(url)
    await expect(page.getByRole("button", { name: 'Mark "Done" as passed' })).toHaveCount(0)
    await page.getByRole("button", { name: "Done", exact: true }).click()
    await expect(page.getByRole("textbox")).toHaveCount(0)
    await expect(page.getByRole("button", { name: /^History of/ })).toBeVisible()
  })
})
