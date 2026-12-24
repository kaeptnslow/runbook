import { nameKey } from "../names.rules"
import type { FieldErrors } from "../projects.schema"
import { transaction, type Database } from "./database"
import {
  EMPTY_RUNS_STAMP,
  contentOfMilestone,
  contentOfMilestones,
  failingRuns,
  runsStamp,
  type FailingRun,
  type MilestoneContent,
} from "./milestone-content"

/** Data access and rules for projects and milestones. Every rule is enforced here (AC-10, AC-21). */

export type MilestoneStatus = "open" | "completed"

export type Project = { id: string; name: string; createdAt: string }

export type Milestone = {
  id: number
  projectId: string
  name: string
  status: MilestoneStatus
  createdAt: string
  completedAt: string | null
}

export type MilestoneWithContent = Milestone & { content: MilestoneContent }

export type ProjectOverview = Project & {
  /** Open milestones, newest first. */
  openMilestones: MilestoneWithContent[]
  /** Completed milestones, most recently completed first. */
  completedMilestones: MilestoneWithContent[]
}

export type Failure =
  | { ok: false; status: 400; error: string; fieldErrors?: FieldErrors }
  | { ok: false; status: 404; error: string }
  | { ok: false; status: 409; error: string; code: "duplicate"; fieldErrors: FieldErrors }
  | { ok: false; status: 409; error: string; code: "completed" }
  | {
      ok: false
      status: 409
      error: string
      code: "confirm"
      counts: Record<string, number>
      /** Completing: names whose newest automated run failed (PROJ-6 AC-13). */
      failingRuns?: FailingRun[]
      /** Completing: marker of the runs the question showed (PROJ-6 EC-6). */
      runsStamp?: string
    }
  | { ok: false; status: 409; error: string; code: "stale"; current: unknown }
  | {
      ok: false
      status: 409
      error: string
      code: "conflict"
      cases: { id: number; title: string; key: string }[]
    }
  | { ok: false; status: 409; error: string; code: "superseded" }
  | { ok: false; status: 413 | 415 | 422 | 507; error: string }

export type Result<T> = { ok: true; value: T } | Failure

export const MESSAGES = {
  idInUse: "This ID is already in use",
  nameInUse: "A milestone with this name already exists in this project",
  projectNotFound: "Project not found",
  milestoneNotFound: "Milestone not found",
  completed: "This milestone is completed. Reopen it to make changes.",
  countsChanged: "The content has changed since you opened this dialog. Check the new numbers.",
  confirmComplete:
    "This milestone still has open or failed cases or failed automated runs. Confirm to complete it.",
  confirmId: "Type the project ID exactly to delete the project",
} as const

const collator = new Intl.Collator("en", { sensitivity: "base", numeric: true })

type ProjectRow = { id: string; name: string; created_at: string }
type MilestoneRow = {
  id: number
  project_id: string
  name: string
  status: MilestoneStatus
  created_at: string
  completed_at: string | null
}

const toProject = (row: ProjectRow): Project => ({
  id: row.id,
  name: row.name,
  createdAt: row.created_at,
})

const toMilestone = (row: MilestoneRow): Milestone => ({
  id: row.id,
  projectId: row.project_id,
  name: row.name,
  status: row.status,
  createdAt: row.created_at,
  completedAt: row.completed_at,
})

const now = () => new Date().toISOString()

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Error && /UNIQUE constraint failed|PRIMARY KEY/i.test(error.message)
}

function getProjectRow(db: Database, id: string): ProjectRow | undefined {
  return db.prepare("SELECT id, name, created_at FROM projects WHERE id = ?").get(id) as
    | ProjectRow
    | undefined
}

function getMilestoneRow(db: Database, id: number): MilestoneRow | undefined {
  return db
    .prepare(
      "SELECT id, project_id, name, status, created_at, completed_at FROM milestones WHERE id = ?",
    )
    .get(id) as MilestoneRow | undefined
}

const projectNotFound = (): Failure => ({ ok: false, status: 404, error: MESSAGES.projectNotFound })
const milestoneNotFound = (): Failure => ({
  ok: false,
  status: 404,
  error: MESSAGES.milestoneNotFound,
})
const completedFailure = (): Failure => ({
  ok: false,
  status: 409,
  code: "completed",
  error: MESSAGES.completed,
})

// ---------- Reading ----------

/** All projects alphabetically with their milestones and content (AC-15, AC-17). */
export function listProjects(db: Database): ProjectOverview[] {
  const projects = (
    db.prepare("SELECT id, name, created_at FROM projects").all() as ProjectRow[]
  ).map(toProject)
  const milestones = (
    db
      .prepare(
        "SELECT id, project_id, name, status, created_at, completed_at FROM milestones ORDER BY id DESC",
      )
      .all() as MilestoneRow[]
  ).map(toMilestone)
  const content = contentOfMilestones(
    db,
    milestones.map((m) => m.id),
  )
  const byProject = new Map<string, MilestoneWithContent[]>()
  for (const milestone of milestones) {
    const list = byProject.get(milestone.projectId) ?? []
    list.push({ ...milestone, content: content.get(milestone.id)! })
    byProject.set(milestone.projectId, list)
  }
  return projects
    .sort((a, b) => collator.compare(a.name, b.name) || a.id.localeCompare(b.id))
    .map((project) => splitMilestones(project, byProject.get(project.id) ?? []))
}

function splitMilestones(project: Project, milestones: MilestoneWithContent[]): ProjectOverview {
  return {
    ...project,
    openMilestones: milestones.filter((m) => m.status === "open"),
    completedMilestones: milestones
      .filter((m) => m.status === "completed")
      .sort((a, b) => (b.completedAt ?? "").localeCompare(a.completedAt ?? "") || b.id - a.id),
  }
}

export function getProject(db: Database, id: string): ProjectOverview | null {
  const row = getProjectRow(db, id)
  if (!row) return null
  const milestones = (
    db
      .prepare(
        "SELECT id, project_id, name, status, created_at, completed_at FROM milestones WHERE project_id = ? ORDER BY id DESC",
      )
      .all(id) as MilestoneRow[]
  ).map(toMilestone)
  const content = contentOfMilestones(
    db,
    milestones.map((m) => m.id),
  )
  return splitMilestones(
    toProject(row),
    milestones.map((m) => ({ ...m, content: content.get(m.id)! })),
  )
}

export function getMilestone(
  db: Database,
  projectId: string,
  milestoneId: number,
): (MilestoneWithContent & { project: Project }) | null {
  const row = Number.isSafeInteger(milestoneId) ? getMilestoneRow(db, milestoneId) : undefined
  if (!row || row.project_id !== projectId) return null
  const project = getProjectRow(db, projectId)
  if (!project) return null
  return {
    ...toMilestone(row),
    content: contentOfMilestone(db, row.id),
    project: toProject(project),
  }
}

/** Numbers a project deletion removes (AC-14). */
export function projectDeletionCounts(db: Database, projectId: string) {
  const rows = db
    .prepare("SELECT id, status FROM milestones WHERE project_id = ?")
    .all(projectId) as { id: number; status: MilestoneStatus }[]
  const ids = rows.map((r) => r.id)
  const content = [...contentOfMilestones(db, ids).values()]
  return {
    milestones: ids.length,
    completed: rows.filter((r) => r.status === "completed").length,
    cases: content.reduce((sum, c) => sum + c.cases, 0),
    runs: content.reduce((sum, c) => sum + c.runs, 0),
  }
}

// ---------- Writing ----------

export function createProject(db: Database, input: { id: string; name: string }): Result<Project> {
  try {
    const created = now()
    db.prepare("INSERT INTO projects (id, name, created_at) VALUES (?, ?, ?)").run(
      input.id,
      input.name,
      created,
    )
    return { ok: true, value: { id: input.id, name: input.name, createdAt: created } }
  } catch (error) {
    if (isUniqueViolation(error)) {
      return {
        ok: false,
        status: 409,
        code: "duplicate",
        error: MESSAGES.idInUse,
        fieldErrors: { id: MESSAGES.idInUse },
      }
    }
    throw error
  }
}

/** Only the name changes; the ID is fixed (AC-4). */
export function renameProject(db: Database, id: string, name: string): Result<Project> {
  const result = db.prepare("UPDATE projects SET name = ? WHERE id = ?").run(name, id)
  if (result.changes === 0) return projectNotFound()
  return { ok: true, value: toProject(getProjectRow(db, id)!) }
}

export function deleteProject(
  db: Database,
  id: string,
  confirm: { confirmId: string; expected: { milestones: number; cases: number; runs: number } },
): Result<{ deleted: true }> {
  return transaction(db, () => {
    if (!getProjectRow(db, id)) return projectNotFound()
    if (confirm.confirmId !== id) {
      return { ok: false, status: 400, error: MESSAGES.confirmId } as const
    }
    const counts = projectDeletionCounts(db, id)
    const { expected } = confirm
    if (
      counts.milestones !== expected.milestones ||
      counts.cases !== expected.cases ||
      counts.runs !== expected.runs
    ) {
      return { ok: false, status: 409, code: "confirm", error: MESSAGES.countsChanged, counts }
    }
    // Milestones (also completed ones) and their content go with the project (ON DELETE CASCADE).
    db.prepare("DELETE FROM projects WHERE id = ?").run(id)
    return { ok: true, value: { deleted: true } }
  })
}

export function createMilestone(
  db: Database,
  projectId: string,
  name: string,
): Result<Milestone> {
  return transaction(db, () => {
    if (!getProjectRow(db, projectId)) return projectNotFound()
    try {
      const result = db
        .prepare(
          "INSERT INTO milestones (project_id, name, name_key, status, created_at) VALUES (?, ?, ?, 'open', ?)",
        )
        .run(projectId, name, nameKey(name), now())
      return { ok: true, value: toMilestone(getMilestoneRow(db, Number(result.lastInsertRowid))!) }
    } catch (error) {
      if (isUniqueViolation(error)) return duplicateName()
      throw error
    }
  })
}

const duplicateName = (): Failure => ({
  ok: false,
  status: 409,
  code: "duplicate",
  error: MESSAGES.nameInUse,
  fieldErrors: { name: MESSAGES.nameInUse },
})

/**
 * Fails unless the milestone exists and is open. Features that change a milestone's content
 * (PROJ-3 to PROJ-6) call this inside their transaction (AC-10, EC-3).
 */
export function requireWritableMilestone(db: Database, milestoneId: number): Result<Milestone> {
  const row = getMilestoneRow(db, milestoneId)
  if (!row) return milestoneNotFound()
  if (row.status === "completed") return completedFailure()
  return { ok: true, value: toMilestone(row) }
}

export function renameMilestone(db: Database, milestoneId: number, name: string): Result<Milestone> {
  return transaction(db, () => {
    const writable = requireWritableMilestone(db, milestoneId)
    if (!writable.ok) return writable
    try {
      db.prepare("UPDATE milestones SET name = ?, name_key = ? WHERE id = ?").run(
        name,
        nameKey(name),
        milestoneId,
      )
    } catch (error) {
      if (isUniqueViolation(error)) return duplicateName()
      throw error
    }
    return { ok: true, value: toMilestone(getMilestoneRow(db, milestoneId)!) }
  })
}

/** What the question before completing showed; it has to be current to complete (EC-4, PROJ-6 EC-6). */
export type CompleteExpectation = {
  open: number
  failed: number
  failedRuns?: number
  runsStamp?: string
}

/**
 * Completes directly without open/failed cases and failed automated runs, otherwise only with
 * the numbers and the runs marker the question showed (AC-9, EC-4, PROJ-6 AC-13, EC-6).
 */
export function completeMilestone(
  db: Database,
  milestoneId: number,
  expected?: CompleteExpectation,
): Result<Milestone> {
  return transaction(db, () => {
    const row = getMilestoneRow(db, milestoneId)
    if (!row) return milestoneNotFound()
    if (row.status === "completed") return { ok: true, value: toMilestone(row) }
    const { open, failed, failedRuns } = contentOfMilestone(db, milestoneId)
    const stamp = runsStamp(db, milestoneId)
    const needsConfirmation = open + failed + failedRuns > 0
    const matches =
      expected?.open === open &&
      expected.failed === failed &&
      (expected.failedRuns ?? 0) === failedRuns &&
      (expected.runsStamp ?? EMPTY_RUNS_STAMP) === stamp
    // A confirmation that no longer matches never completes, even if nothing needs confirming
    // any more: the question shows the new state first (EC-4, PROJ-6 EC-6).
    if ((needsConfirmation || expected !== undefined) && !matches) {
      return {
        ok: false,
        status: 409,
        code: "confirm",
        error: expected ? MESSAGES.countsChanged : MESSAGES.confirmComplete,
        counts: { open, failed, failedRuns },
        failingRuns: failingRuns(db, milestoneId),
        runsStamp: stamp,
      }
    }
    db.prepare("UPDATE milestones SET status = 'completed', completed_at = ? WHERE id = ?").run(
      now(),
      milestoneId,
    )
    return { ok: true, value: toMilestone(getMilestoneRow(db, milestoneId)!) }
  })
}

/** Open again, content unchanged (AC-11). */
export function reopenMilestone(db: Database, milestoneId: number): Result<Milestone> {
  return transaction(db, () => {
    const row = getMilestoneRow(db, milestoneId)
    if (!row) return milestoneNotFound()
    if (row.status === "completed") {
      db.prepare("UPDATE milestones SET status = 'open', completed_at = NULL WHERE id = ?").run(
        milestoneId,
      )
    }
    return { ok: true, value: toMilestone(getMilestoneRow(db, milestoneId)!) }
  })
}

/** Open milestones only; deletes only if the numbers shown are still current (AC-12, AC-13, EC-4). */
export function deleteMilestone(
  db: Database,
  milestoneId: number,
  expected: { cases: number; runs: number },
): Result<{ deleted: true; projectId: string }> {
  return transaction(db, () => {
    const writable = requireWritableMilestone(db, milestoneId)
    if (!writable.ok) return writable
    const { cases, runs } = contentOfMilestone(db, milestoneId)
    if (cases !== expected.cases || runs !== expected.runs) {
      return {
        ok: false,
        status: 409,
        code: "confirm",
        error: MESSAGES.countsChanged,
        counts: { cases, runs },
      }
    }
    db.prepare("DELETE FROM milestones WHERE id = ?").run(milestoneId)
    return { ok: true, value: { deleted: true, projectId: writable.value.projectId } }
  })
}
