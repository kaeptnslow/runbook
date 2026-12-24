import { json, rejectForeignOrigin } from "@/lib/server/api"
import { getDb, getScreenshotFiles, removeOrphanScreenshots } from "@/lib/server/db"
import { handleMessage, RPC } from "@/lib/server/mcp-server"

/**
 * MCP access (PROJ-5): JSON-RPC over HTTP POST, answered directly as JSON, without sessions.
 * Every request, also a reading one, passes the check against foreign web pages first (AC-21).
 */

/** 100 cases at the PROJ-3 maximum (about 21 MB as JSON) fit (AC-7). */
const MAX_BODY_BYTES = 32 * 1024 * 1024
const TOO_LARGE = "The request is larger than 32 MB. Nothing was saved. Send fewer cases per call."

const rpcError = (code: number, message: string, status = 200) =>
  Response.json({ jsonrpc: "2.0", id: null, error: { code, message } }, { status })

export async function POST(request: Request) {
  // Reading commands keep working during a restore; changing ones are refused there (PROJ-7 EC-3).
  const rejected = rejectForeignOrigin(request)
  if (rejected) return rejected
  const declared = Number(request.headers.get("content-length") ?? 0)
  if (declared > MAX_BODY_BYTES) return rpcError(RPC.invalidRequest, TOO_LARGE, 413)
  let text: string
  try {
    text = await request.text()
  } catch {
    return rpcError(RPC.parseError, "The request body could not be read.", 400)
  }
  if (Buffer.byteLength(text) > MAX_BODY_BYTES) {
    return rpcError(RPC.invalidRequest, TOO_LARGE, 413)
  }
  let message: unknown
  try {
    message = JSON.parse(text)
  } catch {
    return rpcError(RPC.parseError, "The request body is not valid JSON.", 400)
  }
  const response = handleMessage(message, {
    db: getDb(),
    files: getScreenshotFiles(),
    afterDelete: removeOrphanScreenshots,
  })
  if (response === null) return new Response(null, { status: 202 })
  return Response.json(response, { headers: { "Cache-Control": "no-store" } })
}

/** No server-to-client stream and no sessions: only POST is offered. */
function notAllowed() {
  return json({ error: "Use POST with a JSON-RPC message." }, 405)
}

export async function GET() {
  const response = notAllowed()
  response.headers.set("Allow", "POST")
  return response
}

export async function DELETE() {
  const response = notAllowed()
  response.headers.set("Allow", "POST")
  return response
}
