import { z } from "zod"
import { commentProblem, normalizeComment } from "./results.rules"

/** Request bodies of the result API (PROJ-4). */

const positiveId = z.number().int().positive().max(Number.MAX_SAFE_INTEGER)

/** Status to store; the toggle back to "Open" is decided by the page (AC-2). */
export const rateSchema = z.object({
  status: z.enum(["passed", "failed", "skipped", "open"], {
    error: "Choose Passed, Failed, Skipped or Open",
  }),
})

/** Undo the change that created `resultId` (AC-3). */
export const undoSchema = z.object({
  resultId: positiveId,
})

export const commentSchema = z.object({
  comment: z
    .string({ error: "Send the comment as text" })
    .max(100_000, "This text is far too long")
    .transform(normalizeComment)
    .superRefine((value, ctx) => {
      const problem = commentProblem(value)
      if (problem) ctx.addIssue({ code: "custom", message: problem })
    }),
  expectedRevision: positiveId,
})

/** Cases as the confirmation showed them; changed ones stay untouched (EC-5, EC-10). */
const seenCases = (none: string) =>
  z
    .array(
      z.object({
        id: positiveId,
        revision: positiveId,
        resultId: positiveId.nullable(),
      }),
    )
    .min(1, none)
    .max(5000, "Too many cases at once")

export const passOpenSchema = z.object({ cases: seenCases("There are no open cases") })

/** One status for the selected cases (AC-21). */
export const rateSelectedSchema = z.object({
  status: z.enum(["passed", "failed"], { error: "Choose Passed or Failed" }),
  cases: seenCases("Select at least one case"),
})
