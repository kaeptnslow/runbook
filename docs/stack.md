# Stack

Kurzfassung für automatisierte Läufe. Maßgeblich bleiben `CLAUDE.md`, `.ai-eng-kit` und `docs/decisions.md`.

| Bereich | Technologie |
|---|---|
| Plattform | Web, Oberfläche für Rechner und Handy |
| Sprache | TypeScript, strict mode |
| Framework | Next.js (App Router) |
| Oberfläche | Tailwind, shadcn/ui (Base UI), Vorgaben in `docs/design-system.md` |
| Datenhaltung | SQLite als Datei, Screenshots als Dateien daneben |
| Schnittstelle | MCP-Server in derselben Anwendung |
| Anmeldung | keine in der ersten Version (ADR-003) |
| Tests | Vitest, Playwright |
| Paketverwaltung | npm |
| Auslieferung | ein Docker-Container auf einem eigenen Server |

**Stack-Packs:** nextjs

## Prüfbefehle

| Prüfung | Befehl |
|---|---|
| Lint | `npm run lint` |
| Typprüfung | `npm run typecheck` |
| Struktur | `npm run check:structure` |
| Tests | `npm test` |
| Build | `npm run build` |
| alles zusammen | `npm run check` |

## Grenzen für automatische Läufe
- Keine Auslieferung und kein Zugriff auf laufende Installationen.
- Keine Zugangsdaten lesen oder anlegen (`.env*`).
- Keine Servernamen, internen Adressen oder Namen anderer Projekte in Code, Dokumenten, Issues, Kommentaren und Pull Requests.
