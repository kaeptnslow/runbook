import { z } from "zod"
import {
  confirmMilestoneSchema,
  createMilestoneSchema,
  deleteCasesSchema,
  deleteProjectSchema,
  describeZodError,
  getCaseSchema,
  listCasesSchema,
  milestoneSchema,
  projectOnlySchema,
  renameMilestoneSchema,
  setCaseStatusSchema,
  upsertCasesSchema,
} from "../mcp.schema"
import { inspectImage } from "../results.rules"
import type { Database } from "./database"
import { isRestoring, RESTORE_IN_PROGRESS, RestoreInProgressError } from "./maintenance"
import * as mcp from "./mcp-store"
import * as runs from "./mcp-runs"
import { deleteRunSchema, getRunSchema, listRunsSchema, recordRunSchema } from "../runs.schema"
import type { ScreenshotFiles } from "./screenshot-files"

/**
 * The MCP protocol over HTTP without sessions (PROJ-5): JSON-RPC 2.0 messages are answered
 * directly as JSON. Implemented: initialize, ping, tools/list, tools/call; notifications are
 * accepted and ignored.
 */

export const SUPPORTED_PROTOCOL_VERSIONS = ["2025-06-18", "2025-03-26", "2024-11-05"] as const
export const SERVER_INFO = { name: "runbook", title: "Runbook", version: "0.1.0" } as const

const INSTRUCTIONS = `Runbook stores the manual test cases and tasks of software projects per milestone. Every tool needs the project's ID (projectId), shown under “Connect” on the project page in Runbook. Milestones are named, e.g. “v1.4”. Cases are identified by their key, unique within a milestone. Typical flow: list_milestones → upsert_cases → later list_cases with status “failed” → get_case for instructions, comment and images → fix → set_case_status “open” with a note what to retest (send the version you read). Automated test runs: record_run after each run (name, key, numbers, one failure entry with message per failed test); list_runs and get_run to read them. Deleting and completing with open or failed cases or failed automated runs work in two steps: the first call only returns a preview and a confirmation value.`

type ToolContext = { db: Database; files: ScreenshotFiles; afterDelete: () => void }

type Tool = {
  name: string
  title: string
  description: string
  schema: z.ZodType
  readOnly: boolean
  destructive?: boolean
  idempotent?: boolean
  run: (input: never, ctx: ToolContext) => mcp.McpOutcome
}

function tool<S extends z.ZodType>(
  definition: Omit<Tool, "schema" | "run"> & {
    schema: S
    run: (input: z.output<S>, ctx: ToolContext) => mcp.McpOutcome
  },
): Tool {
  return definition as unknown as Tool
}

export const TOOLS: readonly Tool[] = [
  tool({
    name: "list_milestones",
    title: "List milestones",
    description:
      "Lists the milestones of the project with name, state (open/completed) and the number of cases per status.",
    schema: projectOnlySchema,
    readOnly: true,
    run: (input, { db }) => mcp.listMilestones(db, input.projectId),
  }),
  tool({
    name: "create_milestone",
    title: "Create milestone",
    description:
      "Creates an open milestone. Names are unique per project regardless of upper/lower case, at most 80 characters. If an open milestone with exactly this name already exists, the call succeeds and changes nothing.",
    schema: createMilestoneSchema,
    readOnly: false,
    run: (input, { db }) => mcp.createMilestone(db, input.projectId, input.name),
  }),
  tool({
    name: "rename_milestone",
    title: "Rename milestone",
    description: "Renames an open milestone. The same name rules apply as when creating.",
    schema: renameMilestoneSchema,
    readOnly: false,
    idempotent: true,
    run: (input, { db }) => mcp.renameMilestone(db, input.projectId, input.milestone, input.newName),
  }),
  tool({
    name: "complete_milestone",
    title: "Complete milestone",
    description:
      "Completes a milestone; it becomes read-only. Without open or failed cases and without failed automated runs it is completed directly. Otherwise the first call names the numbers and the failed runs and returns a confirmation value; call again with confirm to complete.",
    schema: confirmMilestoneSchema,
    readOnly: false,
    idempotent: true,
    run: (input, { db }) =>
      mcp.completeMilestone(db, input.projectId, input.milestone, input.confirm),
  }),
  tool({
    name: "reopen_milestone",
    title: "Reopen milestone",
    description: "Opens a completed milestone again so its cases can be changed. Content stays as it is.",
    schema: milestoneSchema,
    readOnly: false,
    idempotent: true,
    run: (input, { db }) => mcp.reopenMilestone(db, input.projectId, input.milestone),
  }),
  tool({
    name: "delete_milestone",
    title: "Delete milestone",
    description:
      "Permanently deletes an open milestone with its cases, results and images. The first call only returns the numbers and a confirmation value; call again with confirm to delete.",
    schema: confirmMilestoneSchema,
    readOnly: false,
    destructive: true,
    run: (input, ctx) => mcp.deleteMilestone(ctx.db, input, ctx.afterDelete),
  }),
  tool({
    name: "delete_project",
    title: "Delete project",
    description:
      "Permanently deletes the whole project, including completed milestones. The first call only returns the numbers and a confirmation value; call again with confirm and confirmProjectId (the project ID typed exactly) to delete.",
    schema: deleteProjectSchema,
    readOnly: false,
    destructive: true,
    run: (input, ctx) => mcp.deleteProject(ctx.db, input, ctx.afterDelete),
  }),
  tool({
    name: "upsert_cases",
    title: "Add or update cases",
    description:
      "Adds or updates up to 100 cases of an open milestone in one call, all or none. The key is required; an existing key updates that case and omitted fields stay unchanged. Cases not in the call stay unchanged. Changing preparation or steps of a rated case sets it back to Open. Returns created, updated and unchanged keys.",
    schema: upsertCasesSchema,
    readOnly: false,
    idempotent: true,
    run: (input, { db }) => mcp.upsertCases(db, input.projectId, input.milestone, input.cases),
  }),
  tool({
    name: "list_cases",
    title: "List cases",
    description:
      "Lists the cases of a milestone, optionally by status, with key, title, instructions, status, comment, time, origin, number of images and version. Long lists come in pages: use nextOffset while hasMore is true. Images come with get_case.",
    schema: listCasesSchema,
    readOnly: true,
    run: (input, { db }) => mcp.listCasesOf(db, input),
  }),
  tool({
    name: "get_case",
    title: "Get case",
    description:
      "Returns one case with instructions, status, comment and the images of the current result as viewable images. With includeHistory, also all earlier results with their images.",
    schema: getCaseSchema,
    readOnly: true,
    run: (input, { db }) => mcp.getCaseDetail(db, input),
  }),
  tool({
    name: "set_case_status",
    title: "Set case status",
    description:
      "Sets the status of a case. “open” with a note marks it as ready for retest; passed, failed or skipped need a reason. The note is required (at most 5,000 characters) and version must be the one you read; if the case changed since, nothing happens and the current state is returned.",
    schema: setCaseStatusSchema,
    readOnly: false,
    idempotent: true,
    run: (input, { db }) => mcp.setCaseStatus(db, input),
  }),
  tool({
    name: "delete_cases",
    title: "Delete cases",
    description:
      "Permanently deletes cases of an open milestone by key, with their results and images. The first call only returns the numbers and a confirmation value; call again with confirm to delete.",
    schema: deleteCasesSchema,
    readOnly: false,
    destructive: true,
    run: (input, ctx) => mcp.deleteCases(ctx.db, input, ctx.afterDelete),
  }),
  tool({
    name: "record_run",
    title: "Record automated run",
    description:
      "Records the result of an automated test run in an open milestone. Needs name, key and the numbers passed, failed and skipped; each failed test needs one entry in failures with name and message (with more than 100 failures, 100 are enough). An aborted run (aborted: true) needs abortMessage. The same key with the same name replaces that run completely; with another name it is refused. Manual cases are never changed.",
    schema: recordRunSchema,
    readOnly: false,
    idempotent: true,
    run: (input, { db }) => runs.recordRunOf(db, input),
  }),
  tool({
    name: "list_runs",
    title: "List automated runs",
    description:
      "Lists the newest automated run per name of a milestone (failed first, then alphabetical) with result, numbers, time, duration and version. Optionally only one name, with older runs (includeHistory) and single tests with messages (includeDetails). Long lists come in pages: use nextOffset while hasMore is true.",
    schema: listRunsSchema,
    readOnly: true,
    run: (input, { db }) => runs.listRunsOf(db, input),
  }),
  tool({
    name: "get_run",
    title: "Get automated run",
    description: "Returns one automated run by key with all failures and their messages and the listed passed and skipped tests.",
    schema: getRunSchema,
    readOnly: true,
    run: (input, { db }) => runs.getRunOf(db, input),
  }),
  tool({
    name: "delete_run",
    title: "Delete automated run",
    description:
      "Permanently deletes an automated run by key, with all its details, in an open milestone. The first call only returns a preview and a confirmation value; call again with confirm to delete.",
    schema: deleteRunSchema,
    readOnly: false,
    destructive: true,
    run: (input, { db }) => runs.deleteRunOf(db, input),
  }),
]

function inputSchemaOf(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, { io: "input", unrepresentable: "any" }) as Record<
    string,
    unknown
  >
  delete json.$schema
  return json
}

export function toolList() {
  return TOOLS.map((t) => ({
    name: t.name,
    title: t.title,
    description: t.description,
    inputSchema: inputSchemaOf(t.schema),
    annotations: {
      title: t.title,
      readOnlyHint: t.readOnly,
      destructiveHint: t.destructive ?? false,
      idempotentHint: t.idempotent ?? t.readOnly,
      openWorldHint: false,
    },
  }))
}

// ---------- JSON-RPC ----------

type JsonRpcId = string | number | null
type Message = { jsonrpc: "2.0"; id?: JsonRpcId; method: string; params?: unknown }

export const RPC = {
  parseError: -32700,
  invalidRequest: -32600,
  methodNotFound: -32601,
  invalidParams: -32602,
  internalError: -32603,
} as const

const rpcError = (id: JsonRpcId, code: number, message: string) => ({
  jsonrpc: "2.0" as const,
  id,
  error: { code, message },
})

const rpcResult = (id: JsonRpcId, result: unknown) => ({ jsonrpc: "2.0" as const, id, result })

type Content =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mimeType: string }

/** Turns a command outcome into an MCP tool result; images go as image content (AC-13, EC-5). */
function toolResult(outcome: mcp.McpOutcome, files: ScreenshotFiles, db: Database) {
  if (!outcome.ok) {
    const body = { error: outcome.error, ...outcome.details }
    return {
      content: [{ type: "text", text: JSON.stringify(body, null, 2) }],
      structuredContent: body,
      isError: true,
    }
  }
  const content: Content[] = []
  const unreadable: string[] = []
  for (const image of outcome.images ?? []) {
    const row = db.prepare("SELECT mime FROM screenshots WHERE token = ?").get(image.token) as
      | { mime: string }
      | undefined
    const bytes = row ? files.read(image.token) : null
    // A damaged file is reported like a missing one instead of being sent as an image (EC-5).
    if (!row || !bytes || !inspectImage(bytes).ok) {
      unreadable.push(image.label)
      continue
    }
    content.push({ type: "text", text: image.label })
    content.push({ type: "image", data: bytes.toString("base64"), mimeType: row.mime })
  }
  const value =
    unreadable.length > 0
      ? {
          ...outcome.value,
          imageWarnings: unreadable.map(
            (label) => `${label} is missing or could not be read. The rest of the case is complete.`,
          ),
        }
      : outcome.value
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value, null, 2) }, ...content],
    structuredContent: value,
  }
}

const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/

/** Invalid Unicode would silently become "�" in the database, so two keys could collide. */
function hasLoneSurrogate(value: unknown): boolean {
  if (typeof value === "string") return LONE_SURROGATE.test(value)
  if (Array.isArray(value)) return value.some(hasLoneSurrogate)
  if (value && typeof value === "object") {
    return Object.entries(value).some(([k, v]) => LONE_SURROGATE.test(k) || hasLoneSurrogate(v))
  }
  return false
}

function callTool(params: unknown, ctx: ToolContext) {
  const { name, arguments: args } = (params ?? {}) as { name?: unknown; arguments?: unknown }
  const found = TOOLS.find((t) => t.name === name)
  if (!found) return { error: `Unknown tool “${String(name)}”.` }
  const input = args ?? {}
  if (hasLoneSurrogate(input)) {
    const body = { error: "The input contains invalid Unicode text (a lone surrogate). Nothing was read or changed." }
    return {
      result: {
        content: [{ type: "text", text: JSON.stringify(body, null, 2) }],
        structuredContent: body,
        isError: true,
      },
    }
  }
  const parsed = found.schema.safeParse(input)
  if (!parsed.success) {
    const reason = describeZodError(parsed.error, input).replace(/[.\s]*$/, ".")
    // Some limits already say "Nothing was saved." (AC-7); the hint appears once.
    const said = /Nothing was (saved|changed)/.test(reason)
    const message = `${reason}${found.readOnly || said ? "" : " Nothing was changed."}`
    const body = { error: message }
    return {
      result: {
        content: [{ type: "text", text: JSON.stringify(body, null, 2) }],
        structuredContent: body,
        isError: true,
      },
    }
  }
  const restoring = () => {
    const body = { error: RESTORE_IN_PROGRESS }
    return {
      result: { content: [{ type: "text", text: JSON.stringify(body, null, 2) }], structuredContent: body, isError: true },
    }
  }
  // PROJ-7 EC-3: changes wait until a restore has finished.
  if (!found.readOnly && isRestoring()) return restoring()
  try {
    const outcome = found.run(parsed.data as never, ctx)
    return { result: toolResult(outcome, ctx.files, ctx.db) }
  } catch (error) {
    if (error instanceof RestoreInProgressError) return restoring()
    throw error
  }
}

function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false
  const m = value as Record<string, unknown>
  const idOk = !("id" in m) || ["string", "number"].includes(typeof m.id) || m.id === null
  return m.jsonrpc === "2.0" && typeof m.method === "string" && idOk
}

/**
 * Handles one parsed JSON-RPC message. Returns the response body, or null for a notification
 * (answered with 202 and no body).
 */
export function handleMessage(raw: unknown, ctx: ToolContext): unknown {
  if (Array.isArray(raw)) {
    return rpcError(null, RPC.invalidRequest, "Batch requests are not supported.")
  }
  if (!isMessage(raw)) {
    // A response from the client (to a request we never send) or garbage.
    const m = raw as Record<string, unknown> | null
    if (m && typeof m === "object" && m.jsonrpc === "2.0" && "id" in m && !("method" in m)) return null
    return rpcError(null, RPC.invalidRequest, "Invalid JSON-RPC request.")
  }
  if (raw.id === undefined) return null // notification, e.g. notifications/initialized
  const id = raw.id
  switch (raw.method) {
    case "initialize": {
      const requested = (raw.params as { protocolVersion?: unknown } | undefined)?.protocolVersion
      const protocolVersion = SUPPORTED_PROTOCOL_VERSIONS.includes(
        requested as (typeof SUPPORTED_PROTOCOL_VERSIONS)[number],
      )
        ? requested
        : SUPPORTED_PROTOCOL_VERSIONS[0]
      return rpcResult(id, {
        protocolVersion,
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVER_INFO,
        instructions: INSTRUCTIONS,
      })
    }
    case "ping":
      return rpcResult(id, {})
    case "tools/list":
      return rpcResult(id, { tools: toolList() })
    case "tools/call": {
      const outcome = callTool(raw.params, ctx)
      if ("error" in outcome) return rpcError(id, RPC.invalidParams, outcome.error!)
      return rpcResult(id, outcome.result)
    }
    default:
      return rpcError(id, RPC.methodNotFound, `Method “${raw.method}” is not supported.`)
  }
}
