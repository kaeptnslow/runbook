import { getDb } from "@/lib/server/db"
import { readBody, respond } from "@/lib/server/api"
import { createMilestone } from "@/lib/server/store"
import { renameSchema } from "@/lib/projects.schema"

export async function POST(
  request: Request,
  ctx: RouteContext<"/api/projects/[projectId]/milestones">,
) {
  const body = await readBody(request, renameSchema)
  if (!body.ok) return body.response
  const { projectId } = await ctx.params
  return respond(createMilestone(getDb(), projectId, body.data.name), 201)
}
