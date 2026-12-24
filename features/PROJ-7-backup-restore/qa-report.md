# QA-Bericht: PROJ-7 Backup & Restore (#10)

**Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md)
**Getestet am:** 2026-12-24 · **Commit:** siehe Pull Request (Stand nach den Korrekturen)

## Ergebnis
**Produktionsreif:** Ja
- Akzeptanzkriterien: 17 von 17 bestanden (AC-1 03:00 Uhr über Regel- und Ablauftests, nicht in Echtzeit)
- Randfälle: 9 von 9 bestanden
- Bugs: Critical 1 · High 1 · Medium 1 · Low 4. Behoben: Critical, High, Medium und 3 Low. Offen: 1 Low (B-5)

Geprüft hat ein frischer Kontext, der den Bau nicht kannte: Codelektüre, eigene Probe-Skripte gegen den echten Code, Angriffe auf Pfade, Herkunft und Sperre. Zusätzlich lief der Ablauf im Produktions-Build in Chromium bei 1280 px und 375 px: Hinweis ohne Sicherung, „Back up now“, Liste, Übersicht, Bestätigung, Wiederherstellen, Download. Die automatische Nachhol-Sicherung beim Start entstand im laufenden Server nach etwa einer Minute.

## Akzeptanzkriterien
- ✅ AC-1: Zeitgeber prüft jede Minute; fällig ab 03:00 Uhr Serverzeit, bis eine tägliche Sicherung für diesen Zeitpunkt existiert. Eine Datei mit Datenbank und Bildern, Schreiben bleibt währenddessen möglich.
- ✅ AC-2: Ohne Sicherung oder bei einer älter als 24 Stunden wird nach dem Start innerhalb von etwa einer Minute gesichert (im laufenden Server beobachtet). Ohne Projekte wird nicht gesichert.
- ✅ AC-3: „Backing up…“ während des Laufs, danach „Backup created and checked“ oder der Grund.
- ✅ AC-4: Datei wird unter Zwischennamen geschrieben, vollständig geprüft (Datenbankprüfung, Angaben, jedes Bild) und erst dann umbenannt.
- ✅ AC-5: 7 tägliche plus die erste tägliche der 4 neuesten Kalenderwochen bleiben (Test über 40 Tage).
- ✅ AC-6: Je 5 Sicherungen „Manual“ und „Before restore“ bleiben.
- ✅ AC-7: `RUNBOOK_BACKUP_DIR` legt den Ordner fest; ohne Angabe `backups` im Datenordner mit Hinweis auf der Seite. Ein festgelegter, fehlender Ordner wird nicht angelegt, sondern als Fehlschlag gemeldet.
- ✅ AC-8: Link „Backups“ unten in der Navigation; Datum, Art, Größe, neueste zuerst.
- ✅ AC-9: „No backups yet“ mit „Back up now“.
- ✅ AC-10: Download liefert die Datei byte-gleich als Anhang.
- ✅ AC-11: Hinweis mit Grund und Link nach Fehlschlag oder ohne Sicherung seit 48 Stunden; verschwindet nach der nächsten gelungenen Sicherung. Er erscheint beim Öffnen bzw. Neuladen einer Seite.
- ✅ AC-12: Zeitpunkt, Projekte, Fälle und Bilder je „In backup“ und „Current“, Hinweis auf das Ersetzen.
- ✅ AC-13: Der Knopf wird erst bei genau `RESTORE` aktiv; der Server verlangt es ebenfalls.
- ✅ AC-14: Vor dem Ersetzen entsteht eine Sicherung „Before restore“. Scheitert sie, bleibt alles, die Meldung nennt den Grund.
- ✅ AC-15: Daten und Bilder entsprechen danach der Sicherung, die Liste der Sicherungen bleibt.
- ✅ AC-16: Dateien im Ordner werden bei jedem Aufruf gelesen und sind wiederherstellbar; ein leeres neues Runbook verdrängt sie nicht durch tägliche Sicherungen.
- ✅ AC-17: Sichern und Wiederherstellen nur mit JSON, gleicher Herkunft und lokalem Hostnamen. Download und Übersicht werden bei fremder Herkunft oder fremdem Hostnamen abgelehnt (nach Korrektur B-2).

## Edge Cases
- ✅ EC-1: Beschädigte, abgeschnittene oder strukturell unpassende Dateien stehen als „Unusable“ mit Grund da und lassen sich nicht wiederherstellen (nach Korrektur B-3).
- ✅ EC-2: Abbruch vor der Markierung → alter Stand; nach der Markierung → der Austausch wird beim Start zu Ende geführt. Simuliert an mehreren Stellen.
- ✅ EC-3: Änderungen aus Oberfläche (423) und MCP werden mit „Restore in progress“ abgelehnt, Lesen geht weiter. Die Datenbank ist während des Wiederherstellens zusätzlich auf „nur lesen“ gestellt.
- ✅ EC-4: Zweiter Auslöser erhält „A backup is already running.“ bzw. „Restore in progress.“; eine blockierte tägliche Sicherung wird bei der nächsten Prüfung nachgeholt.
- ✅ EC-5: Fehlender, schreibgeschützter oder voller Ordner: Fehlschlag mit passendem Grund, keine halbe Datei, ältere bleiben.
- ✅ EC-6: Sicherung einer älteren Version wird angepasst (Test mit Version 3), eine neuere abgelehnt mit Begründung.
- ✅ EC-7: Fremde Dateien und Ordner im Sicherungsordner bleiben unberührt (nach Korrektur B-4).
- ✅ EC-8: Momentaufnahme der Datenbank; während der Sicherung gelöschte Bilddateien bleiben bis zum Ende liegen. Schon vorher fehlende Bilder werden aus der Sicherung entfernt.
- ✅ EC-9: Dateinamen in der Adresse nur nach festem Muster; Bildnamen müssen 32 Hex-Zeichen sein, sonst „Unusable“. Nichts wird außerhalb des Datenordners geschrieben.

## Bugs
- **B-1 (Critical, behoben):** Die Sicherung „Before restore“ räumte auf und konnte dabei genau die gewählte Sicherung löschen (bei 5 vorhandenen „Before restore“ oder vielen importierten täglichen). Schritte: 5 Wiederherstellungen, dann die älteste „Before restore“ wiederherstellen. Erwartet: Wiederherstellen. Tatsächlich: Fehler, Datei gelöscht. Fix: Die gewählte Sicherung ist beim Aufräumen geschützt; Test ergänzt.
- **B-2 (High, behoben):** Ein von der Seite selbst gesetzter `X-Forwarded-Host` mit lokalem Namen ließ den Leseschutz bei DNS-Rebinding durch. Fix: Alle genannten Hostnamen (Host und X-Forwarded-Host) müssen lokal sein; gilt auch für Änderungen. Test ergänzt.
- **B-3 (Medium, behoben):** Eine Datei mit passenden Angaben, aber unvollständigen Tabellen galt als brauchbar und hätte Runbook nach dem Wiederherstellen unbenutzbar gemacht. Fix: Tabellen und Spalten werden mit dem Stand der jeweiligen Version verglichen. Test ergänzt.
- **B-4 (Low, behoben):** Ein Ordner mit Sicherungsnamen im Sicherungsordner ließ das Aufräumen scheitern. Fix: Nur Dateien zählen. Test ergänzt.
- **B-5 (Low, offen):** Eine Änderung, die die Prüfung am Endpunkt kurz vor Beginn des Wiederherstellens passiert hat, endet mit einem allgemeinen Fehler statt „Restore in progress“. Die Daten bleiben unverändert; nur die Meldung ist ungenau. Nur durch einen Wettlauf auszulösen.
- **B-6 (Low, behoben):** Ein schreibgeschützter Ordner wurde als „nicht erreichbar“ gemeldet. Fix: Vorab-Prüfung der Schreibrechte.
- **B-7 (Low, behoben):** Eine Journal-Restdatei eines abgebrochenen Sicherns wurde nicht aufgeräumt. Fix: Muster ergänzt, Test ergänzt.

## Sicherheit
- Fremde Webseiten: Änderungen verlangen JSON, gleiche Herkunft und lokalen Hostnamen; lesende Endpunkte für Sicherungen lehnen fremde Herkunft (`Sec-Fetch-Site`) und fremde Hostnamen ab und tragen `Cross-Origin-Resource-Policy: same-origin`.
- Pfade: Kein Pfad aus einer Sicherungsdatei wird zum Schreiben benutzt.
- Hinweis außerhalb dieses Features: Ohne Anmeldung (ADR-003) sind die übrigen lesenden Seiten früherer Features bei DNS-Rebinding weiterhin lesbar. Das ist vorbestehend und gehört zu PROJ-8.

## Automatisierte Tests
- Unit/Integration: `src/lib/backups.rules.test.ts`, `src/lib/server/backups.test.ts` (echte Dateien und Datenbank), `src/app/api/backups.api.test.ts`, `src/features/backups/backups.test.tsx`, Ergänzung in `src/lib/same-origin.rules.test.ts`. Gesamt: 381 Tests grün.
- E2E: Ablauf im Produktions-Build mit Chromium per Skript, nicht als dauerhafte Playwright-Spezifikation im Repository.

## Screenshots
Siehe Pull Request.
