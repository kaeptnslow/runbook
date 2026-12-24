import { DatabaseSync } from "node:sqlite"
import { isWriteLocked, RestoreInProgressError } from "./maintenance"

/**
 * Schema of the Runbook database. Each entry raises `user_version` by one, so a database of an
 * older release is upgraded in place on start and keeps its data (AC-20). Never edit an entry
 * that has shipped; append a new one.
 */
const MIGRATIONS: readonly string[] = [
  `
  CREATE TABLE projects (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE TABLE milestones (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed')),
    created_at TEXT NOT NULL,
    completed_at TEXT,
    UNIQUE (project_id, name_key)
  );
  CREATE INDEX milestones_by_project ON milestones (project_id, status, id);
  `,
  // PROJ-3: manual test cases and the project-wide counter for automatic keys.
  `
  ALTER TABLE projects ADD COLUMN next_case_number INTEGER NOT NULL DEFAULT 1;
  CREATE TABLE test_cases (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    milestone_id INTEGER NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
    kind TEXT NOT NULL DEFAULT 'test' CHECK (kind IN ('test', 'task')),
    title TEXT NOT NULL,
    group_name TEXT NOT NULL DEFAULT '',
    group_key TEXT NOT NULL DEFAULT '',
    preparation TEXT NOT NULL DEFAULT '',
    steps TEXT NOT NULL DEFAULT '[]',
    criterion TEXT NOT NULL DEFAULT '',
    test_account TEXT NOT NULL DEFAULT '',
    case_key TEXT NOT NULL,
    revision INTEGER NOT NULL DEFAULT 1,
    instructions_revision INTEGER NOT NULL DEFAULT 1,
    create_token TEXT UNIQUE,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (milestone_id, case_key)
  );
  CREATE INDEX test_cases_by_key ON test_cases (case_key);
  `,
  // PROJ-4: results (the newest one is the status of a case), screenshots and their links.
  `
  CREATE TABLE results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id INTEGER NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
    status TEXT NOT NULL CHECK (status IN ('passed', 'failed', 'skipped', 'open')),
    comment TEXT NOT NULL DEFAULT '',
    comment_revision INTEGER NOT NULL DEFAULT 1,
    origin TEXT NOT NULL DEFAULT 'single' CHECK (origin IN ('single', 'bulk', 'mcp', 'change')),
    restored INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );
  CREATE INDEX results_by_case ON results (case_id, id);
  CREATE TABLE screenshots (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    case_id INTEGER NOT NULL REFERENCES test_cases(id) ON DELETE CASCADE,
    token TEXT NOT NULL UNIQUE,
    mime TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/webp')),
    bytes INTEGER NOT NULL,
    created_at TEXT NOT NULL
  );
  CREATE INDEX screenshots_by_case ON screenshots (case_id);
  CREATE TABLE result_screenshots (
    result_id INTEGER NOT NULL REFERENCES results(id) ON DELETE CASCADE,
    screenshot_id INTEGER NOT NULL REFERENCES screenshots(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    PRIMARY KEY (result_id, screenshot_id)
  );
  CREATE INDEX result_screenshots_by_screenshot ON result_screenshots (screenshot_id);
  `,
  // PROJ-6: automated runs and their single tests. A replaced run is a new row (new id).
  `
  CREATE TABLE automated_runs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    milestone_id INTEGER NOT NULL REFERENCES milestones(id) ON DELETE CASCADE,
    run_key TEXT NOT NULL,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL,
    passed INTEGER NOT NULL DEFAULT 0,
    failed INTEGER NOT NULL DEFAULT 0,
    skipped INTEGER NOT NULL DEFAULT 0,
    aborted INTEGER NOT NULL DEFAULT 0,
    abort_message TEXT NOT NULL DEFAULT '',
    abort_truncated INTEGER NOT NULL DEFAULT 0,
    ran_at TEXT NOT NULL,
    received_at TEXT NOT NULL,
    duration_seconds REAL,
    version TEXT,
    log_url TEXT,
    UNIQUE (milestone_id, run_key)
  );
  CREATE INDEX automated_runs_by_name ON automated_runs (milestone_id, name_key, ran_at, id);
  CREATE TABLE run_tests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    run_id INTEGER NOT NULL REFERENCES automated_runs(id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('failed', 'passed', 'skipped')),
    name TEXT NOT NULL,
    message TEXT NOT NULL DEFAULT '',
    truncated INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX run_tests_by_run ON run_tests (run_id, position);
  `,
]

export type Database = DatabaseSync

export function openDatabase(file: string): Database {
  const db = new DatabaseSync(file)
  db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;")
  if (file !== ":memory:") db.exec("PRAGMA journal_mode = WAL;")
  migrate(db)
  return db
}

/**
 * Tables and columns a database of the given version must have (PROJ-7 EC-1): built from the
 * migrations in memory, so a backup's structure can be compared before it is restored.
 */
const expectedCache = new Map<number, Map<string, Set<string>>>()

export function expectedColumns(version: number): Map<string, Set<string>> {
  const known = expectedCache.get(version)
  if (known) return known
  const db = new DatabaseSync(":memory:")
  try {
    for (const sql of MIGRATIONS.slice(0, version)) db.exec(sql)
    const tables = db
      .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'")
      .all() as { name: string }[]
    const result = new Map(
      tables.map(({ name }) => [
        name,
        new Set((db.prepare(`PRAGMA table_info("${name}")`).all() as { name: string }[]).map((c) => c.name)),
      ]),
    )
    expectedCache.set(version, result)
    return result
  } finally {
    db.close()
  }
}

/** Schema version this release writes; a backup with a higher one is refused (PROJ-7 EC-6). */
export const SCHEMA_VERSION = MIGRATIONS.length

function migrate(db: Database) {
  const { user_version: version } = db.prepare("PRAGMA user_version").get() as {
    user_version: number
  }
  for (let next = version; next < MIGRATIONS.length; next++) {
    transaction(db, () => {
      db.exec(MIGRATIONS[next])
      db.exec(`PRAGMA user_version = ${next + 1}`)
    })
  }
}

const depth = new WeakMap<Database, number>()

/**
 * Runs `work` as one unit; concurrent writers wait instead of interleaving (EC-1 to EC-4). Nested
 * calls become savepoints, so several store operations can form one all-or-nothing unit
 * (PROJ-5 AC-7): a throw anywhere rolls back everything of the outermost unit.
 */
export function transaction<T>(db: Database, work: () => T): T {
  const level = depth.get(db) ?? 0
  // PROJ-7 EC-3: a change that slipped past the route checks still never reaches the database.
  if (level === 0 && isWriteLocked(db)) throw new RestoreInProgressError()
  const savepoint = `nested_${level}`
  db.exec(level === 0 ? "BEGIN IMMEDIATE" : `SAVEPOINT ${savepoint}`)
  depth.set(db, level + 1)
  try {
    const result = work()
    db.exec(level === 0 ? "COMMIT" : `RELEASE ${savepoint}`)
    return result
  } catch (error) {
    db.exec(level === 0 ? "ROLLBACK" : `ROLLBACK TO ${savepoint}; RELEASE ${savepoint}`)
    throw error
  } finally {
    depth.set(db, level)
  }
}
