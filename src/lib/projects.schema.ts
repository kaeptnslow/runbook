import { z } from "zod"
import { nameProblem, normalizeName } from "./names.rules"
import { projectIdProblem } from "./slug.rules"

/** Request bodies of the projects and milestones API. Messages are shown at the field. */

const name = z
  .string({ error: "Enter a name" })
  .transform(normalizeName)
  .superRefine((value, ctx) => {
    const problem = nameProblem(value)
    if (problem) ctx.addIssue({ code: "custom", message: problem })
  })

const projectId = z.string({ error: "Enter an ID" }).superRefine((value, ctx) => {
  const problem = projectIdProblem(value)
  if (problem) ctx.addIssue({ code: "custom", message: problem })
})

const count = z.number().int().min(0)

export const createProjectSchema = z.object({ name, id: projectId })
export const renameSchema = z.object({ name })

export const completeMilestoneSchema = z.object({
  expected: z
    .object({
      open: count,
      failed: count,
      failedRuns: count.optional(),
      runsStamp: z.string().max(100).optional(),
    })
    .optional(),
})

export const deleteMilestoneSchema = z.object({
  expected: z.object({ cases: count, runs: count }),
})

export const deleteProjectSchema = z.object({
  confirmId: z.string(),
  expected: z.object({ milestones: count, cases: count, runs: count }),
})

/** Reason per field; nested fields are joined with dots, e.g. "steps.2.action". */
export type FieldErrors = Partial<Record<string, string>>

/** First message per field, for showing the reason at the field (AC-2). */
export function fieldErrorsOf(error: z.ZodError): FieldErrors {
  const result: FieldErrors = {}
  for (const issue of error.issues) {
    const key = issue.path.map(String).join(".")
    if (key !== "" && !result[key]) result[key] = issue.message
  }
  return result
}
