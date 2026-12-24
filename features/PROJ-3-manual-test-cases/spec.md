# PROJ-3: Manual Test Cases

## Abhängigkeiten
- Benötigt: PROJ-2 (Projects & Milestones), für Meilensteine und Schreibschutz
- Benötigt: PROJ-1 (Design System), für die Fallzeile

## User Stories
- Als Betreiber will ich alle Fälle eines Meilensteins gruppiert auf einer Seite sehen, damit ich sie der Reihe nach abarbeiten kann.
- Als Betreiber will ich einen Fall nur mit einem Titel anlegen, damit ich schnell etwas notieren kann.
- Als Betreiber will ich Vorbereitung, Schritte und erwartetes Ergebnis direkt in der Zeile lesen, damit ich ohne Nachfragen testen kann.
- Als Betreiber will ich Fälle in einen anderen Meilenstein verschieben, damit ich den aktuellen sauber abschließen kann.
- Als Betreiber will ich Fälle bearbeiten und löschen, damit die Liste aktuell bleibt.

## Nicht enthalten
- Bewerten, Kommentare, Screenshots, Verlauf und Filter nach Status (PROJ-4)
- Anlegen und Lesen per MCP (PROJ-5), Import aus anderen Quellen (PROJ-9)
- Kopieren, Vorlagen, eigene Sortierung, Suche
- Verschieben in ein anderes Projekt

## Akzeptanzkriterien

### Anlegen
- [ ] **AC-1** — Angenommen ein offener Meilenstein, wenn der Betreiber nur einen Titel eingibt und speichert, dann erscheint der Fall als Test mit Status „Open“ in der Gruppe „General“.
- [ ] **AC-2** — Angenommen das Formular ist offen, wenn er weitere Angaben macht, dann kann er Art (Test oder Task), Gruppe, Vorbereitung, Schritte mit je einem erwarteten Ergebnis, Kriterium, Testkonto und Kennung erfassen. Vorhandene Gruppen werden vorgeschlagen.
- [ ] **AC-3** — Angenommen mehrere Schritte, wenn er sie bearbeitet, dann kann er Schritte hinzufügen, entfernen und in der Reihenfolge ändern, auch nur mit der Tastatur.
- [ ] **AC-4** — Angenommen eine Angabe ist ungültig, wenn er speichert, dann wird nichts gespeichert und am Feld steht der Grund. Grenzen: Titel 1 bis 200 Zeichen, Gruppe 60, Kennung und Testkonto 100, Kriterium 200, Vorbereitung 5.000, Schritt und Ergebnis je 2.000, höchstens 50 Schritte.
- [ ] **AC-5** — Angenommen keine Kennung wird angegeben, wenn der Fall gespeichert wird, dann vergibt Runbook eine im Projekt eindeutige, zum Beispiel `case-12`. Eine eigene Kennung darf im Meilenstein nur einmal vorkommen. Nach dem Anlegen ist sie fest.
- [ ] **AC-6** — Angenommen das Formular ist offen, wenn man das Feld „Test account“ ansieht, dann steht dort „Name only, never a password“.

### Liste
- [ ] **AC-7** — Angenommen ein Meilenstein mit Fällen, wenn der Reiter „Manual“ geöffnet wird, dann stehen alle Fälle auf einer Seite: Gruppen alphabetisch, danach „General“, zuletzt „Tasks“, darin in der Reihenfolge des Anlegens.
- [ ] **AC-8** — Angenommen ein Fall in der Liste, wenn der Titel gewählt wird, dann klappen Vorbereitung, nummerierte Schritte mit erwartetem Ergebnis, Kriterium, Testkonto und Kennung auf. Leere Angaben werden weggelassen.
- [ ] **AC-9** — Angenommen ein Text enthält eine Adresse mit `http://` oder `https://`, wenn er angezeigt wird, dann ist sie anklickbar und öffnet einen neuen Tab. Zeilenumbrüche bleiben erhalten.
- [ ] **AC-10** — Angenommen ein Meilenstein ohne Fälle, wenn der Reiter geöffnet wird, dann erscheinen „No cases yet“ und der Knopf „Add case“.
- [ ] **AC-11** — Angenommen ein Fall wird angelegt, verschoben oder gelöscht, wenn die Seite aktualisiert ist, dann stimmen die Zahlen in Meilenstein, Startseite und Navigation.
- [ ] **AC-12** — Angenommen PROJ-4 ist noch nicht gebaut, wenn eine Fallzeile angezeigt wird, dann erscheinen keine Knöpfe zum Bewerten.

### Bearbeiten
- [ ] **AC-13** — Angenommen ein Fall besteht, wenn er bearbeitet wird, dann sind alle Angaben außer der Kennung änderbar.
- [ ] **AC-14** — Angenommen ein bewerteter Fall, wenn Vorbereitung, Schritte oder erwartetes Ergebnis geändert werden, dann steht er wieder auf „Open“ mit dem Hinweis „Changed since last result“, und das frühere Ergebnis bleibt im Verlauf.
- [ ] **AC-15** — Angenommen ein bewerteter Fall, wenn beim Speichern in der Oberfläche „Keep result“ angekreuzt ist oder nur Titel, Gruppe, Art, Kriterium oder Testkonto geändert wurden, dann bleibt das Ergebnis.
- [ ] **AC-16** — Angenommen ein Fall wird ohne Änderung gespeichert, wenn das geschieht, dann bleiben Inhalt und Ergebnis unverändert.

### Verschieben und Löschen
- [ ] **AC-17** — Angenommen ein oder mehrere Fälle sind ausgewählt, wenn „Move“ und ein anderer offener Meilenstein desselben Projekts gewählt werden, dann liegen sie dort mit Inhalt, Kennung und Verlauf und im alten nicht mehr.
- [ ] **AC-18** — Angenommen eine Kennung ist im Ziel schon vorhanden, wenn verschoben wird, dann wird kein Fall verschoben, und die Meldung nennt die betroffenen Fälle.
- [ ] **AC-19** — Angenommen ein oder mehrere Fälle sind ausgewählt, wenn „Delete“ gewählt wird, dann nennt eine Rückfrage die Anzahl und dass es endgültig ist, und erst nach Bestätigung werden sie samt Verlauf gelöscht.
- [ ] **AC-20** — Angenommen ein abgeschlossener Meilenstein, wenn er geöffnet wird, dann sind die Fälle lesbar, aber Anlegen, Bearbeiten, Verschieben und Löschen sind nicht möglich, auch nicht über direkte Anfragen.

## Randfälle
- **EC-1** — Angenommen zwei Fenster bearbeiten denselben Fall, wenn das zweite nach dem ersten speichert, dann wird es abgelehnt, die Eingabe bleibt erhalten, und die Meldung bietet an, den neuen Stand zu laden.
- **EC-2** — Angenommen ein Fall wurde inzwischen gelöscht, wenn er gespeichert oder verschoben wird, dann erscheint „This case no longer exists“, und es entsteht kein neuer.
- **EC-3** — Angenommen „Save“ wird doppelt gewählt, wenn beide Anfragen ankommen, dann entsteht genau ein Fall.
- **EC-4** — Angenommen Quelle oder Ziel wird während des Verschiebens abgeschlossen, wenn die Anfrage ankommt, dann wird kein Fall verschoben.
- **EC-5** — Angenommen beim Verschieben oder Löschen mehrerer Fälle tritt ein Fehler auf, wenn der Vorgang endet, dann wurden alle oder keiner geändert.
- **EC-6** — Angenommen zwei Gruppen unterscheiden sich nur in Groß- und Kleinschreibung oder Leerzeichen am Rand, wenn sie angezeigt werden, dann erscheinen sie als eine Gruppe.
- **EC-7** — Angenommen ein Text enthält HTML, Skriptcode oder eine Adresse mit `javascript:`, wenn er angezeigt wird, dann erscheint er als reiner Text und nichts wird ausgeführt.
- **EC-8** — Angenommen ein Formular hat ungespeicherte Eingaben, wenn es geschlossen wird, dann fragt Runbook vorher nach.
- **EC-9** — Angenommen es gibt keinen anderen offenen Meilenstein, wenn „Move“ gewählt wird, dann steht dort „No other open milestone“.

## Prüfhinweis
Bewertungen und Verlauf entstehen erst mit PROJ-4. Alles, was einen bewerteten Fall voraussetzt (AC-14, AC-15 und der Verlauf in AC-17 und AC-19), gilt als Regel für PROJ-4 und wird dort vollständig geprüft. In PROJ-3 genügt, dass Runbook erkennt, ob sich die Anleitung eines Falls geändert hat, belegt durch automatische Tests. „Keep result“ erscheint nur bei bewerteten Fällen, in PROJ-3 also noch nicht.

## Offene Fragen
- Keine

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Nur der Titel ist Pflicht | Schnelles Notieren, strengere Regeln legen die Projekte selbst fest | 2026-12-24 |
| Geänderte Anleitung setzt auf „Open“, mit Ausnahme „Keep result“ | Ein altes Ergebnis gilt nicht für neue Schritte, Tippfehler sollen aber nichts zurücksetzen | 2026-12-24 |
| Verschieben statt Kopieren | Offene Fälle sollen den Abschluss nicht blockieren, Kopien verdoppeln den Pflegeaufwand | 2026-12-24 |
| Mehrfachauswahl für Verschieben und Löschen | Weniger Klickarbeit | 2026-12-24 |
| Jeder Fall hat eine Kennung | Mensch und KI können denselben Fall eindeutig benennen | 2026-12-24 |
| Keine feste Vorgabe zur Geschwindigkeit der Liste | Vom Betreiber gestrichen | 2026-12-24 |
