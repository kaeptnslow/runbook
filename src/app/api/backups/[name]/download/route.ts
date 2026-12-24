import { createReadStream } from "node:fs"
import { Readable } from "node:stream"
import { json, rejectForeignRead } from "@/lib/server/api"
import { backupForDownload } from "@/lib/server/backups"
import { backupContext } from "@/lib/server/backup-runtime"

/** The backup file, byte for byte, as an attachment (PROJ-7 AC-10, AC-17). */
export async function GET(request: Request, ctx: RouteContext<"/api/backups/[name]/download">) {
  const rejected = rejectForeignRead(request)
  if (rejected) return rejected
  const file = backupForDownload(backupContext(), (await ctx.params).name)
  if (!file) return json({ error: "This backup does not exist or cannot be used." }, 404)
  const stream = Readable.toWeb(createReadStream(file.path)) as ReadableStream<Uint8Array>
  return new Response(stream, {
    headers: {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(file.size),
      "Content-Disposition": `attachment; filename="${file.name}"`,
      "Cache-Control": "no-store",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  })
}
