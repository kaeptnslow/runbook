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
  /** Extra host names from RUNBOOK_ALLOWED_HOSTS, e.g. an internal DNS name. */
  allowedHosts?: readonly string[]
  /**
   * Content types the endpoint accepts, JSON by default. Only types that browsers refuse to send
   * cross-site without asking first may be listed (PROJ-4: PNG, JPEG, WebP uploads).
   */
  acceptedTypes?: readonly string[]
}

export type WriteCheck = { ok: true } | { ok: false; status: 403 | 415; error: string }

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"])
const FOREIGN = "Requests from other websites are not allowed."
const UNSUPPORTED_TYPE = "Only PNG, JPEG and WebP images can be added."
const FORM_TYPES = ["application/x-www-form-urlencoded", "multipart/form-data", "text/plain"]

/** Types a foreign page could send without a preflight are never accepted (see acceptedTypes). */
export function safeAcceptedTypes(types: readonly string[]): string[] {
  return types.map((t) => t.toLowerCase()).filter((t) => !FORM_TYPES.includes(t))
}
const LOCAL_SUFFIXES = [".localhost", ".local", ".lan", ".home", ".internal", ".home.arpa"]

function hostnameOf(host: string): string {
  const value = host.trim().toLowerCase()
  if (value.startsWith("[")) return value.slice(0, value.indexOf("]") + 1) // IPv6 literal
  return value.replace(/:\d+$/, "").replace(/\.$/, "")
}

/**
 * DNS rebinding (AC-21): a foreign page whose public domain suddenly points to Runbook looks
 * "same-origin" to the browser, but still carries its own domain in the Host header. Runbook runs in
 * the local network, so only local names count as its own: localhost, IP addresses, names without a
 * dot, local suffixes such as ".lan", plus names configured in RUNBOOK_ALLOWED_HOSTS.
 */
export function isLocalHost(host: string, allowedHosts: readonly string[] = []): boolean {
  const name = hostnameOf(host)
  if (!name) return false
  if (allowedHosts.some((allowed) => hostnameOf(allowed) === name)) return true
  if (name === "localhost" || LOCAL_SUFFIXES.some((suffix) => name.endsWith(suffix))) return true
  if (name.startsWith("[") && name.endsWith("]")) return true
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(name)) return true
  return !name.includes(".")
}

/** "a.example, b.example:3000" → ["a.example", "b.example:3000"] */
export function parseAllowedHosts(value: string | undefined): string[] {
  return (value ?? "")
    .split(",")
    .map((entry) => entry.trim())
    .filter(Boolean)
}

/**
 * Every host name the request names must be local. A rebound page can add its own
 * X-Forwarded-Host, so that header alone never vouches for the request (PROJ-7 AC-17).
 */
function hostsAreLocal(info: {
  host: string | null
  forwardedHost: string | null
  allowedHosts?: readonly string[]
}): boolean {
  const names = [info.host, ...(info.forwardedHost ?? "").split(",")]
    .map((value) => (value ?? "").trim())
    .filter(Boolean)
  return names.length > 0 && names.every((name) => isLocalHost(name, info.allowedHosts))
}

export function checkWriteRequest(info: WriteRequestInfo): WriteCheck {
  if (SAFE_METHODS.has(info.method.toUpperCase())) return { ok: true }

  if (info.secFetchSite && !["same-origin", "none"].includes(info.secFetchSite.toLowerCase())) {
    return { ok: false, status: 403, error: FOREIGN }
  }

  const ownHost = (info.forwardedHost ?? info.host ?? "").split(",")[0].trim().toLowerCase()
  if (!hostsAreLocal(info)) {
    return { ok: false, status: 403, error: FOREIGN }
  }

  if (info.origin !== null) {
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

  // Only JSON (or the listed image types): plain HTML forms of other pages cannot send them
  // without the browser asking first.
  const type = (info.contentType ?? "").split(";")[0].trim().toLowerCase()
  const accepted = info.acceptedTypes ? safeAcceptedTypes(info.acceptedTypes) : ["application/json"]
  if (!accepted.includes(type)) {
    return {
      ok: false,
      status: 415,
      error: info.acceptedTypes ? UNSUPPORTED_TYPE : "Send the request as JSON.",
    }
  }
  return { ok: true }
}

/**
 * PROJ-7 AC-17: reading a backup (download, overview before restore) is refused when the browser
 * marks the request as coming from another site, or when the host name is not a local one (DNS
 * rebinding). Typing the address or following a link within Runbook still works.
 */
export function checkSensitiveRead(info: {
  secFetchSite: string | null
  host: string | null
  forwardedHost: string | null
  allowedHosts?: readonly string[]
}): WriteCheck {
  if (info.secFetchSite && !["same-origin", "none"].includes(info.secFetchSite.toLowerCase())) {
    return { ok: false, status: 403, error: FOREIGN }
  }
  if (!hostsAreLocal(info)) return { ok: false, status: 403, error: FOREIGN }
  return { ok: true }
}
