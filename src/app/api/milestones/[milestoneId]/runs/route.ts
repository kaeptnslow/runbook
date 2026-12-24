import { getDb } from "@/lib/server/db"
import { json, notFound, parseMilestoneId } from "@/lib/server/api"
import { runsOfName } from "@/lib/server/runs-store"
import { MESSAGES } from "@/lib/server/store"

type Ctx = RouteContext<"/api/milestones/[milestoneId]/runs">

/** All runs of one name, newest first: the "History" of a row (PROJ-6 AC-10). */
export async function GET(request: Request, ctx: Ctx) {
  const id = parseMilestoneId((await ctx.params).milestoneId)
  if (id === null) return notFound(MESSAGES.milestoneNotFound)
  const db = getDb()
  if (!db.prepare("SELECT 1 FROM milestones WHERE id = ?").get(id)) {
    return notFound(MESSAGES.milestoneNotFound)
  }
  const name = new URL(request.url).searchParams.get("name")
  if (name === null || name.length > 1000) return json({ error: "Name the run." }, 400)
  return json({ runs: runsOfName(db, id, name) }, 200)
}
