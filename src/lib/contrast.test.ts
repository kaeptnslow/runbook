import { contrastRatio, hexToRgb } from "./contrast"

describe("contrast", () => {
  it("parses 3- and 6-digit hex", () => {
    expect(hexToRgb("#fff")).toEqual([255, 255, 255])
    expect(hexToRgb("#2B62C4")).toEqual([43, 98, 196])
    expect(() => hexToRgb("blue")).toThrow()
  })

  it("matches WCAG reference values", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5)
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2)
    expect(contrastRatio("#FFFFFF", "#FFFFFF")).toBe(1)
  })
})
