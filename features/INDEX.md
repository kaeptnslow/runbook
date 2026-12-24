# Feature Index

> Central tracking for all features. Updated by skills automatically.

## Status Legend
- **Roadmap** - `/init` done, feature identified in feature map, no spec file yet
- **Mapped** - already built before the kit arrived; proposed by `/map`, confirmed at `/init`, no spec folder yet — `/reverse-spec` writes it
- **Spec'd** - `/reverse-spec` done: runs in production, criteria confirmed, not yet verified — `/qa` closes that gap
- **Planned** - `/write-spec` done, full spec written, architecture not yet designed
- **Architected** - `/architecture` done, tech design approved, ready to build
- **Tasked** - `/tasks` done, tasks.md approved, ready to build
- **In Progress** - `/build` active or completed, not yet in QA
- **In Review** - `/qa` active, testing in progress
- **Approved** - `/qa` passed, no critical/high bugs, ready to deploy
- **Deployed** - `/deploy` done, live in production
- **Merged** - spec folded into another feature by `/refine`; the Spec cell names it, the folder lies in `features/archive/`

## Features

> The **Spec** column links to the feature **folder** (`features/PROJ-X-name/`), not a single file. Each folder contains `spec.md`, `design.md`, `tasks.md`, and `qa-report.md`.
>
> **A row is never a log.** This file is loaded into every session. What was built, fixed, measured or decided goes into the feature's folder (`design.md`, `qa-report.md`) and the commit — here only the status changes.
>
> **Feature** is the name only — two to four words, the way you would say it ("User accounts & login", "Kanban board"). **Description** is one sentence of what it does. Priority and dependencies are not columns: they are the **build order** line under the table, and it is the only place they live — there is no second roadmap table anywhere else.

| ID | Feature | Description | Status | Spec | Created |
|----|---------|-------------|--------|------|---------|
| PROJ-1 | Design System | Farben, Schrift, Abstände und Grundbausteine der Oberfläche an einer Stelle festlegen und auf einer Übersichtsseite zeigen, damit sich das Aussehen später zentral ändern lässt. | Approved | [features/PROJ-1-design-system/](PROJ-1-design-system/) | 2026-12-24 |
| PROJ-2 | Projects & Milestones | Projekte mit eindeutiger ID und ihre Meilensteine anlegen, bearbeiten, abschließen und über die Navigation erreichen. | Approved | [features/PROJ-2-projects-milestones/](PROJ-2-projects-milestones/) | 2026-12-24 |
| PROJ-3 | Manual Test Cases | Tests und Aufgaben je Meilenstein mit Vorbereitung, Schritten und erwartetem Ergebnis anlegen, bearbeiten und als Liste sehen. | Approved | [features/PROJ-3-manual-test-cases/](PROJ-3-manual-test-cases/) | 2026-12-24 |
| PROJ-4 | Results & Screenshots | Fälle mit einem Klick bewerten, Kommentar und Screenshot einfügen, offene Fälle gesammelt bestätigen und den Fortschritt sehen. | Approved | [features/PROJ-4-results-screenshots/](PROJ-4-results-screenshots/) | 2026-12-24 |
| PROJ-5 | MCP Access | Projekte legen Fälle ohne Doppel an, lesen Ergebnisse samt Bild und setzen Fälle wieder auf „Open“. | Approved | [features/PROJ-5-mcp-access/](PROJ-5-mcp-access/) | 2026-12-24 |
| PROJ-6 | Automated Runs | Projekte tragen automatische Läufe per MCP ein, Runbook zeigt sie getrennt von den manuellen Fällen. | Approved | [features/PROJ-6-automated-runs/](PROJ-6-automated-runs/) | 2026-12-24 |
| PROJ-7 | Backup & Restore | Datenbank und Screenshots täglich sichern und wiederherstellen. | In Progress | [features/PROJ-7-backup-restore/](PROJ-7-backup-restore/) | 2026-12-24 |
| PROJ-8 | Login & Access Keys | Anmeldung für die Oberfläche und eigene Schlüssel je Projekt. | Roadmap | — | 2026-12-24 |
| PROJ-9 | Test Case Import | Vorhandene Testfälle aus anderen Quellen übernehmen. | Roadmap | — | 2026-12-24 |
| PROJ-10 | Run Cleanup | Alte automatische Läufe nach einer einstellbaren Frist löschen. | Roadmap | — | 2026-12-24 |

**Build order:** P0 (MVP): PROJ-1 → PROJ-2 → PROJ-3 → PROJ-4 → PROJ-5 → PROJ-6 · P1: PROJ-7 (needs PROJ-4), PROJ-8 (needs PROJ-5) · P2: PROJ-9 (needs PROJ-5), PROJ-10 (needs PROJ-6)

<!-- Add features above this line -->

## Deployments

> One line per release, written by `/deploy` — **the single deployment record**: tag · date · production URL · the features it shipped. `/security-check` reads the production URL here, `/audit` expects every Deployed feature on one line. A feature that was live before the kit arrived (reconstructed from code) gets its line from `/qa`: `live before the kit — verified by /qa on <date> · PROJ-X`.

_Noch keine Auslieferung._

## Next Available ID: PROJ-11
