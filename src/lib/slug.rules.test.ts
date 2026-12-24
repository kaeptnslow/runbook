import { projectIdProblem, suggestProjectId } from "./slug.rules"

describe("suggestProjectId (AC-1, EC-7)", () => {
  it.each([
    ["Web Shop", "web-shop"],
    ["Prüfung", "pruefung"],
    ["Größe Ärger Öl", "groesse-aerger-oel"],
    ["???", ""],
    ["  --Café  Crème--  ", "cafe-creme"],
    ["v1.4 Beta", "v1-4-beta"],
  ])("%s → %s", (name, id) => {
    expect(suggestProjectId(name)).toBe(id)
  })

  it("cuts to 40 characters without a trailing hyphen", () => {
    const id = suggestProjectId("a".repeat(39) + " b c")
    expect(id.length).toBeLessThanOrEqual(40)
    expect(id.endsWith("-")).toBe(false)
    expect(projectIdProblem(id)).toBeNull()
  })
})

describe("projectIdProblem (AC-2)", () => {
  it.each(["ab", "web-shop", "a1-b2-c3", "x".repeat(40)])("accepts %s", (id) => {
    expect(projectIdProblem(id)).toBeNull()
  })
  it.each(["", "a", "x".repeat(41), "Web", "-ab", "ab-", "a--b", "a_b", "ä-b", "a b"])(
    "rejects %j",
    (id) => {
      expect(projectIdProblem(id)).toEqual(expect.any(String))
    },
  )
})
