import { getDb } from "@/lib/server/db"
import { readBody, respond } from "@/lib/server/api"
import { createProject } from "@/lib/server/store"
import { createProjectSchema } from "@/lib/projects.schema"

export async function POST(request: Request) {
  const body = await readBody(request, createProjectSchema)
  if (!body.ok) return body.response
  return respond(createProject(getDb(), body.data), 201)
}
