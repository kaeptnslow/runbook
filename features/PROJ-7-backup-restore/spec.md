# PROJ-7: Backup & Restore

## Abhängigkeiten
- Benötigt: PROJ-2 (Projects & Milestones), für Navigation und Daten
- Benötigt: PROJ-4 (Results & Screenshots), für Bilder
- Sichert mit, sobald vorhanden: automatische Läufe (PROJ-6)

## User Stories
- Als Betreiber will ich, dass Runbook jede Nacht von selbst sichert, damit ich höchstens einen Tag verliere.
- Als Betreiber will ich vor einem Update von Hand sichern, damit ich gefahrlos zurückkann.
- Als Betreiber will ich einen früheren Stand in der Oberfläche wiederherstellen, damit ich dafür keine Befehle auf dem Server brauche.
- Als Betreiber will ich gewarnt werden, wenn Sicherungen ausbleiben, damit ich es nicht erst im Ernstfall merke.
- Als Betreiber will ich mit einer Sicherung auf einen anderen Server umziehen, damit ich nicht an ein Gerät gebunden bin.

## Nicht enthalten
- Einzelne Projekte oder Meilensteine wiederherstellen
- Sichern oder Wiederherstellen per MCP
- Verbindung zu Cloud-Diensten, Benachrichtigung per E-Mail
- Verschlüsselung der Sicherungen
- Hochladen einer Sicherung über den Browser, stattdessen wird die Datei in den Ordner gelegt
- Zeitpunkt und Aufbewahrung in der Oberfläche einstellen

## Akzeptanzkriterien

### Sichern
- [ ] **AC-1** — Angenommen Runbook läuft, wenn es 03:00 Uhr Serverzeit ist, dann entsteht eine Sicherung mit allen Daten und Bildern als eine Datei, und Runbook bleibt dabei benutzbar.
- [ ] **AC-2** — Angenommen die letzte tägliche Sicherung ist älter als 24 Stunden oder es gibt trotz vorhandener Projekte noch keine, wenn Runbook startet, dann wird sie innerhalb von 10 Minuten nachgeholt.
- [ ] **AC-3** — Angenommen die Seite „Backups“ ist offen, wenn „Back up now“ gewählt wird, dann entsteht eine Sicherung, und die Seite zeigt Fortschritt und Ergebnis.
- [ ] **AC-4** — Angenommen eine Sicherung ist geschrieben, wenn sie als erfolgreich gilt, dann hat Runbook sie vorher auf Vollständigkeit und Lesbarkeit geprüft.
- [ ] **AC-5** — Angenommen es gibt ältere Sicherungen, wenn eine neue gelungen ist, dann bleiben die 7 neuesten täglichen und zusätzlich die 4 neuesten wöchentlichen, ältere werden gelöscht. Als wöchentlich zählt die erste tägliche Sicherung einer Kalenderwoche.
- [ ] **AC-6** — Angenommen es gibt Sicherungen, die von Hand oder vor einem Wiederherstellen entstanden sind, wenn aufgeräumt wird, dann bleiben von beiden Arten jeweils die 5 neuesten.
- [ ] **AC-7** — Angenommen der Speicherort wurde bei der Installation festgelegt, wenn gesichert wird, dann liegen die Sicherungen dort. Fehlt die Angabe, liegen sie in einem eigenen Ordner neben den Daten, und die Seite „Backups“ weist darauf hin, dass das bei einem Ausfall der Festplatte nicht schützt.

### Seite „Backups“
- [ ] **AC-8** — Angenommen es gibt Sicherungen, wenn die Seite über den Link unten in der Navigation geöffnet wird, dann stehen sie mit Datum, Größe und Art (täglich, wöchentlich, von Hand, vor Wiederherstellen) da, die neueste zuerst.
- [ ] **AC-9** — Angenommen es gibt noch keine Sicherung, wenn die Seite geöffnet wird, dann stehen dort „No backups yet“ und „Back up now“.
- [ ] **AC-10** — Angenommen eine brauchbare Sicherung, wenn „Download“ gewählt wird, dann lädt der Browser die Datei unverändert herunter.
- [ ] **AC-11** — Angenommen die letzte Sicherung ist fehlgeschlagen oder seit mehr als 48 Stunden ist trotz vorhandener Projekte keine gelungen, wenn eine beliebige Seite geöffnet wird, dann steht dort ein Hinweis mit Grund und Link zu „Backups“. Nach einer erfolgreichen Sicherung verschwindet er.

### Wiederherstellen
- [ ] **AC-12** — Angenommen eine Sicherung ist gewählt, wenn „Restore“ geöffnet wird, dann zeigt Runbook ihren Zeitpunkt und die Zahl der Projekte, Fälle und Bilder, jeweils in der Sicherung und im aktuellen Stand, sowie den Hinweis, dass der aktuelle Stand ersetzt wird.
- [ ] **AC-13** — Angenommen diese Übersicht ist offen, wenn `RESTORE` genau eingetippt ist, dann wird der Knopf zum Wiederherstellen aktiv, vorher nicht.
- [ ] **AC-14** — Angenommen das Wiederherstellen ist bestätigt, wenn es beginnt, dann sichert Runbook zuerst den aktuellen Stand. Gelingt das nicht, wird nichts ersetzt, und die Meldung nennt den Grund.
- [ ] **AC-15** — Angenommen das Wiederherstellen ist gelungen, wenn Runbook geöffnet wird, dann entsprechen alle Daten und Bilder der Sicherung, und die Liste der Sicherungen ist weiter vorhanden.
- [ ] **AC-16** — Angenommen ein frisch installiertes Runbook findet Sicherungen im Ordner, wenn „Backups“ geöffnet wird, dann sind sie dort aufgeführt und wiederherstellbar.
- [ ] **AC-17** — Angenommen eine fremde Webseite im Browser des Betreibers löst Sichern, Herunterladen oder Wiederherstellen aus, wenn die Anfrage ankommt, dann wird sie abgelehnt, und die Webseite erhält keine Daten.

## Randfälle
- **EC-1** — Angenommen eine Sicherung ist beschädigt oder unvollständig, wenn die Liste angezeigt oder „Restore“ gewählt wird, dann ist sie spätestens dort als unbrauchbar gekennzeichnet und lässt sich nicht wiederherstellen.
- **EC-2** — Angenommen das Wiederherstellen bricht ab, auch durch einen Neustart, wenn Runbook wieder läuft, dann gilt vollständig der alte oder vollständig der neue Stand, nie eine Mischung.
- **EC-3** — Angenommen ein Wiederherstellen läuft, wenn Änderungen aus Oberfläche oder MCP ankommen, dann werden sie mit „Restore in progress“ abgelehnt.
- **EC-4** — Angenommen ein Sichern oder Wiederherstellen läuft, wenn ein weiteres ausgelöst wird, dann läuft nur das erste, und der zweite Auslöser erhält einen Hinweis. Eine dadurch ausgefallene tägliche Sicherung wird anschließend nachgeholt.
- **EC-5** — Angenommen der Ordner ist nicht erreichbar, nicht beschreibbar oder voll, wenn gesichert wird, dann gilt die Sicherung als fehlgeschlagen, keine halbe Datei bleibt zurück, und ältere Sicherungen bleiben unberührt.
- **EC-6** — Angenommen eine Sicherung stammt aus einer älteren Version von Runbook, wenn sie wiederhergestellt wird, dann wird sie an die laufende Version angepasst. Stammt sie aus einer neueren, wird sie mit Begründung abgelehnt.
- **EC-7** — Angenommen im Ordner liegen fremde Dateien, wenn gesichert oder aufgeräumt wird, dann verändert und löscht Runbook sie nicht.
- **EC-8** — Angenommen während der Sicherung wird weitergearbeitet, wenn sie fertig ist, dann enthält sie einen stimmigen Stand, in dem kein Fall auf ein fehlendes Bild verweist.
- **EC-9** — Angenommen eine Datei im Ordner ist absichtlich so gebaut, dass sie beim Wiederherstellen außerhalb des Datenordners schreiben würde, wenn sie gewählt wird, dann wird sie als unbrauchbar abgelehnt.

## Offene Fragen
- Keine

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Tägliche Sicherung, 7 tägliche und 4 wöchentliche bleiben | Höchstens ein Tag Verlust, rund ein Monat zurück, begrenzter Platzbedarf | 2026-12-24 |
| Runbook schreibt nur in einen Ordner | Kein externer Dienst, der Betreiber bestimmt das Zielgerät | 2026-12-24 |
| Wiederherstellen in der Oberfläche mit Eintippen von `RESTORE` | Ohne Befehle auf dem Server möglich, aber nicht aus Versehen | 2026-12-24 |
| Vor jedem Wiederherstellen wird der aktuelle Stand gesichert | Eine falsch gewählte Sicherung lässt sich rückgängig machen | 2026-12-24 |
| Nur der gesamte Stand, keine einzelnen Projekte | Für den Anfang ausreichend und deutlich einfacher | 2026-12-24 |
| Nicht per MCP | Es würde immer alle Projekte auf einmal treffen | 2026-12-24 |
| Gelöschte Inhalte bleiben in älteren Sicherungen | Unvermeidbar, sie entfallen mit der jeweiligen Sicherung | 2026-12-24 |
