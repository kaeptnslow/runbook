import { z } from "zod"
import { json, readBody } from "@/lib/server/api"
import { backUp } from "@/lib/server/backups"
import { backupContext } from "@/lib/server/backup-runtime"

/** "Back up now" (PROJ-7 AC-3). Answers when the backup is written and checked. */
export async function POST(request: Request) {
  const body = await readBody(request, z.object({}))
  if (!body.ok) return body.response
  const result = await backUp(backupContext(), "manual")
  if (!result.ok) return json({ error: result.error }, result.status)
  return json({ backup: result.value }, 201)
}
