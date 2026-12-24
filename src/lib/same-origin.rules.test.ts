import { checkWriteRequest, type WriteRequestInfo } from "./same-origin.rules"

const base: WriteRequestInfo = {
  method: "POST",
  origin: "http://runbook.test:3000",
  secFetchSite: "same-origin",
  host: "runbook.test:3000",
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
    ["same host, other port", { origin: "http://runbook.test:4000" }],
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
      checkWriteRequest({ ...base, host: "app:3000", forwardedHost: "runbook.test:3000" }).ok,
    ).toBe(true)
  })
})
