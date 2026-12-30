import { expect, test } from "@playwright/test"

// Since PROJ-2 the theme switch and the "Design System" link live in the navigation,
// which phones open with the menu button.
async function openNavigation(page: import("@playwright/test").Page) {
  const menu = page.getByRole("button", { name: "Open navigation" })
  if (await menu.isVisible()) await menu.click()
}

// PROJ-1 Design System — critical browser journeys. Run with `npm run test:e2e`.

test.describe("PROJ-1 design system", () => {
  test("AC-5: fonts come from Runbook itself, no request leaves the app", async ({ page, baseURL }) => {
    const hosts = new Set<string>()
    page.on("request", (request) => hosts.add(new URL(request.url()).host))
    await page.goto("/design-system")
    await page.evaluate(() => document.fonts.ready)
    const families = await page.evaluate(() =>
      [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family),
    )
    expect(families.join(" ")).toMatch(/inter/i)
    expect(families.join(" ")).toMatch(/jetbrains/i)
    expect([...hosts]).toEqual([new URL(baseURL!).host])
  })

  test("AC-6: System is preselected and follows the device live", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto("/")
    await openNavigation(page)
    await expect(page.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true")
    await expect(page.locator("html")).not.toHaveClass(/dark/)
    await page.emulateMedia({ colorScheme: "dark" })
    await expect(page.locator("html")).toHaveClass(/dark/)
  })

  test("AC-7: Dark survives a reload and is set before the first paint", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto("/")
    await openNavigation(page)
    await page.getByRole("button", { name: "Dark" }).click()
    await page.addInitScript(() => {
      document.addEventListener("DOMContentLoaded", () => {
        ;(window as unknown as { firstDark: boolean }).firstDark =
          document.documentElement.classList.contains("dark")
      })
    })
    await page.reload()
    expect(await page.evaluate(() => (window as unknown as { firstDark: boolean }).firstDark)).toBe(true)
    await openNavigation(page)
    await expect(page.getByRole("button", { name: "Dark" })).toHaveAttribute("aria-pressed", "true")
  })

  test("EC-2: an invalid stored choice means System", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto("/")
    await page.evaluate(() => localStorage.setItem("runbook-theme", "purple"))
    await page.reload()
    await openNavigation(page)
    await expect(page.getByRole("button", { name: "System" })).toHaveAttribute("aria-pressed", "true")
    await expect(page.locator("html")).not.toHaveClass(/dark|purple/)
  })

  test("AC-8/AC-9: link opens the overview with light and dark side by side", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 })
    await page.goto("/")
    await page.getByRole("link", { name: "Design System" }).click()
    await expect(page).toHaveURL(/\/design-system$/)
    const light = await page.getByRole("region", { name: "Light" }).boundingBox()
    const dark = await page.getByRole("region", { name: "Dark" }).boundingBox()
    expect(Math.abs(light!.y - dark!.y)).toBeLessThan(2)
    expect(dark!.x).toBeGreaterThan(light!.x)
    await page.setViewportSize({ width: 800, height: 900 })
    const lightNarrow = await page.getByRole("region", { name: "Light" }).boundingBox()
    const darkBelow = await page.getByRole("region", { name: "Dark" }).boundingBox()
    expect(darkBelow!.y).toBeGreaterThan(lightNarrow!.y + lightNarrow!.height - 1)
  })

  test("AC-13: the case title toggles its details", async ({ page }) => {
    await page.goto("/design-system")
    const light = page.getByRole("region", { name: "Light" })
    const title = light.getByRole("button", { name: "Create a project and copy its ID", exact: true })
    await title.click()
    await expect(light.getByText("The ID is in the clipboard")).toBeVisible()
    await title.click()
    await expect(light.getByText("The ID is in the clipboard")).toBeHidden()
  })

  test("AC-15: every tab stop shows the blue focus ring", async ({ page }) => {
    await page.emulateMedia({ colorScheme: "light" })
    await page.goto("/design-system")
    const missing: string[] = []
    let stops = 0
    for (let i = 0; i < 200; i++) {
      await page.keyboard.press("Tab")
      const read = () => page.evaluate(() => {
        const el = document.activeElement as HTMLElement
        const scope = el.closest("[data-theme-scope]") ?? document.documentElement
        // The dark navigation has its own ring colour (docs/design-system.md, `sidebar-ring`).
        const token = el.closest(".bg-sidebar") ? "--sidebar-ring" : "--ring"
        const ring = getComputedStyle(scope).getPropertyValue(token).trim().toLowerCase()
        const hex = (rgb: string) =>
          "#" + (rgb.match(/\d+/g) ?? []).slice(0, 3).map((n) => Number(n).toString(16).padStart(2, "0")).join("")
        const style = getComputedStyle(el)
        const shadowColors = [...style.boxShadow.matchAll(/rgb\([^)]+\)/g)].map((m) => hex(m[0]))
        const outline = style.outlineStyle !== "none" && style.outlineWidth !== "0px" ? hex(style.outlineColor) : ""
        return {
          tag: el.tagName,
          name: (el.getAttribute("aria-label") ?? el.textContent ?? "").slice(0, 40),
          ok: shadowColors.includes(ring) || outline === ring,
        }
      })
      let info = await read()
      // Let focus transitions finish; a stop without the ring still fails.
      for (let wait = 0; wait < 10 && !info.ok && info.tag !== "BODY"; wait++) {
        await page.waitForTimeout(100)
        info = await read()
      }
      if (info.tag === "BODY") break
      if (info.tag === "NEXTJS-PORTAL") continue
      stops++
      if (!info.ok) missing.push(`${info.tag} ${info.name}`)
    }
    expect(stops).toBeGreaterThan(30)
    expect(missing).toEqual([])
  })

  test("AC-16: no horizontal scrolling at 375 px and 44 px controls", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 800 })
    for (const path of ["/", "/design-system"]) {
      await page.goto(path)
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      )
      expect(overflow, path).toBeLessThanOrEqual(0)
      const small = await page.evaluate(() =>
        [...document.querySelectorAll("button, input, [role=combobox], [role=tab]")]
          .filter((el) => !el.closest("nextjs-portal"))
          .map((el) => el.getBoundingClientRect())
          .filter((r) => r.width > 0 && r.height < 44).length,
      )
      expect(small, path).toBe(0)
    }
  })
})
