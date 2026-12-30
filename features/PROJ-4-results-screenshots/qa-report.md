# QA-Bericht: PROJ-4 Results & Screenshots (#6)

**Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md)
**Getestet am:** 2026-12-24 · **Commit:** `e590a40`

## Ergebnis
**Produktionsreif:** Ja
- Akzeptanzkriterien: 20 von 20 bestanden (Herkunft „MCP“ in AC-11 erst mit PROJ-5 prüfbar)
- Randfälle: 9 von 9 bestanden (EC-9 über automatischen Test, nicht mit echter voller Platte)
- Bugs: Critical 0 · High 0 · Medium 1 · Low 2, alle behoben

Geprüft wurde in einem frischen Kontext, der den Bau nicht kannte, gegen den Produktionsbuild: Oberfläche bei 1440 px und 375 px (Chromium), zwei Browserfenster gleichzeitig und die Schnittstelle direkt.

## Akzeptanzkriterien
- ✅ AC-1: Ein Klick setzt den Status sofort in der Zeile, Fortschritt ändert sich ohne Neuladen.
- ✅ AC-2: Derselbe Status erneut setzt den Fall auf „Open“.
- ✅ AC-3: „Undo“ stellt Status, Kommentar und beide Bilder wieder her und verschwindet danach; nach dem Neuladen ist es weg.
- ✅ AC-4: Nach „Failed“ klappt die Zeile auf, der Cursor steht im Kommentar; bei Passed und Skipped bleibt die Zeile, wie sie war.
- ✅ AC-5: Kommentar wird nach 0,8 s gespeichert, „Saved“ erscheint; 5.000 Zeichen (auch Emoji) gehen, 5.001 nicht.
- ✅ AC-6: „Add a comment so the failure can be fixed“ an der Zeile und im Kommentarbereich.
- ✅ AC-7: Eingefügte PNG, JPEG und WebP werden gespeichert und als Vorschau gezeigt; Text landet im Kommentar.
- ✅ AC-8: 10 Bilder je Bewertung, das 11. wird abgelehnt; genau 10 MB geht, mehr nicht.
- ✅ AC-9: Zu groß, falsches Format, zu viele, beschädigt und leer werden mit Grund abgelehnt, nichts wird gespeichert.
- ✅ AC-10: Vorschau öffnet das Bild groß, Escape schließt.
- ✅ AC-11: Verlauf neueste zuerst mit Status, Zeitpunkt, Herkunft („Rated individually“, „Pass open cases“, „Changed since last result“, „Restored by Undo“), Kommentar und Bildern.
- ✅ AC-12: Eine neue Bewertung beginnt ohne Kommentar und Bilder, die frühere steht im Verlauf.
- ✅ AC-13: Gelöschtes Bild (nach Rückfrage) ist überall weg, die alte Adresse antwortet 404, die Datei ist entfernt; ebenso nach dem Löschen von Fall, Meilenstein und Projekt.
- ✅ AC-14: Rückfrage nennt Anzahl und Titel, Tests und Tasks getrennt; Failed und Skipped bleiben.
- ✅ AC-15: „Passed via Pass open cases · Datum“ an der Zeile, auch nach dem Neuladen.
- ✅ AC-16: Balken und Zahlen im Meilenstein sofort, Startseite und Navigation beim nächsten Öffnen.
- ✅ AC-17: Filter All, Open, Failed, Skipped, Passed mit Anzahl, voreingestellt All.
- ✅ AC-18: Geänderte Anleitung setzt einen bewerteten Fall auf „Open“ mit „Changed since last result“; mit „Keep result“ und bei reiner Titeländerung bleibt das Ergebnis; Verschieben nimmt Verlauf und Bilder mit; Löschen entfernt sie.
- ✅ AC-19: Im abgeschlossenen Meilenstein ist alles lesbar; Bewerten, Undo, Kommentar, Bild hochladen und löschen, „Pass open cases“ werden auch bei direkten Anfragen abgelehnt (409).
- ✅ AC-20: Nach Neustart von Entwicklungs- und Produktionsserver sind Bewertungen, Kommentare, Verlauf und Bilder vorhanden. Die Datenbank wird beim Start um eine Versionsstufe erweitert, bestehende Daten bleiben (automatische Tests auf frischer Datenbank).
- ✅ PROJ-2 AC-9: Die Rückfrage beim Abschließen nennt jetzt echte Zahlen für offene und fehlgeschlagene Fälle.

## Edge Cases
- ✅ EC-1: Scheitert das Speichern, zeigt die Zeile den alten Status mit Meldung und „Try again“.
- ✅ EC-2: Text bleibt stehen, „Not saved“ mit „Try again“; Verlassen der Seite fragt nach.
- ✅ EC-3: Zwei Fenster: beide Bewertungen im Verlauf, die letzte zählt; Undo im ersten Fenster wird mit Grund abgelehnt.
- ✅ EC-4: Zwei Fenster ändern denselben Kommentar: das zweite zeigt beide Texte mit „Keep mine“ / „Use theirs“.
- ✅ EC-5: Ein während der Rückfrage bewerteter Fall bleibt unverändert und wird genannt; neu angelegte Fälle bleiben offen.
- ✅ EC-6: Unter „Open“ bleibt ein bewerteter Fall sichtbar, bis der Filter neu gewählt wird.
- ✅ EC-7: Text, HTML und SVG mit Bildangabe, abgeschnittene Bilder und PNG mit angehängten Daten werden abgelehnt; Bilder werden nur mit erkanntem Format, `nosniff` und einer Sicherheitsrichtlinie ohne jede Ausführung ausgeliefert.
- ✅ EC-8: Ein Bild, das noch lädt, während der Status wechselt, gehört zur Bewertung, bei der es eingefügt wurde.
- ✅ EC-9: Volle Platte ergibt „The server has no storage space left“, keine halbe Datei, nichts anderes ändert sich (automatischer Test mit simuliertem Fehler).

## Bugs
- **B-1 (Medium, behoben):** Die Sicherheitsrichtlinie der Bildauslieferung (`default-src 'none'; sandbox`) wurde von der allgemeinen Richtlinie der Anwendung überschrieben. · Behoben in `next.config.ts` mit einem eigenen Eintrag für Bildadressen; am ausgelieferten Bild geprüft.
- **B-2 (Low, behoben):** Der Kommentar einer früheren Bewertung ließ sich per direkter Anfrage noch ändern (Datenmodell-Regel 1). · Jetzt nur an der aktuellen Bewertung; Bilder dürfen laut EC-8 weiter nachträglich ankommen.
- **B-3 (Low, behoben):** Ein PNG mit angehängten Daten nach dem Endmarker wurde angenommen. · Jetzt als beschädigt abgelehnt.

## Sicherheit
- Texte werden nie als HTML ausgegeben; `<img onerror>`, `<script>` und `javascript:`-Links bleiben Text, nur http(s) wird verlinkt.
- Schreibzugriffe fremder Seiten (fremder Origin, `cross-site`, `Origin: null`, fremder Host) ergeben 403. Uploads nur als PNG, JPEG oder WebP; Formular-Typen ergeben 415.
- Bildadressen bestehen aus einer zufälligen 32-stelligen Kennung; Pfadangriffe ergeben 404. Bilder werden nicht zwischengespeichert.
- Keine Anmeldung in dieser Version (ADR-003); Zugriffsschutz entfällt bewusst.

## Automatisierte Tests
- Unit/Integration (Vitest): Regeln (`results.rules.test.ts`), Datenzugriff (`results-store.test.ts`), Schnittstelle (`results.api.test.ts`), Herkunftsprüfung, Oberfläche (`results.test.tsx`); insgesamt 233 Tests grün.
- E2E (Playwright, `tests/proj-4-results-screenshots.spec.ts`): Bewerten/Undo, Fehler mit Kommentar und Bild, falsches Format, „Pass open cases“ und Filter, Schreibschutz. Alle 23 E2E-Tests von PROJ-1 bis PROJ-4 grün gegen den Produktionsbuild.
- Hinweis: Im Entwicklungsmodus schlägt der PROJ-1-Test „AC-13: the case title toggles its details“ teils fehl, weil er vor der Hydrierung klickt; gegen den Produktionsbuild und einzeln läuft er grün.

## Screenshots
![Meilenstein mit Bewertungen, Filter, Hinweisen und Fortschritt (1440 px)](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-6/1798116271-proj-4-milestone-1440.png?raw=true)
![Dieselbe Seite bei 375 px](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-6/1798116273-proj-4-milestone-375.png?raw=true)
![Aufgeklappter Fall mit Kommentar und Bild](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-6/1798116279-proj-4-expanded-1280.png?raw=true)
![Verlauf eines Falls](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-6/1798116281-proj-4-history-1280.png?raw=true)
![Rückfrage Pass open cases](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-6/1798116282-proj-4-pass-1280.png?raw=true)

## Nachtrag 2026-12-30: Zuklappen und Auswahl bewerten
Geprüft in einem frischen Kontext gegen den Produktionsbuild (Chromium, 1280 px und 375 px, zwei Fenster, Schnittstelle direkt).
- ✅ AC-4 (geändert): Passed und Skipped klappen zu, Failed klappt auf, Zurücksetzen auf „Open“ ändert nichts.
- ✅ AC-21, AC-22, AC-23, EC-10: Rückfrage, nur angehakte und sichtbare Fälle, Verlauf bleibt, zwischenzeitlich geänderte Fälle werden genannt.
- ✅ EC-11: Kommentar direkt vor dem Bewerten bleibt erhalten; ohne Verbindung bleibt der Status unverändert und der Text stehen (nach Behebung von B-4 im Hauptkontext geprüft).
- ✅ Regression: AC-1 bis AC-3, AC-14, AC-15, AC-19, EC-1, EC-5, EC-6, „Move“ und „Delete“ aus PROJ-3.
- **B-4 (Medium, behoben):** Ein noch nicht gespeicherter Kommentar ging beim erneuten Bewerten ohne Meldung verloren. · Er wird jetzt zuerst gespeichert, sonst wird nicht bewertet (EC-11).
- **B-5 (Low, behoben):** Nach dem gemeinsamen Bewerten ging der Tastaturfokus verloren. · Er liegt jetzt auf der Meldung. Bei „Move“ und „Delete“ besteht das ältere Verhalten weiter (offen, Low).
- **B-6 (Low, behoben):** Gemeinsam auf Failed gesetzte Fälle waren in der Zeile erst nach einem Kommentar erkennbar.
- Automatisierte Tests: 423 Unit-/Integrationstests und 31 E2E-Tests (Chromium) grün. Der Fokustest aus PROJ-1 kennt jetzt die eigene Rahmenfarbe der Navigation (`sidebar-ring`).
- Nicht geprüft: Safari und Firefox, echte Mobilgeräte, Screenreader.
