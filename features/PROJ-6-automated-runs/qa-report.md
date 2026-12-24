# QA-Bericht: PROJ-6 Automated Runs (#8)

**Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md)
**Getestet am:** 2026-12-24 · **Commit:** siehe Pull Request (Stand nach den Korrekturen)

## Ergebnis
**Produktionsreif:** Ja
- Akzeptanzkriterien: 17 von 17 bestanden (AC-17 über Tests mit echter Datenbankdatei, kein Neustart des laufenden Servers)
- Randfälle: 8 von 8 bestanden, EC-6 nach Korrektur
- Bugs: Critical 0 · High 0 · Medium 1 · Low 3, alle behoben

Geprüft hat ein frischer Kontext, der den Bau nicht kannte. Er hat echte MCP-Aufrufe an den laufenden Entwicklungsserver geschickt, die Oberfläche in Chromium bei 1280 px und 375 px bedient und Angriffe über Texte, fremde Herkunft und Projektgrenzen versucht. Die Befunde wurden behoben und mit Tests abgesichert.

## Akzeptanzkriterien
- ✅ AC-1: Minimaler und voller Lauf werden gespeichert. Ohne Zeitpunkt gilt die Eingangszeit, Zeitzonen werden umgerechnet. Grenzen: Name 80/81, Kennung 100/101 Zeichen. Leere Angaben und ungültige Zahlen werden mit Grund abgelehnt.
- ✅ AC-2: Zu wenige oder zu viele Fehlereinträge, fehlende oder leere Meldung, fehlender Name: abgelehnt mit Grund, nichts gespeichert.
- ✅ AC-3: 250 Fehler mit 100 Einträgen werden gespeichert, die Anzeige nennt „100 of 250 failures shown“. 99 Einträge werden abgelehnt.
- ✅ AC-4: Einzeln angegebene bestandene und übersprungene Tests erscheinen beim Lesen und in der Oberfläche („Passed tests (1)“).
- ✅ AC-5: Gleiche Kennung mit gleichem Namen (auch „ E2E “ statt „e2e“) ersetzt den Lauf samt Einzelheiten. Mit anderem Namen wird abgelehnt, die Meldung nennt den vorhandenen Lauf.
- ✅ AC-6: „Did not finish“ samt Meldung, zählt überall als fehlgeschlagen. Ohne Meldung oder als nicht abgebrochener Lauf ohne Tests: abgelehnt.
- ✅ AC-7: Die manuellen Fälle sind vor und nach dem Eintragen identisch, der Fortschrittsbalken bleibt gleich.
- ✅ AC-8: Eine Zeile je Name mit Ergebnis, Zahlen, Zeitpunkt, Dauer und Version. Fehlgeschlagene oben, sonst alphabetisch.
- ✅ AC-9: Aufgeklappt erscheinen die fehlgeschlagenen Tests mit Meldung und der Link zum Protokoll.
- ✅ AC-10: „History“ zeigt ältere Läufe, der neueste zuerst, jeweils aufklappbar. Ohne ältere Läufe ist der Knopf deaktiviert.
- ✅ AC-11: Der Reiter zeigt „Automated · 3 failed“. Ist der neueste Lauf bestanden, verschwindet der Hinweis.
- ✅ AC-12: „No automated runs yet.“ mit Hinweis und Link auf „Connect“ der Projektseite.
- ✅ AC-13: Die Rückfrage nennt fehlgeschlagene Läufe in der Oberfläche und per MCP, auch ohne offene Fälle. Ohne fehlgeschlagene Läufe kein zusätzlicher Hinweis, ohne jeden Grund wird direkt abgeschlossen.
- ✅ AC-14: Neuester Lauf je Name, wahlweise mit Verlauf und Einzelheiten, Filter nach Name. 55 Namen kommen in Abschnitten (20/20/15) mit `hasMore` und `nextOffset`.
- ✅ AC-15: Löschen in der Oberfläche nach Rückfrage und per MCP in zwei Schritten. Keine verwaisten Einzelheiten.
- ✅ AC-16: Eintragen, Ersetzen und Löschen in abgeschlossenem Meilenstein abgelehnt, Lesen geht. Die Oberfläche bietet dort kein „Delete“.
- ✅ AC-17: Läufe liegen in der Datenbankdatei (Migration 4, additiv). Ein Test schließt die Datei, öffnet sie neu und findet den Lauf mit Einzelheiten.

## Edge Cases
- ✅ EC-1: 30 gleichzeitige gleiche Aufrufe ergeben genau einen Eintrag.
- ✅ EC-2: Ein später eintreffender älterer Lauf landet im Verlauf; bei gleichem Zeitpunkt zählt der zuletzt eingetragene.
- ✅ EC-3: Über 5.000 Zeichen wird gekürzt und gekennzeichnet („Message shortened to 5,000 characters.“), auch bei Emoji.
- ✅ EC-4: „Unit“, „  unit  “ und „UNIT“ sind eine Zeile.
- ✅ EC-5: HTML, Skripte und `javascript:`/`data:`-Adressen erscheinen als reiner Text, verlinkt sind nur http(s)-Adressen. Keine eingeschleusten Elemente, keine Konsolenfehler.
- ✅ EC-6: Ein neuer Lauf während offener Rückfrage verhindert den Abschluss und die Rückfrage zeigt den neuen Stand, in der Oberfläche und per MCP (nach Korrektur B-1).
- ✅ EC-7: Nach Löschen des neuesten Laufs rückt der nächstältere nach, Reiter und Zeile stimmen.
- ✅ EC-8: Mehr als 5 Minuten in der Zukunft, ungültige Daten (30. Februar, ohne Zeitzone, Stunde 25): abgelehnt mit Grund.

## Bugs
- **B-1 (Medium, behoben):** Rückfrage offen, dann kam ein *bestandener* Lauf, der alle Fehlschläge behob. „Complete anyway“ schloss ab, ohne den neuen Stand zu zeigen (Oberfläche und MCP). Ursache: Die Stand-Prüfung griff nur, solange noch eine Bestätigung nötig war. Jetzt schließt eine veraltete Bestätigung nie ab; die Rückfrage zeigt den neuen Stand. Test: `runs.api.test.ts` „a passing run arriving while the question is open…“.
- **B-2 (Low, behoben):** MCP-Meldung beim Abschließen ohne Verb, wenn nur Läufe fehlschlugen. Jetzt: „Milestone “v1” has failed automated runs: …“.
- **B-3 (Low, behoben):** Bei mehr als 100 Fehlern wurden Einträge ab dem 101. nicht geprüft. Jetzt wird jeder Eintrag geprüft, gespeichert werden die ersten 100.
- **B-4 (Low, behoben):** Nach abgelehntem Abschluss zeigte die Seite hinter der Rückfrage bis zum Neuladen den alten Stand. Die Seite lädt jetzt mit.

## Sicherheit
- Projektgrenzen: Ein Projekt kann Läufe eines anderen weder lesen noch löschen.
- Fremde Herkunft: `DELETE /api/runs/<id>` lehnt fremde Origin, `cross-site` und fremden Host mit 403 ab, andere Formate mit 415. MCP-Zugang wie in PROJ-5.
- SQL: alle Abfragen parametrisiert, Angriffstexte werden als Text gespeichert.
- XSS: siehe EC-5.
- Der Leseendpunkt für den Verlauf prüft den Host nicht, wie alle bestehenden Leseendpunkte und Seiten (ohne Anmeldung, ADR-003). Kein neues Risiko; `design.md` wurde entsprechend präzisiert.

## Hinweise
- Ein Lauf, in dem alle Tests übersprungen wurden, gilt als „Passed“ (Annahme im Decision Log von `design.md`; die Spec nennt nur bestanden, fehlgeschlagen und abgebrochen).
- Vorbestehend und nicht durch PROJ-6 berührt: Der E2E-Test PROJ-1 AC-13 (Design-System-Seite) schlug in dieser Umgebung wiederholt fehl. Seite und Komponenten sind gegenüber dem Standard-Branch unverändert.

## Automatisierte Tests
- Unit/Integration (Vitest): 34 Dateien, 330 Tests grün. Neu: `runs.rules.test.ts`, `runs-store.test.ts`, `runs.api.test.ts`, `runs.test.tsx`.
- E2E (Playwright, Chromium): `tests/proj-6-automated-runs.spec.ts` 4 Tests grün; PROJ-2 und PROJ-5 als Regression grün.
