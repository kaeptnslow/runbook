# Datenmodell: Runbook

> Die gemeinsame Übersicht, **welche Daten Runbook speichert und wie sie zusammenhängen**. Jedes Feature richtet sich danach.
>
> - Erstellt von `/init`, vom Betreiber am 2026-12-24 freigegeben. `/architecture` verfeinert es je Feature.
> - **Flughöhe:** Hier stehen Dinge, Beziehungen und Zuständigkeit. Spaltentypen, Indizes und Fremdschlüssel legt das jeweilige `design.md` fest.

## Entitäten

Es gibt einen Nutzer und in der ersten Version keine Anmeldung (`docs/decisions.md`, ADR-003). Kein Eintrag gehört daher einer Person, alles ist im lokalen Netzwerk sichtbar.

| Entität | Wofür sie steht | Zuständiges Feature |
|---|---|---|
| **Project** | Ein Softwareprojekt mit Name und eindeutiger ID, die beim MCP-Aufruf mitgegeben wird | PROJ-2 |
| **Milestone** | Ein Abschnitt eines Projekts, zum Beispiel eine Version, offen oder abgeschlossen | PROJ-2 |
| **Test Case** | Ein manueller Fall, entweder Test oder Task, mit Titel, Gruppe, Vorbereitung, Schritten, erwartetem Ergebnis und optional Kriterium und Testkonto | PROJ-3 |
| **Result** | Eine Bewertung eines Falls: Status, Kommentar, Zeitpunkt und Herkunft (einzeln, Sammelbestätigung oder MCP) | PROJ-4 |
| **Screenshot** | Ein Bild zu einer Bewertung | PROJ-4 |
| **Automated Run** | Ein automatischer Testlauf mit Name, Zeitpunkt und Gesamtergebnis | PROJ-6 |
| **Run Result** | Das Ergebnis eines einzelnen Tests in einem Lauf, bei Fehlern mit Meldung | PROJ-6 |

## Beziehungen
- Ein Project hat viele Milestones, jeder Milestone gehört zu genau einem Project.
- Ein Milestone hat viele Test Cases und viele Automated Runs.
- Ein Test Case hat viele Results. Das neueste bestimmt den Status, ohne Result ist der Fall „Open“.
- Ein Result kann mehrere Screenshots haben.
- Ein Automated Run hat viele Run Results.

## Regeln
1. **Verlauf bleibt erhalten:** Jede Bewertung ist ein eigener Eintrag und überschreibt keine frühere. Auch das Zurücksetzen auf „Open“ ist ein Eintrag.
2. **Keine Doppel:** Fälle und Läufe können eine Kennung aus dem Projekt tragen. Kommt dieselbe Kennung im selben Milestone erneut, wird der Eintrag aktualisiert.
3. **Manuell und automatisch getrennt:** Ein Automated Run ändert nie den Status eines Test Case. Ein Projekt kann den Fall ausdrücklich selbst per MCP setzen.

## Diagramm

```
Project
  └─ Milestone
       ├─ Test Case (Manual)
       │    └─ Result
       │         └─ Screenshot
       └─ Automated Run (Automated)
            └─ Run Result
```

## Später
- Zugangsschlüssel je Project (PROJ-8)
