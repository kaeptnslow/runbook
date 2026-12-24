import { z } from "zod"
import { MCP_LIMITS } from "./mcp.rules"
import { RUN_LIMITS } from "./runs.rules"

/**
 * Inputs of the MCP commands for automated runs (PROJ-6). Types and rough bounds are checked
 * here; the rules (lengths, numbers, details, time) are applied by `checkRun`, so every message
 * names the reason (AC-2, AC-5, EC-8).
 */

const RAW = 50_000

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

const runKey = requiredText("key")
  .max(1000, "This key is far too long")
  .describe(`The run's own ID from the project (e.g. the CI job ID), at most ${RUN_LIMITS.key} characters, unique within the milestone.`)

const count = (field: string) =>
  z
    .number({ error: `${field} must be a whole number` })
    .optional()
    .describe(`Number of ${field} tests. Required unless the run is aborted.`)

const test = (messageHint: string) =>
  z.object({
    name: requiredText("name").max(RAW, "This test name is far too long").describe("Name of the test"),
    message: z.string().max(RAW * 4, "This message is far too long").optional().describe(messageHint),
  })

export const recordRunSchema = z.object({
  projectId,
  milestone,
  name: requiredText("name", ": the name of the run, e.g. “e2e” or “unit”")
    .max(1000, "This name is far too long")
    .describe(
      `Name of the test run, e.g. “e2e”, at most ${RUN_LIMITS.name} characters. Runbook shows one row per name with its newest run.`,
    ),
  key: runKey,
  passed: count("passed"),
  failed: count("failed"),
  skipped: count("skipped"),
  aborted: z
    .boolean({ error: "aborted must be true or false" })
    .optional()
    .describe("true when the run did not finish (e.g. the build failed). Needs abortMessage."),
  abortMessage: z
    .string()
    .max(RAW * 4, "This message is far too long")
    .optional()
    .describe(`Why the run did not finish. Longer than ${RUN_LIMITS.message} characters is shortened.`),
  ranAt: z
    .string()
    .max(100, "ranAt is far too long")
    .optional()
    .describe("When the run happened, ISO 8601 with time zone, e.g. “2026-12-24T10:15:00Z”. Default: now."),
  durationSeconds: z
    .number({ error: "durationSeconds must be a number" })
    .optional()
    .describe("Duration of the run in seconds"),
  version: z.string().max(1000, "version is far too long").optional().describe("Version or commit that was tested"),
  logUrl: z
    .string()
    .max(RAW, "logUrl is far too long")
    .optional()
    .describe("Link to the full log or report (http or https)"),
  failures: z
    .array(test(`Error message, required. Longer than ${RUN_LIMITS.message} characters is shortened.`))
    .max(RUN_LIMITS.count, "Too many failures")
    .optional()
    .describe(
      `One entry with name and message per failed test. With more than ${RUN_LIMITS.failureDetails} failures, ${RUN_LIMITS.failureDetails} are enough.`,
    ),
  passedTests: z
    .array(test("Optional note"))
    .max(RUN_LIMITS.count, "Too many passed tests")
    .optional()
    .describe(`Optional: passed tests by name, at most ${RUN_LIMITS.listedTests}`),
  skippedTests: z
    .array(test("Optional reason"))
    .max(RUN_LIMITS.count, "Too many skipped tests")
    .optional()
    .describe(`Optional: skipped tests by name, at most ${RUN_LIMITS.listedTests}`),
})

export const listRunsSchema = z.object({
  projectId,
  milestone,
  name: z
    .string()
    .max(1000, "This name is far too long")
    .optional()
    .describe("Only runs of this name"),
  includeHistory: z
    .boolean()
    .optional()
    .default(false)
    .describe("Also return the older runs of each name, newest first"),
  includeDetails: z
    .boolean()
    .optional()
    .default(false)
    .describe("Also return the single tests (failures with messages, listed passed and skipped tests)"),
  offset: z.number().int().min(0).optional().default(0).describe("Where the page starts, from nextOffset"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(MCP_LIMITS.maxPageSize, `limit can be at most ${MCP_LIMITS.maxPageSize}`)
    .optional()
    .default(MCP_LIMITS.pageSize)
    .describe(`Names per page, at most ${MCP_LIMITS.maxPageSize}`),
})

export const getRunSchema = z.object({ projectId, milestone, key: runKey })

export const deleteRunSchema = z.object({
  projectId,
  milestone,
  key: runKey,
  confirm: z
    .string()
    .max(200)
    .optional()
    .describe("Leave out to get a preview. To execute, repeat the confirmation value from the preview."),
})
