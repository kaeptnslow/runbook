# Design: PROJ-6 Automated Runs

**Spec:** [spec.md](spec.md)

## A) Komponenten
```
Meilensteinseite (PROJ-2)
+-- Reiter „Automated" bzw. „Automated · 2 failed" (AC-11)
|   +-- leerer Zustand: „No automated runs yet" + Hinweis auf „Connect" mit Link zur Projektseite (AC-12)
|   +-- Liste: eine Zeile je Name, fehlgeschlagene oben, sonst alphabetisch (AC-8)
|       +-- Zeile: Ergebnis (Passed / Failed / Did not finish), Name, Zahlen, Zeitpunkt, Dauer, Version
|       +-- aufgeklappt (AC-9, AC-4, AC-3, AC-6)
|       |   +-- Meldung bei „Did not finish"
|       |   +-- fehlgeschlagene Tests mit Meldung, „gekürzt"-Hinweis, „100 of 250 failures shown"
|       |   +-- bestandene / übersprungene Tests, falls mitgeschickt (eingeklappt)
|       |   +-- Link zum Protokoll (nur http/https anklickbar, EC-5)
|       |   +-- „History" (AC-10), „Delete" (AC-15, nicht bei abgeschlossenem Meilenstein)
|       +-- Dialog „History": ältere Läufe dieses Namens, neuester zuerst, jeweils aufklappbar mit Einzelheiten und „Delete"
|       +-- Dialog „Delete run?": Rückfrage, endgültig
+-- Rückfrage „Complete" (PROJ-2 AC-9): zusätzlich die Namen der fehlgeschlagenen Läufe (AC-13)

MCP-Zugang (PROJ-5), neue Befehle
+-- record_run   Lauf eintragen oder ersetzen (AC-1 bis AC-6, AC-16)
+-- list_runs    neuester Lauf je Name, wahlweise Verlauf und Einzelheiten, in Abschnitten (AC-14)
+-- get_run      ein Lauf mit allen Einzelheiten
+-- delete_run   zwei Schritte wie delete_cases (AC-15)
+-- complete_milestone nennt zusätzlich fehlgeschlagene Läufe (AC-13)
```

## B) Datenmodell
**Automated Run** (neue Tabelle, je Meilenstein):
- Kennung aus dem Projekt (1 bis 100 Zeichen, eindeutig im Meilenstein), Name (1 bis 80 Zeichen) und Namensschlüssel (Groß-/Kleinschreibung und Randleerzeichen egal, EC-4)
- Zahlen bestanden, fehlgeschlagen, übersprungen
- abgebrochen ja/nein, Meldung beim Abbruch (gekürzt auf 5.000 Zeichen, mit Kennzeichen)
- Zeitpunkt des Laufs (angegeben oder Zeitpunkt des Eintragens), Eingangszeitpunkt
- freiwillig: Dauer in Sekunden, Version (bis 100 Zeichen), Link zum Protokoll (bis 2.000 Zeichen)

**Run Test** (neue Tabelle, je Lauf): Position, Name (bis 1.000 Zeichen), Ergebnis (failed / passed / skipped), Meldung (bis 5.000 Zeichen, sonst gekürzt mit Kennzeichen).

- Gespeichert in derselben SQLite-Datei (Migration 4). Löschen eines Meilensteins oder Projekts nimmt die Läufe mit (Kaskade). Bleibt bei Neustart und Update erhalten (AC-17).
- **Ersetzen (AC-5)** löscht den alten Eintrag und schreibt den neuen; er erhält dabei eine neue interne Nummer. Diese Nummer entscheidet bei gleichem Zeitpunkt, welcher Lauf der neueste ist (EC-2).
- **Ergebnis eines Laufs** wird nicht gespeichert, sondern abgeleitet: abgebrochen → „Did not finish"; mindestens ein Fehler → „Failed"; sonst „Passed". „Did not finish" zählt überall wie „Failed".
- **Inhalt eines Meilensteins** (gemeinsame Stelle aus PROJ-2/PROJ-4) zählt jetzt echte Läufe und die Namen, deren neuester Lauf fehlgeschlagen ist. Der Fortschrittsbalken liest weiter nur die manuellen Fälle (AC-7).

## C) Technische Entscheidungen
- **Eintragen nur per MCP (AC-1):** Ein Befehl `record_run` prüft alles vorab und speichert in einer Datenbank-Einheit, alles oder nichts. Gleichzeitige Eingänge werden durch die Einheit nacheinander abgearbeitet; dieselbe Kennung bleibt ein Eintrag (EC-1).
- **Einzelheiten (AC-2, AC-3, AC-4):** Bei bis zu 100 Fehlern muss je Fehler genau ein Eintrag mit Name und Meldung kommen. Bei mehr als 100 Fehlern genügen 100; mehr werden angenommen, gespeichert werden die ersten 100. Bestandene und übersprungene Tests dürfen einzeln mitkommen, höchstens so viele wie ihre Zahl und höchstens 1.000 je Art.
- **Zeitpunkt (EC-8):** ISO-8601 mit Zeitzone; ungültig oder mehr als 5 Minuten in der Zukunft wird abgelehnt.
- **Abgebrochen (AC-6):** verlangt eine Meldung, Zahlen sind dann freiwillig. Ein nicht abgebrochener Lauf mit 0 Tests wird abgelehnt.
- **Abgeschlossener Meilenstein (AC-16):** Eintragen, Ersetzen, Löschen prüfen den Schreibschutz aus PROJ-2 in derselben Einheit; Lesen bleibt möglich.
- **Abschluss-Rückfrage (AC-13, EC-6):** Die Rückfrage entsteht, wenn offene/fehlgeschlagene Fälle **oder** fehlgeschlagene Läufe vorliegen. Die Bestätigung trägt neben den Zahlen einen Stand der Läufe (Anzahl und neueste interne Nummer). Kommt in der Zwischenzeit ein Lauf an oder wird einer gelöscht, passt der Stand nicht mehr: es wird nicht abgeschlossen, die Rückfrage zeigt den neuen Stand. Per MCP steckt derselbe Stand im Bestätigungsmerkmal.
- **Anzeige (AC-8 bis AC-11):** Die Meilensteinseite lädt den neuesten Lauf je Namen samt Einzelheiten auf dem Server. Der Verlauf eines Namens wird erst beim Öffnen von „History" geladen. Nach Löschen lädt die Seite neu, sodass der nächstältere Lauf nachrückt (EC-7).
- **Sicherheit (EC-5):** Texte werden nie als HTML ausgegeben. Meldungen nutzen die vorhandene Textanzeige, die nur http(s)-Adressen verlinkt; der Protokoll-Link wird nur bei http(s) als Link gezeigt, sonst als Text. Der Löschendpunkt der Oberfläche läuft durch die bestehende Herkunftsprüfung; der Leseendpunkt für den Verlauf verhält sich wie die übrigen Leseendpunkte (ohne Anmeldung, ADR-003).
- **Lesen per MCP (AC-14):** `list_runs` liefert je Name den neuesten Lauf (Zahlen, Ergebnis, Zeitpunkt, Kennung), wahlweise mit Verlauf und mit Einzelheiten, in Abschnitten nach dem Muster von PROJ-5 AC-12 (Abschnitt = Namen). `get_run` liefert einen Lauf mit allen Einzelheiten.
- **Löschen per MCP (AC-15):** Erster Aufruf nennt Lauf, Zahl der Einzelheiten, „endgültig" und ein Merkmal; der zweite mit Merkmal löscht.

## D) Abhängigkeiten
- Keine neuen Pakete.

## E) Backend nötig?
Ja, weil Läufe in der Datenbank gespeichert, per MCP eingetragen und gelesen werden und der Abschluss eines Meilensteins sie berücksichtigt.

## Decision Log
- **Ersetzen als Löschen + Neuanlage** | **Alternative:** Eintrag ändern und Revisionszähler führen | **Abwägung:** einfacher, Einzelheiten werden sicher vollständig ersetzt; die interne Nummer ändert sich, ist aber nirgends nach außen gebunden (MCP nutzt die Kennung). (2026-12-24)
- **Ergebnis abgeleitet statt gespeichert** | **Alternative:** Feld „Ergebnis" | **Abwägung:** kann nicht im Widerspruch zu den Zahlen stehen. (2026-12-24)
- **Mehr als 100 Einzelheiten annehmen, 100 speichern** | **Alternative:** ablehnen | **Abwägung:** Projekte, die einfach alle Fehler schicken, scheitern nicht; Runbook zeigt trotzdem „100 of N failures shown". (2026-12-24)
- **Läufe nur mit Fehlern = „Failed", sonst „Passed"; nur Übersprungene = „Passed"** | **Alternative:** eigener Zustand „Skipped" | **Abwägung:** die Spec kennt nur bestanden, fehlgeschlagen und abgebrochen. (2026-12-24)

## Umsetzung
- **Datenbank:** Migration 4 in `src/lib/server/database.ts` (`automated_runs`, `run_tests`).
- **Regeln ohne Ein-/Ausgabe:** `src/lib/runs.rules.ts` (Grenzen, Prüfung eines Laufs, Kürzen, Ergebnis, Sortierung, Link-Prüfung).
- **Eingaben MCP:** `src/lib/runs.schema.ts`.
- **Datenzugriff:** `src/lib/server/runs-store.ts` (eintragen/ersetzen, lesen, Verlauf, löschen, Stand für die Abschluss-Rückfrage).
- **MCP-Befehle:** in `src/lib/server/mcp-store.ts` bzw. `src/lib/server/mcp-runs.ts`, registriert in `mcp-server.ts`.
- **Abschluss:** `store.completeMilestone` und `mcp-store.completeMilestone` berücksichtigen fehlgeschlagene Läufe und den Stand.
- **Oberfläche:** `src/features/runs/` (Liste, Zeile, Einzelheiten, Verlauf, Löschen), Reiter in `milestone-page.tsx`, Rückfrage in `milestone-dialogs.tsx`.
- **Endpunkte Oberfläche:** `GET /api/milestones/[id]/runs?name=…` (Verlauf), `DELETE /api/runs/[runId]`.

### Abweichungen und Ergänzungen
- **MCP-Felder von `record_run`:** `name`, `key`, `passed`, `failed`, `skipped`, `aborted`, `abortMessage`, `ranAt`, `durationSeconds`, `version`, `logUrl`, `failures[{name, message}]`, `passedTests[{name, message?}]`, `skippedTests[{name, message?}]`. Bei einem abgebrochenen Lauf sind die Zahlen freiwillig (Vorgabe 0).
- **Ergebnis in MCP-Antworten:** `passed`, `failed` oder `did-not-finish`, dazu `resultLabel` wie in der Oberfläche.
- **Abschluss per MCP:** `counts` enthält zusätzlich `failedRuns`, die Antwort eine Liste `failedRuns` mit Name, Ergebnis und Zahl der Fehler. `list_milestones` nennt je Meilenstein `runs` und `failedRuns`.
- **Veraltete Bestätigung (EC-6):** Eine Bestätigung, deren Zahlen oder Stand nicht mehr passen, schließt nie ab, auch wenn inzwischen keine Rückfrage mehr nötig wäre. Die Rückfrage zeigt dann den neuen Stand.
- **Abschluss in der Oberfläche:** Die Rückfrage nennt die Fallzahlen nur, wenn Fälle offen oder fehlgeschlagen sind, und listet darunter die fehlgeschlagenen Läufe. Die Bestätigung schickt zusätzlich `failedRuns` und den Stand der Läufe (`runsStamp`).
- **Verlauf:** Der Knopf „History" zeigt die Zahl älterer Läufe und ist ohne ältere Läufe deaktiviert. Ältere Läufe lassen sich dort einzeln aufklappen und löschen.
- **Zeilen bleiben über den Namen aufgeklappt:** Kommt ein neuer Lauf desselben Namens, bleibt die Zeile nach dem Neuladen offen.
