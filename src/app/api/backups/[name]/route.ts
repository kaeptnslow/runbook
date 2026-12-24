import { json, rejectForeignRead } from "@/lib/server/api"
import { previewRestore } from "@/lib/server/backups"
import { backupContext } from "@/lib/server/backup-runtime"

/** Overview before restoring: checks the whole file and counts both states (PROJ-7 AC-12, EC-1). */
export async function GET(request: Request, ctx: RouteContext<"/api/backups/[name]">) {
  const rejected = rejectForeignRead(request)
  if (rejected) return rejected
  const result = previewRestore(backupContext(), (await ctx.params).name)
  if (!result.ok) return json({ error: result.error }, result.status)
  return Response.json(result.value, {
    headers: { "Cache-Control": "no-store", "Cross-Origin-Resource-Policy": "same-origin" },
  })
}
