# Runbook

Ein schlankes, digitales Runbook für Softwareprojekte. Runbook zeigt je Projekt und Meilenstein, welche manuellen Tests und Aufgaben noch offen sind und was die automatischen Testläufe ergeben haben.

## Wozu

Kurz vor einem Release stellt sich immer dieselbe Frage: Was muss noch geprüft werden, und was hat schon funktioniert? Die Antwort liegt oft verstreut in Markdown-Listen, Notizen, Chatverläufen und Build-Protokollen. Eine große Testverwaltung wäre die Alternative, ist für kleine Projekte aber meist zu viel Aufwand.

Runbook bringt das an einem Ort zusammen:

- **Alles Offene auf einer Seite:** alle Tests und Aufgaben eines Meilensteins, nach Gruppen sortiert, mit Fortschritt
- **Schnell abarbeiten:** ein Klick setzt das Ergebnis, ein Screenshot wird direkt aus der Zwischenablage eingefügt
- **Nachvollziehbar:** jede Bewertung bleibt im Verlauf, auch nach Korrekturen und erneuten Prüfungen
- **Automatische Läufe daneben:** ihre Ergebnisse stehen beim selben Meilenstein, ohne die manuellen Prüfungen zu überschreiben
- **Angebunden an die Projekte:** über MCP (Model Context Protocol) lassen sich Testfälle eintragen und Befunde abholen

Runbook ist Ablage und Übersicht. Es führt selbst keine Tests aus und stößt keine Abläufe an.

## Funktionsumfang

| Bereich | Inhalt |
|---|---|
| Projekte und Meilensteine | Anlegen, bearbeiten, abschließen und wieder öffnen |
| Manuelle Testfälle | Tests und Aufgaben mit Vorbereitung, Schritten und erwartetem Ergebnis |
| Ergebnisse | Passed, Failed oder Skipped mit einem Klick, Kommentar, Screenshot aus der Zwischenablage, Verlauf |
| MCP-Zugang | Fälle ohne Doppel eintragen, Ergebnisse samt Bild lesen, Fälle zur erneuten Prüfung öffnen |
| Automatische Läufe | Ergebnisse je Meilenstein, getrennt von den manuellen Fällen |
| Sicherung | Tägliches Sichern und Wiederherstellen von Datenbank und Screenshots |

Später folgen Anmeldung mit Zugangsschlüsseln, der Import vorhandener Testfälle und das Aufräumen alter Läufe.

## Sicherheitshinweis

Die erste Version hat **keine Anmeldung**. Jedes Gerät im selben Netzwerk kann alles lesen, ändern und löschen. Runbook darf deshalb nur in einem lokalen Netzwerk laufen und nicht aus dem Internet erreichbar sein. Die Projekt-ID dient der Zuordnung, sie ist kein Zugangsschutz. In Kommentare und Screenshots gehören nur Testdaten.

## Technik

- Next.js (App Router) mit TypeScript
- Tailwind CSS und shadcn/ui
- Vitest und Playwright
- npm

Daten liegen in SQLite, Screenshots als Dateien daneben. Runbook läuft in einem einzelnen Docker-Container auf einem eigenen Server, die Installation beschreibt [docs/installation.md](docs/installation.md). Die Oberfläche und der Code sind englisch, die Projektdokumente deutsch.

## Lokal starten

Voraussetzung ist eine aktuelle Node.js-LTS-Version mit npm.

```bash
npm ci
npm run dev
```

Danach ist die Anwendung unter <http://localhost:3000> erreichbar.

## Einstellungen bei der Installation

| Umgebungsvariable | Zweck | Ohne Angabe |
|---|---|---|
| `RUNBOOK_DATA_DIR` | Ordner für Datenbank und Screenshots, im Container als dauerhaftes Laufwerk einbinden | `data/` im Projektordner |
| `RUNBOOK_BACKUP_DIR` | Ordner für die Sicherungen, am besten auf einem anderen Datenträger | `backups/` im Datenordner, schützt nicht bei einem Ausfall dieses Datenträgers |
| `RUNBOOK_ALLOWED_HOSTS` | Weitere Hostnamen, unter denen Runbook erreichbar ist, durch Kommas getrennt | nur lokale Namen und IP-Adressen |

Für den Betrieb im Container stehen alle Einstellungen in der [Installationsanleitung](docs/installation.md), dort auch Port und Zeitzone.

Runbook sichert jede Nacht um 03:00 Uhr Ortszeit (Zeitzone `TZ`, im Container voreingestellt `Europe/Berlin`) und holt eine ausgefallene Sicherung beim Start nach. Wiederhergestellt wird auf der Seite „Backups“. Für einen Umzug genügt es, eine Sicherungsdatei in den Sicherungsordner des neuen Servers zu legen.

## Prüfungen

| Befehl | Zweck |
|---|---|
| `npm run check` | Alle folgenden Prüfungen nacheinander |
| `npm run lint` | Lint |
| `npm run typecheck` | Typprüfung |
| `npm run check:structure` | Architekturregeln |
| `npm test` | Unit-Tests (Vitest) |
| `npm run build` | Produktions-Build |
| `npm run test:e2e` | End-to-End-Tests (Playwright) |

## Entwicklung

Das Projekt wird spezifikationsgetrieben entwickelt: Spezifikation, Architektur, Aufgaben, Umsetzung, Abnahme, Auslieferung. Pull Requests aus dem automatisierten Ablauf werden nach bestandener Abnahme und grünen Prüfungen automatisch gemergt.

## Dokumentation

- [Produktanforderungen](docs/PRD.md)
- [Feature-Übersicht](features/INDEX.md), je Feature mit Spezifikation im zugehörigen Ordner
- [Datenmodell](docs/data-model.md)
- [Projektweite Entscheidungen](docs/decisions.md)
- [Design System](docs/design-system.md)
- [Installation mit Docker](docs/installation.md)
