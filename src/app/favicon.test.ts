// @vitest-environment node
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { inflateSync } from "node:zlib"

/**
 * Issue #18: the browser tab shows an own icon. Next serves `src/app/favicon.ico` as
 * `/favicon.ico` (the production test checks the 200); here: a valid icon in the primary colour.
 */
const PRIMARY = [0x2b, 0x62, 0xc4]
const SPINE = [0x6d, 0x45, 0xc2]
const file = readFileSync(join(import.meta.dirname, "favicon.ico"))

type Entry = { size: number; png: Buffer }

function entries(ico: Buffer): Entry[] {
  expect(ico.readUInt16LE(0)).toBe(0)
  expect(ico.readUInt16LE(2)).toBe(1)
  const count = ico.readUInt16LE(4)
  return Array.from({ length: count }, (_, i) => {
    const at = 6 + i * 16
    const size = ico[at] || 256
    const length = ico.readUInt32LE(at + 8)
    const offset = ico.readUInt32LE(at + 12)
    return { size, png: ico.subarray(offset, offset + length) }
  })
}

/** RGBA pixels of an 8-bit RGBA PNG without interlacing (filters 0–4). */
function pixels(png: Buffer) {
  expect(png.subarray(1, 4).toString("ascii")).toBe("PNG")
  let at = 8
  let width = 0
  let height = 0
  const data: Buffer[] = []
  while (at < png.length) {
    const length = png.readUInt32BE(at)
    const type = png.subarray(at + 4, at + 8).toString("ascii")
    const body = png.subarray(at + 8, at + 8 + length)
    if (type === "IHDR") {
      width = body.readUInt32BE(0)
      height = body.readUInt32BE(4)
      expect([body[8], body[9], body[12]]).toEqual([8, 6, 0])
    }
    if (type === "IDAT") data.push(body)
    at += 12 + length
  }
  const raw = inflateSync(Buffer.concat(data))
  const stride = width * 4
  const out = Buffer.alloc(stride * height)
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)]
    for (let x = 0; x < stride; x++) {
      const v = raw[y * (stride + 1) + 1 + x]
      const a = x >= 4 ? out[y * stride + x - 4] : 0
      const b = y > 0 ? out[(y - 1) * stride + x] : 0
      const c = x >= 4 && y > 0 ? out[(y - 1) * stride + x - 4] : 0
      const p = a + b - c
      const paeth = Math.abs(p - a) <= Math.abs(p - b) && Math.abs(p - a) <= Math.abs(p - c) ? a : Math.abs(p - b) <= Math.abs(p - c) ? b : c
      const add = [0, a, b, (a + b) >> 1, paeth][filter]
      out[y * stride + x] = (v + add) & 0xff
    }
  }
  return { width, height, at: (x: number, y: number) => [...out.subarray((y * width + x) * 4, (y * width + x) * 4 + 4)] }
}

describe("favicon (Issue #18, PROJ-1 AC-20)", () => {
  it("shows the violet spine left and the primary colour right, also in the 180 pixel icon", () => {
    const apple = pixels(readFileSync(join(import.meta.dirname, "apple-icon.png")))
    expect([apple.width, apple.height]).toEqual([180, 180])
    // Opaque up to the corner: the device rounds the corners itself.
    expect(apple.at(0, 0)).toEqual([...SPINE, 255])
    for (const img of [apple, ...entries(file).map((e) => pixels(e.png))]) {
      const middle = img.height / 2
      expect(img.at(1, middle)).toEqual([...SPINE, 255])
      expect(img.at(img.width - 2, middle)).toEqual([...PRIMARY, 255])
    }
  })

  it("is an icon file with 16 and 32 pixel sizes", () => {
    const sizes = entries(file).map((e) => e.size)
    expect(sizes).toEqual(expect.arrayContaining([16, 32]))
  })

  it("is filled with the primary colour and carries a light mark, opaque in the middle", () => {
    for (const entry of entries(file)) {
      const img = pixels(entry.png)
      expect([img.width, img.height]).toEqual([entry.size, entry.size])
      const colours = new Set<string>()
      for (let y = 0; y < img.height; y++) for (let x = 0; x < img.width; x++) colours.add(img.at(x, y).join(","))
      expect(colours.has([...PRIMARY, 255].join(","))).toBe(true)
      // A light mark on the blue square keeps the icon readable in light and dark tabs.
      expect([...colours].some((c) => c.split(",").map(Number).slice(0, 3).every((v) => v > 0xe0))).toBe(true)
    }
  })
})
