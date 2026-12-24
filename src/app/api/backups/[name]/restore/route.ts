import { z } from "zod"
import { isConfirmed, MESSAGES } from "@/lib/backups.rules"
import { json, readBody } from "@/lib/server/api"
import { restore } from "@/lib/server/backups"
import { backupContext } from "@/lib/server/backup-runtime"

const confirmSchema = z.object({ confirm: z.string({ error: MESSAGES.confirm }).max(100) })

/** Restores the whole state after the typed confirmation (PROJ-7 AC-13 to AC-15). */
export async function POST(request: Request, ctx: RouteContext<"/api/backups/[name]/restore">) {
  const body = await readBody(request, confirmSchema)
  if (!body.ok) return body.response
  if (!isConfirmed(body.data.confirm)) return json({ error: MESSAGES.confirm }, 400)
  const result = await restore(backupContext(), (await ctx.params).name)
  if (!result.ok) return json({ error: result.error }, result.status)
  return json(result.value)
}
