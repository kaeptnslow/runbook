# Runbook

> The AI Engineering Kit is installed in this project — a spec-driven workflow.
> This file is the one place the project's context is maintained.

<!-- AI-ENG-KIT:START (managed — do not edit by hand; refreshed by /verify-setup) -->
## AI Engineering Workflow

`/init → /write-spec → /architecture → /tasks → /build → /qa → /deploy`

Feature artifacts: `features/PROJ-X-name/{spec,design,tasks,qa-report}.md`.
Use `/refine` for changes, `/audit` for drift, `/dsgvo` for personal data, `/e2e-tests` for critical
journeys, `/security-check` and `/cleanup` after release. Phase details live in the skills;
specialist guidance in `docs/kit/guides/` and matching `docs/stacks/` packs is read on demand.

@.claude/rules/general.md
@.claude/rules/security.md
<!-- AI-ENG-KIT:END -->

## Key Conventions

- **Working language: Deutsch.** Talk to the user in Deutsch and write every project document in Deutsch — see `.claude/rules/general.md` → Working Language.
- **Neutrale Dokumentation:** In Dokumenten, Code, Commits, Issues und Pull Requests keine Servernamen, internen Adressen, Namen anderer Projekte oder sonstigen Hinweise auf die persönliche Umgebung des Betreibers.
- **Feature IDs:** PROJ-1, PROJ-2, etc. (sequential)
- **Commits:** `feat(PROJ-X): description`, `fix(PROJ-X): description`
- **Single Responsibility:** One feature per folder
- **Feature branches:** you create a branch `feat/PROJ-X-name` before `/build`; work stays there through build/QA, and `/deploy` merges it in. The main branch always stays deployable.
- **Human-in-the-loop:** All workflows have user approval checkpoints.
- **Autonome Entwicklung (Betreiber, 2026-12-24):** Pull Requests des automatisierten Ablaufs werden nach bestandener Abnahme und grünen Prüfungen automatisch gemergt (ADR-004). Der Betreiber entscheidet über Specs und Rückfragen, nicht über einzelne Merges.
- **Secrets / env files:** Never read/write real env or credential files. Edit only dummy examples;
  state the key name and provider location so the user enters real values privately.
- **This project existed before the kit.** Its code, structure, and conventions are the source of truth — follow what is already there rather than the kit's defaults. Where the two disagree, the project wins.

## How This Project Runs

_Recorded by `/init` on 2026-12-24._

- **Platform:** web
- **Stack:** Next.js, SQLite, shadcn/ui, Vitest, Playwright, npm; deploy as one Docker container
- **Start:** `npm run dev`
- **Verify:** HTTP, `http://localhost:3000`
- **Layers:** none
- **Closing check:** `npm run check` (lint, typecheck, structure, test, build)
- **Quality:** standard

## Product Context

@docs/PRD.md

## Data Model

@docs/data-model.md

## Feature Overview

@features/INDEX.md
