import { z } from "zod"
import { getDb } from "@/lib/server/db"
import { notFound, parseMilestoneId, readBody, respond } from "@/lib/server/api"
import { RUN_MESSAGES, deleteRun } from "@/lib/server/runs-store"

type Ctx = RouteContext<"/api/runs/[runId]">

/** Deletes a run with all details after the question in the UI (PROJ-6 AC-15, AC-16). */
export async function DELETE(request: Request, ctx: Ctx) {
  const body = await readBody(request, z.object({}))
  if (!body.ok) return body.response
  const id = parseMilestoneId((await ctx.params).runId)
  if (id === null) return notFound(RUN_MESSAGES.runGone)
  return respond(deleteRun(getDb(), id))
}
