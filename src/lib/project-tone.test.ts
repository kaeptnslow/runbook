import { PROJECT_TONES, projectInitial, projectTone } from "./project-tone"

describe("project tile", () => {
  it("keeps the colour of an ID and uses every tone", () => {
    expect(projectTone("web-shop")).toBe(projectTone("web-shop"))
    const used = new Set(Array.from({ length: 40 }, (_, i) => projectTone(`project-${i}`)))
    expect(used).toEqual(new Set(PROJECT_TONES))
  })

  it("takes the first letter or digit of the name", () => {
    expect(projectInitial("web shop")).toBe("W")
    expect(projectInitial("„élan“")).toBe("É")
    expect(projectInitial("3D Viewer")).toBe("3")
    expect(projectInitial("ßeta")).toBe("ß")
    expect(projectInitial("–")).toBe("#")
  })
})
