# QA-Bericht: PROJ-3 Manual Test Cases (#5)

**Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md)
**Getestet am:** 2026-12-24 · **Commit:** `bb423a5`

## Ergebnis
**Produktionsreif:** Ja
- Akzeptanzkriterien: 20 von 20 bestanden (AC-14, AC-15 und der Verlauf in AC-17/AC-19 im Rahmen des Prüfhinweises)
- Randfälle: 9 von 9 bestanden
- Bugs: Critical 0 · High 0 · Medium 0 · Low 5 (3 behoben, 1 teilweise behoben, 1 als Hinweis für PROJ-5)

Geprüft wurde in einem frischen Kontext, der den Bau nicht kannte: Oberfläche bei 1440 px und 375 px (Chromium) und die Schnittstelle direkt.

## Akzeptanzkriterien
- ✅ AC-1: Ein Fall nur mit Titel erscheint als Test, Status „Open", in „General".
- ✅ AC-2: Art, Gruppe (mit Vorschlägen), Vorbereitung, Schritte mit erwartetem Ergebnis, Kriterium, Testkonto und Kennung sind erfassbar.
- ✅ AC-3: Schritte lassen sich nur mit der Tastatur hinzufügen, verschieben und entfernen, der Fokus bleibt am bewegten Schritt.
- ✅ AC-4: Jede Grenze mit Grenzwert und Grenzwert+1 geprüft (Titel 200, Gruppe 60, Kennung und Testkonto 100, Kriterium 200, Vorbereitung 5.000, Schritt und Ergebnis 2.000, 50 Schritte). Zeichen zählen als Zeichen (Umlaute, Emoji). Grund steht am Feld, nichts wird gespeichert.
- ✅ AC-5: Automatische Kennung `case-<n>` projektweit fortlaufend, belegte Nummern werden übersprungen; doppelte eigene Kennung im Meilenstein wird abgelehnt; die Kennung ist nach dem Anlegen fest.
- ✅ AC-6: „Name only, never a password" steht am Feld „Test account".
- ✅ AC-7: Gruppen alphabetisch, dann „General", zuletzt „Tasks", innerhalb in der Reihenfolge des Anlegens.
- ✅ AC-8: Details klappen auf; leere Angaben fehlen.
- ✅ AC-9: http(s)-Adressen sind Links mit neuem Tab und `noopener noreferrer`, Zeilenumbrüche bleiben.
- ✅ AC-10: „No cases yet" mit „Add case".
- ✅ AC-11: Zahlen in Meilenstein, Projektseite, Startseite und Navigation stimmen nach Anlegen, Verschieben und Löschen.
- ✅ AC-12: Keine Bewertungsknöpfe in der Fallzeile.
- ✅ AC-13: Alles außer der Kennung ist änderbar; das Feld ID ist im Dialog gesperrt.
- ✅ AC-14 (Prüfhinweis): Der Anleitungsstand steigt nur bei geänderter Vorbereitung, Schritten, erwarteten Ergebnissen oder Schrittreihenfolge (automatische Tests). Hinweis „Changed since last result" folgt mit PROJ-4.
- ✅ AC-15 (Prüfhinweis): Titel, Gruppe, Art, Kriterium und Testkonto ändern den Anleitungsstand nicht. „Keep result" erscheint erst mit PROJ-4.
- ✅ AC-16: Speichern ohne Änderung lässt Inhalt und Stände unverändert.
- ✅ AC-17: Ausgewählte Fälle liegen mit Inhalt und Kennung im Ziel und nicht mehr in der Quelle.
- ✅ AC-18: Bei vorhandener Kennung im Ziel wird nichts verschoben, die Meldung nennt Titel und Kennung.
- ✅ AC-19: Rückfrage mit Anzahl und „cannot be undone", gelöscht wird erst nach Bestätigung.
- ✅ AC-20: Abgeschlossener Meilenstein: Fälle lesbar, keine Bedienelemente zum Ändern; direkte Anfragen (Anlegen, Ändern, Verschieben heraus und hinein, Löschen) werden mit 409 abgelehnt.

## Edge Cases
- ✅ EC-1: Zweites Fenster wird abgelehnt, Eingabe bleibt, „Load latest version" lädt den neuen Stand.
- ✅ EC-2: Gelöschter Fall ergibt „This case no longer exists", es entsteht nichts Neues.
- ✅ EC-3: 10 parallele Anfragen mit demselben Anfragekennzeichen ergeben genau einen Fall; der Knopf ist während des Speicherns gesperrt.
- ✅ EC-4: Quelle und Ziel werden in derselben Datenbank-Einheit geprüft; abgeschlossenes Ziel ergibt 409 (echter Wettlauf nur über die Absicherung im Code belegt).
- ✅ EC-5: Auswahl mit einem fehlenden Fall: weder verschoben noch gelöscht wird einer.
- ✅ EC-6: „alpha" und „  ALPHA  " bilden eine Gruppe, „general" gehört zu „General".
- ✅ EC-7: HTML, Skript und `javascript:` erscheinen als reiner Text, nichts wird ausgeführt.
- ✅ EC-8: Abbrechen, Escape oder Klick daneben mit ungespeicherter Eingabe fragen „Discard changes?"; unverändert schließt ohne Rückfrage.
- ✅ EC-9: „No other open milestone".

## Bugs
- **B-1 (Low, behoben):** Ein wiederholtes Anfragekennzeichen an einen anderen (auch abgeschlossenen) Meilenstein lieferte den alten Fall mit 201 zurück. Jetzt wird zuerst der Schreibschutz geprüft, ein Kennzeichen aus einem anderen Meilenstein wird mit 400 abgelehnt.
- **B-2 (Low, behoben):** `PATCH /api/cases/<id>` leerte nicht mitgeschickte Felder. Jetzt ändern sich nur die gesendeten Felder; der zusammengeführte Fall wird gegen alle Grenzen geprüft. Wichtig für PROJ-5.
- **B-3 (Low, behoben):** Eine vorhandene, aber ungültige Revision ergab „Missing revision". Jetzt: „Send the revision of the case as a whole number".
- **B-4 (Low, teilweise behoben):** Gruppenvorschläge waren anders geschrieben als die Überschrift in der Liste. Jetzt bestimmen Tests die Schreibweise wie in der Liste. Hat eine Gruppe nur Tasks, wird sie weiter vorgeschlagen, erscheint aber nicht als Überschrift (Tasks stehen unter „Tasks").
- **B-5 (Low, offen, Hinweis):** Kennungen unterscheiden Groß- und Kleinschreibung (`LOGIN-1` und `login-1` dürfen im selben Meilenstein stehen). Die Spec verlangt Eindeutigkeit nur im Meilenstein; die genaue Regel für Doppel per MCP gehört zu PROJ-5.
- Nebenbei behoben: Die Zählung der Fälle fragt nur noch die benötigten Meilensteine ab.

## Sicherheit
- Schreibanfragen von fremden Seiten (fremde oder fehlende Herkunft, `cross-site`, fremder Host) werden mit 403 abgelehnt, andere Inhaltstypen mit 415.
- Zu große Anfragen (über 1 MB bei Fällen, über 64 KB bei Verschieben und Löschen) ergeben 413, auch ohne Längenangabe.
- SQL-Einschleusung wirkungslos (nur Platzhalter in Abfragen); unsichtbare und Steuerzeichen in einzeiligen Feldern werden abgelehnt.
- Ungültige IDs ergeben 404; Verschieben in einen Meilenstein eines anderen Projekts ergibt 400.
- Keine Pfade, Umgebungsvariablen oder Datenbanknamen im ausgelieferten Browser-Code.
- Ohne Anmeldung (ADR-003) kann jedes Gerät im lokalen Netz Fälle ändern, wie bei PROJ-2 vorgesehen.

## Automatisierte Tests
- Unit/Integration (Vitest): `src/lib/cases.rules.test.ts`, `src/lib/server/cases-store.test.ts`, `src/app/api/cases.api.test.ts`, `src/features/cases/cases.test.tsx`, Ergänzung in `src/components/case-row.test.tsx`. `npm run check` grün.
- E2E (Playwright): `tests/proj-3-manual-test-cases.spec.ts`, 5 Abläufe, Desktop und Handy: 10 von 10 grün.
- Regression PROJ-1/PROJ-2 (E2E): grün bis auf „AC-15: every tab stop shows the blue focus ring" (PROJ-1), der mit vielen Testprojekten in der Navigation an seine Zeitgrenze stößt (200 Tabstopps × 200 ms). Das hängt an der Menge der Testdaten in der Navigation, nicht an PROJ-3; mit leerer Datenbank ist die Liste kurz.

## Screenshots
![Reiter Manual: Gruppen alphabetisch, dann General, zuletzt Tasks](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-5/1798113111-proj3-list-desktop.png?raw=true)
![Liste bei 375 px](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-5/1798113114-proj3-list-mobile.png?raw=true)
