# PROJ-4: Results & Screenshots

## Abhängigkeiten
- Benötigt: PROJ-3 (Manual Test Cases)
- Vervollständigt: PROJ-3 AC-14, AC-15, AC-17 und AC-19 sowie PROJ-2 AC-9 für bewertete Fälle

## User Stories
- Als Betreiber will ich einen Fall mit einem Klick bewerten, damit ich zügig durch die Liste komme.
- Als Betreiber will ich einen Fehler beschreiben und mit Screenshot belegen, damit er ohne Rückfrage behoben werden kann.
- Als Betreiber will ich alle offenen Fälle gesammelt bestätigen, damit ich nicht jeden einzeln anklicken muss.
- Als Betreiber will ich mehrere angehakte Fälle gemeinsam auf Passed oder Failed setzen, damit ich zusammengehörige Fälle nicht einzeln bewerten muss.
- Als Betreiber will ich den Fortschritt sehen und nach Status filtern, damit ich weiß, was noch fehlt.
- Als Betreiber will ich den Verlauf eines Falls sehen, damit frühere Fehler nachvollziehbar bleiben.

## Nicht enthalten
- Lesen und Setzen per MCP (PROJ-5)
- Eigene Bedienung fürs Handy, Fotoaufnahme
- Bilder zeichnen, zuschneiden oder beschriften, andere Dateien, Videos
- Issues anlegen, Benachrichtigungen, Tastenkürzel

## Akzeptanzkriterien

### Bewerten
- [ ] **AC-1** — Angenommen ein offener Meilenstein, wenn der Betreiber bei einem Fall Passed, Failed oder Skipped wählt, dann ist der Status sofort gespeichert und in der Zeile sichtbar, ohne dass die Seite neu lädt.
- [ ] **AC-2** — Angenommen ein Fall hat einen Status, wenn derselbe Status erneut gewählt wird, dann steht der Fall wieder auf „Open“.
- [ ] **AC-3** — Angenommen ein Status wurde gerade geändert, wenn „Undo“ in der Zeile gewählt wird, dann gelten der vorige Status samt Kommentar und Bildern wieder. „Undo“ bleibt bis zur nächsten Änderung oder bis zum Neuladen sichtbar.
- [ ] **AC-4** — Angenommen „Failed“ wird gewählt, wenn der Status gespeichert ist, dann klappt die Zeile auf und der Cursor steht im Kommentarfeld. Bei Passed und Skipped klappt sie zu, beim Zurücksetzen auf „Open“ bleibt sie, wie sie war.

### Kommentar und Bild
- [ ] **AC-5** — Angenommen ein bewerteter Fall, wenn der Betreiber einen Kommentar bis 5.000 Zeichen schreibt, dann wird er spätestens 2 Sekunden nach der letzten Eingabe gespeichert, und „Saved“ ist zu sehen.
- [ ] **AC-6** — Angenommen ein Fall ist „Failed“ und hat keinen Kommentar, wenn er angezeigt wird, dann steht dort „Add a comment so the failure can be fixed“.
- [ ] **AC-7** — Angenommen ein bewerteter Fall ist aufgeklappt und der Cursor steht darin, wenn ein Bild aus der Zwischenablage eingefügt wird, dann ist es gespeichert und als Vorschau zu sehen. Eingefügter Text landet weiter im Kommentar.
- [ ] **AC-8** — Angenommen mehrere Bilder, wenn sie nacheinander eingefügt werden, dann bleiben alle erhalten, bis zu 10 je Bewertung mit je höchstens 10 MB, als PNG, JPEG oder WebP.
- [ ] **AC-9** — Angenommen ein Bild ist zu groß, hat ein anderes Format oder überschreitet die Anzahl, wenn es eingefügt wird, dann wird es nicht gespeichert, und die Meldung nennt den Grund.
- [ ] **AC-10** — Angenommen eine Vorschau, wenn sie gewählt wird, dann öffnet sich das Bild groß und lässt sich mit Escape schließen.

### Verlauf und Löschen
- [ ] **AC-11** — Angenommen ein Fall wurde mehrfach bewertet, wenn „History“ geöffnet wird, dann stehen alle Bewertungen mit Status, Zeitpunkt, Kommentar, Bildern und Herkunft (einzeln, gesammelt, MCP) da, die neueste zuerst.
- [ ] **AC-12** — Angenommen ein Fall wird neu bewertet, wenn das gespeichert ist, dann beginnt die neue Bewertung ohne Kommentar und Bilder, die früheren stehen im Verlauf.
- [ ] **AC-13** — Angenommen ein Bild, wenn es nach Rückfrage gelöscht wird, dann ist es endgültig entfernt und auch über seine alte Adresse nicht mehr abrufbar. Dasselbe gilt, wenn Fall, Meilenstein oder Projekt gelöscht werden.

### Gesammelt bestätigen
- [ ] **AC-14** — Angenommen es gibt offene Fälle, wenn „Pass open cases“ gewählt wird, dann nennt eine Rückfrage Anzahl und Titel, Tests und Tasks getrennt, und erst nach Bestätigung werden sie auf „Passed“ gesetzt. Failed und Skipped bleiben unberührt.
- [ ] **AC-15** — Angenommen ein Fall wurde gesammelt bestätigt, wenn man ihn ansieht, dann ist das mit Datum erkennbar.
- [ ] **AC-21** — Angenommen Fälle sind angehakt, wenn „Pass selected“ oder „Fail selected“ gewählt wird, dann nennt eine Rückfrage Anzahl und Titel, Tests und Tasks getrennt, und erst nach Bestätigung bekommen genau diese Fälle den Status. Danach sind die Häkchen entfernt, und auf Passed gesetzte Fälle sind zugeklappt.
- [ ] **AC-22** — Angenommen unter den angehakten Fällen sind bereits bewertete, wenn die Auswahl bewertet wird, dann bekommen sie den neuen Status, und die frühere Bewertung steht im Verlauf. Fälle, die den gewählten Status schon haben, bleiben samt Kommentar und Bildern unverändert, und die Rückfrage nennt ihre Anzahl.
- [ ] **AC-23** — Angenommen ein Filter ist aktiv, wenn „Select all“ gewählt wird, dann werden nur die sichtbaren Fälle angehakt. Beim Wechsel des Filters verlieren ausgeblendete Fälle ihr Häkchen.

### Fortschritt und Filter
- [ ] **AC-16** — Angenommen ein Status ändert sich, wenn er gespeichert ist, dann stimmen Balken und Zahlen im Meilenstein sofort und auf Startseite und Navigation beim nächsten Öffnen.
- [ ] **AC-17** — Angenommen ein Meilenstein mit Fällen, wenn ein Filter (All, Open, Failed, Skipped, Passed) gewählt wird, dann erscheinen nur passende Fälle. Jeder Filter zeigt seine Anzahl, voreingestellt ist All.

### Regeln
- [ ] **AC-18** — Angenommen ein bewerteter Fall wird bearbeitet, verschoben oder gelöscht, wenn das gespeichert ist, dann gelten die Regeln aus PROJ-3 AC-14, AC-15, AC-17 und AC-19 vollständig, einschließlich Verlauf und Bildern.
- [ ] **AC-19** — Angenommen ein abgeschlossener Meilenstein, wenn ein Fall angesehen wird, dann sind Status, Kommentare, Bilder und Verlauf lesbar, aber nicht änderbar, auch nicht über direkte Anfragen.
- [ ] **AC-20** — Angenommen Runbook wird neu gestartet oder aktualisiert, wenn es wieder läuft, dann sind alle Bewertungen, Kommentare und Bilder vorhanden.

## Randfälle
- **EC-1** — Angenommen das Speichern eines Status scheitert, wenn die Meldung erscheint, dann zeigt die Zeile wieder den alten Status und „Try again“.
- **EC-2** — Angenommen Kommentar oder Bild kann nicht gespeichert werden, wenn die Meldung erscheint, dann bleibt die Eingabe stehen, „Not saved“ ist zu sehen, und ein neuer Versuch ist möglich. Beim Verlassen der Seite fragt Runbook nach.
- **EC-3** — Angenommen zwei Fenster bewerten denselben Fall, wenn beide speichern, dann stehen beide Bewertungen im Verlauf, und die zuletzt eingegangene zählt.
- **EC-4** — Angenommen zwei Fenster ändern denselben Kommentar, wenn das zweite speichert, dann wird der erste Stand nicht stillschweigend überschrieben, und Runbook bietet beide Texte an.
- **EC-5** — Angenommen ein Fall wird bewertet oder geändert, während die Rückfrage aus AC-14 offen ist, wenn bestätigt wird, dann bleibt er unverändert, und die Meldung nennt ihn. Neu hinzugekommene Fälle bleiben offen.
- **EC-6** — Angenommen der Filter „Open“ ist aktiv, wenn ein Fall bewertet wird, dann bleibt er sichtbar, bis der Filter neu gewählt oder die Seite neu geladen wird.
- **EC-7** — Angenommen eine Datei gibt sich als Bild aus oder ist beschädigt, wenn sie eingefügt wird, dann wird sie abgelehnt und nie ausgeführt.
- **EC-8** — Angenommen ein Bild lädt noch, wenn der Status geändert wird, dann gehört es zu der Bewertung, bei der es eingefügt wurde.
- **EC-9** — Angenommen der Speicherplatz auf dem Server ist voll, wenn ein Bild eingefügt wird, dann nennt die Meldung den Grund, und vorhandene Daten bleiben unversehrt.
- **EC-10** — Angenommen ein angehakter Fall wird bewertet, geändert, verschoben oder gelöscht, während die Rückfrage aus AC-21 offen ist, wenn bestätigt wird, dann bleibt er unverändert, und die Meldung nennt ihn.
- **EC-11** — Angenommen ein Kommentar ist noch nicht gespeichert, wenn der Fall einzeln oder über die Auswahl neu bewertet wird, dann wird er zuerst gespeichert. Gelingt das nicht, bleibt der Status unverändert, der Text bleibt stehen, und die Zeile nennt den Grund.

## Offene Fragen
- Keine

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Status sofort speichern, danach beschreiben | Ein Klick genügt, und nichts geht verloren | 2026-12-24 |
| Kommentar freiwillig, mit Hinweis bei „Failed“ | Schnelles Arbeiten, trotzdem brauchbare Fehlerberichte | 2026-12-24 |
| Bilder nur per Copy & Paste, keine Handybedienung | Der Betreiber testet am Rechner | 2026-12-24 |
| „Undo“ nimmt die letzte Bewertung zurück | Schutz vor Fehlklicks bei der Bedienung mit einem Klick | 2026-12-24 |
| Gesammelt bestätigte Fälle sind erkennbar | Einzeln geprüft und pauschal bestätigt sind nicht dasselbe | 2026-12-24 |
| Passed und Skipped klappen den Fall zu (ersetzt in AC-4: „bleibt sie, wie sie war“) | Der nächste Fall ist sofort erreichbar | 2026-12-30 |
| Der nächste Fall klappt nicht von selbst auf | Der Betreiber entscheidet, welchen Fall er als Nächstes prüft | 2026-12-30 |
| Rückfrage vor dem Bewerten der Auswahl | „Undo“ gilt nur für einzelne Fälle | 2026-12-30 |
| Auswahl umfasst nur sichtbare Fälle | Nichts wird bewertet, verschoben oder gelöscht, was der Filter gerade verbirgt | 2026-12-30 |
