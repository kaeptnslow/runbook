# Design: PROJ-4 Results & Screenshots

**Spec:** [spec.md](spec.md)

## A) Komponenten
```
Meilensteinseite (PROJ-2), Reiter „Manual"
+-- Fortschritt oben (Balken und Zahlen aus PROJ-1, jetzt mit echten Zahlen, AC-16)
+-- Werkzeugleiste
|   +-- Filter: All · Open · Failed · Skipped · Passed, jeweils mit Anzahl, voreingestellt All (AC-17)
|   +-- „Pass open cases" (nur offener Meilenstein, nur wenn es offene Fälle gibt, AC-14)
|   +-- „Add case", Auswahl, „Move", „Delete" (aus PROJ-3)
|   +-- bei angehakten Fällen: „Pass selected", „Fail selected" (AC-21)
+-- Fallzeile (Baustein aus PROJ-1)
|   +-- Status, Titel (klappt auf), Kennzeichen „Task"
|   +-- Hinweis „Changed since last result" (PROJ-3 AC-14) oder „Passed together with others · Datum" (AC-15)
|   +-- „Undo" nach der letzten Statusänderung (AC-3)
|   +-- „Passed", „Failed", „Skipped" (nur offener Meilenstein, AC-1, AC-2)
|   +-- „Try again", wenn das Speichern des Status scheitert (EC-1)
|   +-- Details (aufgeklappt)
|       +-- Anleitung aus PROJ-3
|       +-- Bewertung (nur bei Passed/Failed/Skipped)
|       |   +-- Kommentar mit „Saving…", „Saved", „Not saved" + „Try again" (AC-5, EC-2)
|       |   +-- Hinweis „Add a comment so the failure can be fixed" bei Failed ohne Kommentar (AC-6)
|       |   +-- Konflikt aus zweitem Fenster: beide Texte, „Keep mine" / „Use theirs" (EC-4)
|       |   +-- Bilder: Vorschauen, „Uploading…", Fehlermeldung mit Grund, „Delete" mit Rückfrage
|       |       (AC-7 bis AC-9, AC-13); Einfügen per Zwischenablage, solange der Cursor in der Zeile steht
|       +-- „History" öffnet den Verlauf (AC-11)
+-- abgeschlossener Meilenstein: Status, Kommentar, Bilder und Verlauf nur lesbar (AC-19)

Dialog „Pass open cases": Anzahl, Tests und Tasks getrennt mit Titeln, „Pass n cases" (AC-14)
Dialog „Pass/Fail selected": wie oben, zusätzlich Anzahl der Fälle, die den Status schon haben (AC-21, AC-22)
Dialog „History": alle Bewertungen, neueste zuerst: Status, Zeitpunkt, Herkunft, Kommentar, Bilder
Bildansicht: Bild groß, schließt mit Escape (AC-10)
Dialog „Edit case" (PROJ-3): bei bewerteten Fällen zusätzlich „Keep result" (PROJ-3 AC-15)
```

## B) Datenmodell
**Result** (neue Tabelle, gehört fest zu einem Fall, Verlauf wird nie überschrieben):
- laufende Nummer (bestimmt die Reihenfolge; die höchste Nummer ist der aktuelle Stand, EC-3)
- Fall
- Status: Passed, Failed, Skipped oder Open (auch Zurücksetzen ist ein Eintrag)
- Kommentar (bis 5.000 Zeichen) und sein Änderungsstand (für EC-4)
- Herkunft: einzeln, gesammelt („Pass open cases"), MCP (erst mit PROJ-5) oder „Anleitung geändert"
- Kennzeichen „durch Undo wiederhergestellt"
- Zeitpunkt

**Screenshot** (neue Tabelle, gehört zu einem Fall):
- zufällige, nicht erratbare Kennung (Teil der Bildadresse und Dateiname)
- Format (PNG, JPEG, WebP), Größe, Zeitpunkt
- Zuordnung zu Bewertungen in einer eigenen Verknüpfung mit Reihenfolge. Ein Bild gehört zu der Bewertung, bei der es eingefügt wurde; „Undo" verknüpft die Bilder der wiederhergestellten Bewertung erneut, ohne sie zu kopieren.

- Die Bilddateien liegen im Datenordner unter `screenshots/`, neben der Datenbank.
- Wird ein Fall, Meilenstein oder Projekt gelöscht, verschwinden Bewertungen, Verknüpfungen und Bildeinträge mit; die Dateien werden direkt danach entfernt.
- Verschieben (PROJ-3 AC-17) nimmt Bewertungen und Bilder mit, weil sie am Fall hängen.
- Gespeichert in: derselben SQLite-Datei, als neue Versionsstufe; bestehende Daten bleiben erhalten (AC-20).

## C) Technische Entscheidungen
- **Status = neueste Bewertung:** Der Status eines Falls ist der Status seiner neuesten Bewertung, ohne Bewertung „Open". Zahlen für Fortschritt, Navigation, Startseite und die Rückfrage beim Abschließen (PROJ-2 AC-9) kommen weiter aus der einen Stelle für Meilensteininhalte, die jetzt nach Status zählt (AC-16).
- **Ein Klick speichert (AC-1, AC-2):** Die Zeile zeigt den neuen Status sofort und speichert im Hintergrund; danach lädt die Seite ihre Daten ohne Neuladen nach. Derselbe Status noch einmal bedeutet „Open". Scheitert das Speichern, zeigt die Zeile wieder den alten Status und „Try again" (EC-1).
- **Undo (AC-3):** Es gibt immer nur ein „Undo", an der Zeile der letzten Statusänderung dieser Seite. Es verschwindet bei der nächsten Statusänderung, nach dem Neuladen und nach dem Ausführen. Der Server legt den Stand vor der Änderung (Status, Kommentar, Bilder, Herkunft) als neuen Eintrag an. Hat inzwischen ein anderes Fenster bewertet, lehnt der Server ab und nennt den Grund.
- **Kommentar (AC-5, EC-2, EC-4):** Speichern 0,8 Sekunden nach der letzten Eingabe. Jeder Kommentar gehört zu genau einer Bewertung. Der Änderungsstand verhindert stilles Überschreiben aus einem zweiten Fenster; die Zeile zeigt dann beide Texte. Solange etwas ungespeichert ist, fragt der Browser beim Verlassen nach.
- **Bilder (AC-7 bis AC-9, EC-7 bis EC-9):** Einfügen aus der Zwischenablage, solange der Cursor in der aufgeklappten Zeile steht; Text landet wie gewohnt im Kommentar. Das Bild wird roh (nicht als JSON) an die Bewertung geschickt, bei der es eingefügt wurde (EC-8). Der Server prüft Größe (10 MB), Anzahl (10 je Bewertung) und den Inhalt: Das Format wird an den ersten Bytes erkannt, nicht an Name oder Angabe, und der Aufbau muss vollständig sein (PNG-Kopf und -Ende, JPEG-Anfang und -Ende, WebP-Container mit passender Länge). Alles andere wird mit Grund abgelehnt. Ausgeliefert wird mit dem erkannten Format, `nosniff` und einer Sicherheitsrichtlinie, die jede Ausführung verbietet. Volle Platte: Meldung „The server has no storage space left", angefangene Dateien werden entfernt, nichts anderes ändert sich.
- **Herkunftsprüfung bei Bildern:** Die Prüfung gegen fremde Seiten (PROJ-2 AC-21) gilt unverändert; statt JSON sind für das Hochladen nur PNG-, JPEG- und WebP-Angaben erlaubt. Fremde Formulare können solche Anfragen nicht ohne Vorab-Rückfrage des Browsers schicken.
- **Löschen endgültig (AC-13):** Ein gelöschtes Bild verschwindet aus allen Bewertungen, aus der Datenbank und als Datei; seine Adresse antwortet mit „nicht gefunden". Bilder werden nicht zwischengespeichert (`no-store`). Nach dem Löschen von Fällen, Meilensteinen und Projekten räumt Runbook Dateien ohne Eintrag weg, ebenso beim Start.
- **Anleitung geändert (PROJ-3 AC-14, AC-15, AC-18):** Ändert ein Speichern im Dialog Vorbereitung, Schritte oder erwartete Ergebnisse eines bewerteten Falls und ist „Keep result" nicht angekreuzt, legt der Server einen Eintrag „Open" mit Herkunft „Anleitung geändert" an. Die Zeile zeigt dann „Changed since last result", der frühere Stand bleibt im Verlauf.
- **Pass open cases (AC-14, EC-5):** Die Rückfrage zeigt, was die Seite gerade sieht. Beim Bestätigen schickt sie je Fall den gesehenen Änderungs- und Bewertungsstand. Der Server setzt in einer Einheit nur Fälle, die noch offen, unverändert und im Meilenstein sind, auf „Passed" mit Herkunft „gesammelt". Übersprungene Fälle nennt die Meldung; neue Fälle bleiben offen, weil sie nicht in der Liste standen.
- **Auswahl bewerten (AC-21, AC-22, EC-10):** Eigene Schnittstelle `POST /api/milestones/[id]/rate-selected` mit Status (Passed oder Failed) und je Fall dem gesehenen Stand. Sie teilt sich mit „Pass open cases" die Regel „nur was seit der Rückfrage unverändert ist", nimmt aber auch bewertete Fälle an, außer sie haben den Status schon. Ein „Undo" gibt es dafür nicht.
- **Sichtbare Auswahl (AC-23):** Als angehakt zählt nur, was die Liste gerade zeigt; das gilt auch für „Move" und „Delete".
- **Kommentar vor neuer Bewertung (EC-11):** Nur die aktuelle Bewertung nimmt einen Kommentar an. Offene Kommentarfelder melden sich deshalb bei der Liste an; vor Bewertung, „Undo" und „Pass/Fail selected" speichert sie ungesicherten Text und bricht ab, wenn das scheitert.
- **Filter (AC-17, EC-6):** Läuft in der Seite. Beim Wählen merkt sich die Seite, welche Fälle passten; diese bleiben sichtbar, auch wenn sich ihr Status ändert, bis der Filter neu gewählt oder die Seite neu geladen wird. Die Zahlen an den Filtern folgen sofort dem Status.
- **Schreibschutz (AC-19):** Jede Änderung (Bewerten, Undo, Kommentar, Bild, Löschen, gesammelt bestätigen) prüft in derselben Datenbank-Einheit, dass der Meilenstein offen ist. Die Oberfläche blendet die Bedienelemente im abgeschlossenen Meilenstein aus.
- **Zeitpunkte:** Gespeichert als UTC, angezeigt in der Zeitzone des Browsers.

## D) Abhängigkeiten
- Keine neuen Pakete. Bilder werden nicht umgerechnet; die Prüfung des Aufbaus kommt ohne Bildbibliothek aus.

## E) Backend nötig?
Ja, weil Bewertungen, Verlauf und Bilder dauerhaft gespeichert werden und Schreibschutz, Grenzen, Bildprüfung und Konflikte auf dem Server gelten müssen.

## Decision Log
- **Status aus der neuesten Bewertung berechnet** | **Alternative:** Status zusätzlich am Fall speichern | **Abwägung:** Eine Quelle kann nicht auseinanderlaufen; bei einigen Hundert Fällen ist die Abfrage schnell genug. (2026-12-24)
- **„Anleitung geändert" als eigener Eintrag** | **Alternative:** Stand der Anleitung an jeder Bewertung vergleichen | **Abwägung:** Der Verlauf zeigt, warum ein Fall wieder offen ist, und „Keep result" muss nichts Bestehendes ändern. (2026-12-24)
- **Bilder am Fall, mit Bewertungen verknüpft** | **Alternative:** Bild fest an einer Bewertung, Undo kopiert Dateien | **Abwägung:** Undo stellt Bilder ohne Kopie wieder her; endgültiges Löschen trifft das Bild überall. (2026-12-24)
- **Rohes Hochladen statt JSON** | **Alternative:** Bild als Text kodiert im JSON | **Abwägung:** Ein Drittel weniger Daten und keine Umrechnung; der Schutz vor fremden Seiten bleibt gleich stark. (2026-12-24)
- **Bildprüfung über den Aufbau, ohne Bibliothek** | **Alternative:** Bild vollständig dekodieren | **Abwägung:** Kein neues Paket; Bilder werden nie ausgeführt, sondern nur mit festem Format ausgeliefert. Beschädigte Bilder mit intaktem Rahmen zeigt der Browser als defekt an. (2026-12-24)
- **Nur ein „Undo" je Seite** | **Alternative:** „Undo" an jeder geänderten Zeile | **Abwägung:** „bis zur nächsten Änderung" (AC-3) ist so eindeutig; Undo schützt vor dem letzten Fehlklick. (2026-12-24)
- **Herkunft „gesammelt" für beide Wege** | **Alternative:** eigene Herkunft für die Auswahl | **Abwägung:** Kein Umbau der Datenbank. Die Anzeige heißt deshalb neutral „Rated together" und „Passed together with others", per MCP `rated-together` statt `pass-open-cases`; das gilt auch für frühere Einträge. (2026-12-30)

## Umsetzung
- **Datenhaltung:** dritte Versionsstufe in `src/lib/server/database.ts` (Tabellen `results`, `screenshots`, `result_screenshots`). Alle Regeln in `src/lib/server/results-store.ts`: Bewerten, Undo, Kommentar mit Änderungsstand, Bilder hinzufügen und endgültig löschen, Verlauf, „Pass open cases", Eintrag „Anleitung geändert". `milestone-content.ts` zählt jetzt nach Status, `cases-store.ts` liefert je Fall die neueste Bewertung und kennt „Keep result".
- **Bilddateien:** `src/lib/server/screenshot-files.ts` (Ordner `screenshots/` im Datenordner, Dateiname = zufällige Kennung). Dateien ohne Eintrag werden nach dem Löschen von Fällen, Meilensteinen und Projekten sowie beim Start entfernt.
- **Regeln ohne Ein-/Ausgabe:** `src/lib/results.rules.ts` (Grenzen, Statuswechsel, Bildprüfung am Inhalt, Filter), `src/lib/results.schema.ts` (Anfragen).
- **Schnittstelle:** `POST`/`GET /api/cases/[id]/results`, `POST /api/cases/[id]/undo`, `PATCH /api/results/[id]` (Kommentar), `POST /api/results/[id]/screenshots` (rohes Bild), `GET`/`DELETE /api/screenshots/[token]`, `POST /api/milestones/[id]/pass-open`.
- **Oberfläche:** `src/features/results/` (Kommentar und Bilder, Bildansicht, Verlauf, Rückfragen zum gemeinsamen Bewerten), `src/features/cases/case-list.tsx` (Bewerten, Undo, Filter, Hinweise), „Keep result" im Dialog „Edit case".

### Abweichungen und Ergänzungen
- **Herkunftsprüfung:** `checkWriteRequest` nimmt optional eine Liste erlaubter Inhaltstypen; Formular-Typen (`text/plain`, `multipart/form-data`, `application/x-www-form-urlencoded`) werden dabei immer ausgeschlossen. Alle bisherigen Schnittstellen bleiben bei JSON.
- **Fallzeile (PROJ-1):** kann jetzt von außen auf- und zugeklappt werden (`open`, `onOpenChange`); Hinweise stehen auf schmalen Bildschirmen unter dem Titel.
- **PROJ-3 AC-12** („keine Bewertungsknöpfe, solange PROJ-4 fehlt") ist mit PROJ-4 erledigt; der zugehörige Komponententest prüft jetzt, dass die Knöpfe erscheinen.
- **Kommentar:** Zeilenumbrüche werden vereinheitlicht und Steuerzeichen (außer Zeilenumbruch und Tab) entfernt; Rand-Leerzeichen bleiben, damit das automatische Speichern beim Tippen nicht in den Text eingreift.
- **Herkunft „Undo":** Eine wiederhergestellte Bewertung übernimmt Status, Kommentar, Bilder und Herkunft der früheren und ist im Verlauf als „Restored by Undo" gekennzeichnet; ihr Zeitpunkt ist der des Undo.
- **Statusmeldungen** stehen direkt an der Zeile bzw. über der Liste, nicht als kurz eingeblendete Meldung.
