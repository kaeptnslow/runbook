/**
 * Rejects writes that a foreign web page sends from the operator's browser (AC-21).
 * Browsers always mark cross-site requests via Origin and Sec-Fetch-Site; clients without a
 * browser (later MCP) send neither and are allowed, as there is no login before PROJ-8.
 */

export type WriteRequestInfo = {
  method: string
  origin: string | null
  secFetchSite: string | null
  host: string | null
  forwardedHost: string | null
  contentType: string | null
}

export type WriteCheck = { ok: true } | { ok: false; status: 403 | 415; error: string }

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])
const FOREIGN = "Requests from other websites are not allowed."

export function checkWriteRequest(info: WriteRequestInfo): WriteCheck {
  if (SAFE_METHODS.has(info.method.toUpperCase())) return { ok: true }

  if (info.secFetchSite && !["same-origin", "none"].includes(info.secFetchSite.toLowerCase())) {
    return { ok: false, status: 403, error: FOREIGN }
  }

  if (info.origin !== null) {
    const ownHost = (info.forwardedHost ?? info.host ?? "").split(",")[0].trim().toLowerCase()
    let originHost: string | null = null
    try {
      originHost = new URL(info.origin).host.toLowerCase()
    } catch {
      originHost = null // "null" or garbage: an opaque, untrusted origin
    }
    if (!originHost || !ownHost || originHost !== ownHost) {
      return { ok: false, status: 403, error: FOREIGN }
    }
  }

  // Only JSON: plain HTML forms of other pages cannot send it without the browser asking first.
  const type = (info.contentType ?? "").split(";")[0].trim().toLowerCase()
  if (type !== "application/json") {
    return { ok: false, status: 415, error: "Send the request as JSON." }
  }
  return { ok: true }
}
