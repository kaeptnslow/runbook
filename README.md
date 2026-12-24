# Runbook

Ein schlankes, digitales Runbook für Softwareprojekte. Runbook zeigt je Projekt und Meilenstein, welche manuellen Tests und Aufgaben noch offen sind und was die automatischen Testläufe ergeben haben.

> **Stand: in Entwicklung.** Bisher steht das Grundgerüst mit einer Startseite und den UI-Bausteinen. Die unten beschriebenen Funktionen sind geplant, aber noch nicht gebaut. Den aktuellen Stand je Feature zeigt [features/INDEX.md](features/INDEX.md).

## Wozu

Wer mit KI entwickelt, muss vor dem Abschluss eines Meilensteins trotzdem manuell testen. Umfangreiche Testverwaltungen sind dafür oft zu schwerfällig. Runbook ist eine einfache Liste, in der sich Ergebnisse schnell setzen und Fehler mit Screenshot belegen lassen.

Die Projekte tragen Testfälle und Ergebnisse per MCP (Model Context Protocol) ein und lesen Befunde wieder aus. Runbook ist Ablage und Übersicht: Es führt selbst keine Tests aus und stößt keine Abläufe an.

## Geplanter Funktionsumfang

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

Geplant sind SQLite als Datenbank, Screenshots als Dateien daneben und der Betrieb in einem einzelnen Docker-Container auf einem eigenen Server. Die Oberfläche und der Code sind englisch, die Projektdokumente deutsch.

## Lokal starten

Voraussetzung ist eine aktuelle Node.js-LTS-Version mit npm.

```bash
npm ci
npm run dev
```

Danach ist die Anwendung unter <http://localhost:3000> erreichbar.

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
