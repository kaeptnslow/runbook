import { checkWriteRequest, isLocalHost, parseAllowedHosts, type WriteRequestInfo } from "./same-origin.rules"

const base: WriteRequestInfo = {
  method: "POST",
  origin: "http://runbook.lan:3000",
  secFetchSite: "same-origin",
  host: "runbook.lan:3000",
  forwardedHost: null,
  contentType: "application/json",
}

describe("checkWriteRequest (AC-21)", () => {
  it("allows same-origin JSON writes", () => {
    expect(checkWriteRequest(base)).toEqual({ ok: true })
  })
  it("allows reads from anywhere", () => {
    expect(checkWriteRequest({ ...base, method: "GET", origin: "http://evil.test" }).ok).toBe(true)
  })
  it("allows clients without a browser (no Origin, no Sec-Fetch-Site)", () => {
    expect(checkWriteRequest({ ...base, origin: null, secFetchSite: null }).ok).toBe(true)
  })
  it.each([
    ["foreign origin", { origin: "http://evil.test" }],
    ["same host, other port", { origin: "http://runbook.lan:4000" }],
    ["DNS rebinding", { host: "evil.example:3000", origin: "http://evil.example:3000" }],
    ["DNS rebinding without Origin", { host: "evil.example", origin: null, secFetchSite: null }],
    ["opaque origin", { origin: "null" }],
    ["cross-site marker", { secFetchSite: "cross-site" }],
    ["same-site marker", { secFetchSite: "same-site", origin: null }],
  ])("rejects %s with 403", (_label, change) => {
    expect(checkWriteRequest({ ...base, ...change })).toMatchObject({ ok: false, status: 403 })
  })
  it("rejects form posts (no JSON) with 415", () => {
    for (const contentType of ["application/x-www-form-urlencoded", "text/plain", null]) {
      expect(checkWriteRequest({ ...base, contentType })).toMatchObject({ ok: false, status: 415 })
    }
  })
  it("uses the forwarded host behind a reverse proxy", () => {
    expect(
      checkWriteRequest({ ...base, host: "app:3000", forwardedHost: "runbook.lan:3000" }).ok,
    ).toBe(true)
  })
})

describe("isLocalHost (AC-21, DNS rebinding)", () => {
  it.each(["localhost:3000", "127.0.0.1", "192.168.1.20:3000", "[::1]:3000", "runbook", "runbook.lan", "box.local", "app.home.arpa"])(
    "treats %s as local",
    (host) => expect(isLocalHost(host)).toBe(true),
  )
  it.each(["evil.example", "runbook.example.com:3000", "1.2.3.4.evil.com", ""])("rejects %j", (host) => {
    expect(isLocalHost(host)).toBe(false)
  })
  it("accepts names configured by the operator", () => {
    const allowed = parseAllowedHosts(" runbook.example.com , other.example:8080 ")
    expect(isLocalHost("runbook.example.com:3000", allowed)).toBe(true)
    expect(isLocalHost("other.example", allowed)).toBe(true)
  })
})

describe("checkWriteRequest with image uploads (PROJ-4)", () => {
  const images = ["image/png", "image/jpeg", "image/webp"]
  it("accepts the listed image types and still refuses JSON-less form types", () => {
    expect(checkWriteRequest({ ...base, contentType: "image/png", acceptedTypes: images })).toEqual({ ok: true })
    expect(checkWriteRequest({ ...base, contentType: "application/json", acceptedTypes: images })).toMatchObject({ ok: false, status: 415 })
    const form = checkWriteRequest({ ...base, contentType: "text/plain", acceptedTypes: [...images, "text/plain"] })
    expect(form).toMatchObject({ ok: false, status: 415 })
  })
  it("keeps the origin check for uploads", () => {
    const foreign = checkWriteRequest({ ...base, contentType: "image/png", acceptedTypes: images, origin: "https://evil.example", secFetchSite: "cross-site" })
    expect(foreign).toMatchObject({ ok: false, status: 403 })
  })
})

describe("PROJ-7 AC-17: host names", () => {
  it("does not trust a local X-Forwarded-Host next to a foreign Host (DNS rebinding)", async () => {
    const { checkSensitiveRead } = await import("./same-origin.rules")
    expect(checkSensitiveRead({ secFetchSite: "same-origin", host: "evil.example:3000", forwardedHost: "localhost:3000" }).ok).toBe(false)
    expect(checkSensitiveRead({ secFetchSite: "same-origin", host: "localhost:3000", forwardedHost: "evil.example" }).ok).toBe(false)
    expect(checkSensitiveRead({ secFetchSite: "same-origin", host: "localhost:3000", forwardedHost: null }).ok).toBe(true)
    expect(checkSensitiveRead({ secFetchSite: "none", host: "runbook.lan", forwardedHost: "runbook.lan" }).ok).toBe(true)
    expect(checkSensitiveRead({ secFetchSite: "cross-site", host: "localhost", forwardedHost: null }).ok).toBe(false)
  })
})
