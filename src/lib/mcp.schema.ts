import { z } from "zod"
import { CASE_LIMITS } from "./cases.rules"
import { MCP_LIMITS } from "./mcp.rules"

/**
 * Inputs of the MCP commands (PROJ-5). Types and rough bounds are checked here; the rules of
 * PROJ-2 to PROJ-4 (names, limits, states) are applied by the stores, so they match the UI.
 */

const RAW = 50_000

/** "x is required" when missing, "x must be text" for another type. */
const requiredText = (field: string, hint = "") =>
  z.string({
    error: (issue) =>
      issue.input === undefined ? `${field} is required${hint}` : `${field} must be text`,
  })

const projectId = requiredText("projectId", ": the project ID shown under “Connect” in Runbook")
  .max(200, "This project ID is far too long")
  .describe("The project ID shown under “Connect” on the project page in Runbook.")

const milestone = requiredText("milestone", ": the name of the milestone, e.g. “v1.4”")
  .max(1000, "This milestone name is far too long")
  .describe("Name of the milestone, e.g. “v1.4”. Spelling of upper and lower case does not matter.")

const caseKey = requiredText("key")
  .max(RAW, "This text is far too long")
  .describe("The case's own ID from the project, unique within the milestone.")

const confirm = z
  .string()
  .max(200)
  .optional()
  .describe(
    "Leave out to get a preview. To execute, repeat the confirmation value from the preview.",
  )

const text = (description: string) =>
  z.string().max(RAW, "This text is far too long").optional().describe(description)

const step = z.object({
  action: z.string().max(RAW, "This text is far too long").optional().default("").describe("What to do"),
  expected: z
    .string()
    .max(RAW, "This text is far too long")
    .optional()
    .default("")
    .describe("Expected result of this step"),
})

export const projectOnlySchema = z.object({ projectId })

export const createMilestoneSchema = z.object({
  projectId,
  name: requiredText("name").max(1000).describe("Name of the new milestone"),
})

export const renameMilestoneSchema = z.object({
  projectId,
  milestone,
  newName: requiredText("newName").max(1000).describe("New name"),
})

export const milestoneSchema = z.object({ projectId, milestone })

export const confirmMilestoneSchema = z.object({ projectId, milestone, confirm })

export const deleteProjectSchema = z.object({
  projectId,
  confirm,
  confirmProjectId: z
    .string()
    .max(200)
    .optional()
    .describe("Needed to execute: the project ID typed exactly once more."),
})

export const upsertCaseSchema = z.object({
  key: caseKey,
  kind: z
    .enum(["test", "task"], { error: "kind must be “test” or “task”" })
    .optional()
    .describe("“test” (default for new cases) or “task”"),
  title: text(`Title, at most ${CASE_LIMITS.title} characters. Required for new cases.`),
  group: text("Group within the milestone"),
  preparation: text("What has to be prepared before the steps"),
  steps: z
    .array(step)
    .max(CASE_LIMITS.steps * 4, `Use at most ${CASE_LIMITS.steps} steps`)
    .optional()
    .describe(`Steps with action and expected result, at most ${CASE_LIMITS.steps}`),
  criterion: text("Acceptance criterion this case belongs to, e.g. “AC-3”"),
  testAccount: text("Name of a test account to use. Never a password."),
})

export const upsertCasesSchema = z.object({
  projectId,
  milestone,
  cases: z
    .array(upsertCaseSchema)
    .min(1, "Send at least one case")
    .max(
      MCP_LIMITS.casesPerCall,
      `At most ${MCP_LIMITS.casesPerCall} cases per call. Nothing was saved. Split the list into several calls.`,
    )
    .describe(
      `Up to ${MCP_LIMITS.casesPerCall} cases. Existing keys are updated, omitted fields stay as they are.`,
    ),
})

const statusFilter = z
  .enum(["open", "passed", "failed", "skipped"], {
    error: "status must be open, passed, failed or skipped",
  })
  .optional()
  .describe("Only cases with this status")

export const listCasesSchema = z.object({
  projectId,
  milestone,
  status: statusFilter,
  offset: z.number().int().min(0).optional().default(0).describe("Where the page starts, from nextOffset"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(MCP_LIMITS.maxPageSize, `limit can be at most ${MCP_LIMITS.maxPageSize}`)
    .optional()
    .default(MCP_LIMITS.pageSize)
    .describe(`Cases per page, at most ${MCP_LIMITS.maxPageSize}`),
})

export const getCaseSchema = z.object({
  projectId,
  milestone,
  key: caseKey,
  includeHistory: z
    .boolean()
    .optional()
    .default(false)
    .describe("Also return all earlier results with their images"),
})

export const setCaseStatusSchema = z.object({
  projectId,
  milestone,
  key: caseKey,
  status: z
    .enum(["open", "passed", "failed", "skipped"], {
      error: "status must be open, passed, failed or skipped",
    })
    .describe("“open” marks the case as ready for retest"),
  note: z
    .string()
    .max(RAW, "The note is far too long")
    .optional()
    .describe(
      `Required, at most ${MCP_LIMITS.note} characters. For “open”: what was fixed and should be retested. Otherwise: why.`,
    ),
  version: z
    .string()
    .max(200)
    .optional()
    .describe("Required: the version of the case from list_cases or get_case"),
})

export const deleteCasesSchema = z.object({
  projectId,
  milestone,
  keys: z
    .array(caseKey)
    .min(1, "Name at least one key")
    .max(MCP_LIMITS.keysPerDelete, `At most ${MCP_LIMITS.keysPerDelete} keys per call`),
  confirm,
})

/** "cases.3.title" with the key of that case where known, for messages that name the case (EC-3). */
export function describeIssuePath(path: readonly PropertyKey[], input: unknown): string {
  if (path[0] === "cases" && typeof path[1] === "number") {
    const raw = (input as { cases?: unknown[] } | null)?.cases?.[path[1]] as
      | { key?: unknown }
      | undefined
    const key = typeof raw?.key === "string" ? ` (key “${raw.key}”)` : ""
    const rest = path.slice(2).map(String).join(".")
    return `Case ${path[1] + 1}${key}${rest ? `, ${rest}` : ""}`
  }
  return path.map(String).join(".")
}

export function describeZodError(error: z.ZodError, input: unknown): string {
  const issue = error.issues[0]
  if (!issue) return "The input is invalid."
  const where = describeIssuePath(issue.path, input)
  return where ? `${where}: ${issue.message}` : issue.message
}
