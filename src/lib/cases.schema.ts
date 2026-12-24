import { z } from "zod"
import {
  CASE_LIMITS,
  caseKeyProblem,
  caseProblems,
  normalizeCaseInput,
  normalizeLine,
  type CaseInput,
} from "./cases.rules"

/** Request bodies of the case API (PROJ-3). Messages are shown at the field (AC-4). */

// Generous raw bound so absurd input is refused before it is normalized; the real limits follow.
const RAW = 50_000
const text = z.string().max(RAW, "This text is far too long").optional().default("")

const step = z.object({ action: text, expected: text })

const caseFields = z.object({
  kind: z.enum(["test", "task"], { error: "Choose Test or Task" }).optional().default("test"),
  title: z.string({ error: "Enter a title" }).max(RAW, "This text is far too long"),
  group: text,
  preparation: text,
  steps: z
    .array(step)
    .max(CASE_LIMITS.steps * 4, `Use at most ${CASE_LIMITS.steps} steps`)
    .optional()
    .default([]),
  criterion: text,
  testAccount: text,
})

/** Normalizes, then applies the limits from cases.rules with the reason at each field. */
function checked<T extends z.ZodType<CaseInput & Record<string, unknown>>>(schema: T) {
  return schema
    .transform((raw) => ({ ...raw, ...normalizeCaseInput(raw) }))
    .superRefine((value, ctx) => {
      for (const [path, message] of Object.entries(caseProblems(value))) {
        ctx.addIssue({ code: "custom", message, path: path.split(".") })
      }
    })
}

const requestId = z
  .string()
  .regex(/^[A-Za-z0-9_-]{8,100}$/, "Invalid request ID")
  .optional()

export const createCaseSchema = checked(
  caseFields.extend({
    key: z
      .string()
      .max(RAW, "This text is far too long")
      .optional()
      .default("")
      .transform(normalizeLine)
      .superRefine((value, ctx) => {
        const problem = caseKeyProblem(value)
        if (problem) ctx.addIssue({ code: "custom", message: problem })
      }),
    requestId,
  }),
)

const rawText = z.string().max(RAW, "This text is far too long")

/**
 * Only the fields that are sent change; omitted fields keep their value. The merged case is
 * checked against the limits in the store. The key is fixed after creation and ignored (AC-13).
 */
export const updateCaseSchema = z.object({
  kind: z.enum(["test", "task"], { error: "Choose Test or Task" }).optional(),
  title: rawText.optional(),
  group: rawText.optional(),
  preparation: rawText.optional(),
  steps: z
    .array(z.object({ action: text, expected: text }))
    .max(CASE_LIMITS.steps * 4, `Use at most ${CASE_LIMITS.steps} steps`)
    .optional(),
  criterion: rawText.optional(),
  testAccount: rawText.optional(),
  /** A rated case keeps its result although its instructions change (PROJ-3 AC-15). */
  keepResult: z.boolean().optional(),
  expectedRevision: z
    .number({ error: "Send the revision of the case as a whole number" })
    .int("Send the revision of the case as a whole number")
    .min(1, "Send the revision of the case as a whole number")
    .max(Number.MAX_SAFE_INTEGER, "Send the revision of the case as a whole number"),
})

const caseIds = z
  .array(z.number().int().positive())
  .min(1, "Select at least one case")
  .max(5000, "Too many cases at once")
  .transform((ids) => [...new Set(ids)])

export const moveCasesSchema = z.object({
  caseIds,
  targetMilestoneId: z.number({ error: "Choose a milestone" }).int().positive(),
})

export const deleteCasesSchema = z.object({ caseIds })
