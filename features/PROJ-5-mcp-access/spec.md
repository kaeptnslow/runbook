# PROJ-5: MCP Access

## Abhängigkeiten
- Benötigt: PROJ-2 (Projects & Milestones), für Projekt-ID, Meilensteine und Schreibschutz
- Benötigt: PROJ-3 (Manual Test Cases), für Fälle, Kennungen und Grenzwerte
- Benötigt: PROJ-4 (Results & Screenshots), für Bewertungen, Bilder und Verlauf

## User Stories
- Als Betreiber will ich ein Projekt mit einer fertigen Konfiguration anbinden, damit das in wenigen Minuten erledigt ist.
- Als KI eines Projekts will ich Testfälle ohne Doppel eintragen und aktualisieren, damit die Liste zum Stand der Software passt.
- Als KI eines Projekts will ich fehlgeschlagene Fälle mit Anleitung, Kommentar und Bildern lesen, damit ich ohne Rückfrage weiterarbeiten kann.
- Als KI eines Projekts will ich einen behobenen Fall mit Notiz wieder auf „Open“ setzen, damit der Betreiber weiß, was erneut zu prüfen ist.
- Als Betreiber will ich erkennen, was per MCP gesetzt wurde, damit ich es von meinen eigenen Prüfungen unterscheiden kann.
- Als KI eines Projekts will ich Meilensteine führen und Veraltetes löschen, ohne versehentlich Nachweise zu zerstören.

## Nicht enthalten
- Projekte anlegen oder umbenennen, das geschieht nur in der Oberfläche
- Fälle per MCP verschieben, Bilder per MCP hochladen
- Automatische Läufe (PROJ-6), Import aus anderen Quellen (PROJ-9)
- Anmeldung und Zugangsschlüssel (PROJ-8)
- Benachrichtigungen an Projekte, Anstoßen von Abläufen

## Akzeptanzkriterien

### Anbinden
- [ ] **AC-1** — Angenommen ein Projekt besteht, wenn der Betreiber auf der Projektseite „Connect“ wählt, dann sieht er Adresse, Projekt-ID und eine fertige Konfiguration zum Kopieren.
- [ ] **AC-2** — Angenommen ein Befehl nennt eine unbekannte Projekt-ID, wenn er ankommt, dann wird nichts geändert, und die Meldung nennt den Grund.
- [ ] **AC-3** — Angenommen ein Befehl nennt eine Projekt-ID, wenn er ausgeführt wird, dann liest und ändert er nur Inhalte dieses Projekts.

### Meilensteine
- [ ] **AC-4** — Angenommen ein Projekt, wenn es seine Meilensteine abfragt, dann erhält es Name, Zustand und die Zahl der Fälle je Status.
- [ ] **AC-5** — Angenommen ein Projekt legt einen Meilenstein an oder benennt ihn um, wenn der Befehl ankommt, dann gelten die Regeln aus PROJ-2 AC-6 bis AC-8.
- [ ] **AC-6** — Angenommen ein Meilenstein hat offene oder fehlgeschlagene Fälle, wenn das Projekt ihn abschließen will, dann nennt Runbook beide Zahlen und schließt erst nach ausdrücklicher Bestätigung ab. Ohne solche Fälle wird direkt abgeschlossen. Wiederöffnen ist möglich.

### Fälle eintragen
- [ ] **AC-7** — Angenommen ein offener Meilenstein, wenn das Projekt bis zu 100 Fälle in einem Befehl einträgt, dann werden alle oder keiner gespeichert, und die Antwort nennt neue, geänderte und unveränderte Fälle. Bei mehr als 100 wird nichts gespeichert, und die Meldung nennt die Grenze.
- [ ] **AC-8** — Angenommen eine Kennung ist im Meilenstein schon vorhanden, wenn sie erneut eingetragen wird, dann wird dieser Fall aktualisiert, und weggelassene Angaben bleiben unverändert. Per MCP ist die Kennung Pflicht.
- [ ] **AC-9** — Angenommen ein bewerteter Fall, wenn Vorbereitung, Schritte oder erwartetes Ergebnis per MCP geändert werden, dann steht er wie in PROJ-3 AC-14 wieder auf „Open“. Bei anderen oder keinen Änderungen bleibt das Ergebnis.
- [ ] **AC-10** — Angenommen bestehende Fälle fehlen in einer neuen Eintragung, wenn sie gespeichert wird, dann bleiben diese Fälle unverändert.
- [ ] **AC-11** — Angenommen der genannte Meilenstein ist unbekannt, wenn Fälle eingetragen werden, dann wird nichts angelegt, und die Meldung nennt die vorhandenen Meilensteine.

### Ergebnisse lesen
- [ ] **AC-12** — Angenommen ein Meilenstein, wenn das Projekt Fälle abfragt, wahlweise nach Status, dann erhält es Kennung, Titel, Anleitung, Status, Kommentar, Zeitpunkt, Herkunft und die Zahl der Bilder. Lange Listen kommen in Abschnitten, und die Antwort sagt, ob weitere folgen.
- [ ] **AC-13** — Angenommen ein Fall hat Bilder, wenn das Projekt ihn einzeln abruft, dann erhält es die Bilder der aktuellen Bewertung so, dass eine KI sie ansehen kann, und auf Wunsch den Verlauf samt früheren Bildern.

### Status setzen
- [ ] **AC-14** — Angenommen ein Fall, wenn das Projekt ihn mit einer Notiz auf „Open“ setzt, dann zeigt die Liste „Ready for retest“ und die Notiz. Früherer Kommentar und Bilder bleiben im Verlauf. Bei der nächsten Bewertung verschwindet der Hinweis, die Notiz bleibt im Verlauf.
- [ ] **AC-15** — Angenommen ein Fall, wenn das Projekt ihn mit einer Begründung auf Passed, Failed oder Skipped setzt, dann zeigt die Zeile „Set via MCP“ und die Begründung, und im Verlauf steht die Herkunft MCP.
- [ ] **AC-16** — Angenommen Notiz oder Begründung fehlt, ist leer oder länger als 5.000 Zeichen, wenn ein Status gesetzt wird, dann wird nichts geändert, und die Meldung nennt den Grund.
- [ ] **AC-17** — Angenommen der Fall wurde seit dem Lesen neu bewertet oder geändert, wenn das Projekt einen Status setzt, dann wird das abgelehnt, und die Antwort enthält den neuen Stand.

### Löschen und Schutz
- [ ] **AC-18** — Angenommen Fälle oder ein Meilenstein sollen gelöscht werden, wenn der erste Befehl ankommt, dann löscht Runbook nichts, sondern nennt die betroffenen Zahlen und dass es endgültig ist. Erst ein zweiter, bestätigender Befehl löscht samt Verlauf und Bildern.
- [ ] **AC-19** — Angenommen ein ganzes Projekt soll gelöscht werden, wenn der bestätigende Befehl aus AC-18 ankommt, dann wird nur gelöscht, wenn er zusätzlich die Projekt-ID genau wiederholt. Abgeschlossene Meilensteine werden mit gelöscht.
- [ ] **AC-20** — Angenommen ein abgeschlossener Meilenstein, wenn ein Befehl ihn oder seine Fälle ändern oder löschen will, dann wird das abgelehnt, und die Meldung nennt den Grund. Ausnahmen sind das Wiederöffnen und AC-19.
- [ ] **AC-21** — Angenommen eine fremde Webseite im Browser des Betreibers ruft den MCP-Zugang auf, wenn die Anfrage ankommt, dann wird sie abgelehnt, und es wird nichts gelesen oder geändert.

## Randfälle
- **EC-1** — Angenommen derselbe Befehl kommt doppelt an, etwa nach einem Verbindungsabbruch, wenn er verarbeitet wird, dann entstehen kein zweiter Fall, kein zweiter Meilenstein und kein zweiter Verlaufseintrag.
- **EC-2** — Angenommen zwischen Vorschau und Bestätigung ändert sich der betroffene Inhalt, wenn die Bestätigung ankommt, dann wird nichts gelöscht oder abgeschlossen, und Runbook nennt die neuen Zahlen.
- **EC-3** — Angenommen ein Fall in einer Eintragung ist ungültig oder eine Kennung steht doppelt darin, wenn sie ankommt, dann wird nichts gespeichert, und die Meldung nennt Fall und Grund.
- **EC-4** — Angenommen der Betreiber bearbeitet einen Fall, während das Projekt ihn ändert, wenn der Betreiber speichert, dann gilt PROJ-3 EC-1: Nichts wird überschrieben, seine Eingabe bleibt erhalten.
- **EC-5** — Angenommen ein Bild fehlt oder ist nicht lesbar, wenn der Fall abgerufen wird, dann kommt der übrige Fall trotzdem, mit einem Hinweis auf das Bild.
- **EC-6** — Angenommen Runbook startet neu oder ist kurz nicht erreichbar, wenn es wieder läuft, dann sind alle bestätigten Änderungen vorhanden, und das Projekt kann seinen Befehl wiederholen.

## Offene Fragen
- Keine

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Projekte entstehen nur in der Oberfläche | Einmaliger Schritt, Tippfehler erzeugen keine falschen Projekte | 2026-12-24 |
| Unbekannte Meilensteine werden nicht nebenbei angelegt | Sonst stünden „v1.4“ und „1.4“ nebeneinander | 2026-12-24 |
| Projekte dürfen Meilensteine selbst abschließen | Möglichst autonome Entwicklung, die Zahlen werden vorher genannt | 2026-12-24 |
| Notiz und Begründung sind beim Setzen eines Status Pflicht | Der Betreiber sieht sofort, was sich geändert hat und warum | 2026-12-24 |
| Veralteter Stand führt zur Ablehnung | Ein Projekt soll ein neueres Ergebnis nicht versehentlich überschreiben | 2026-12-24 |
| Bilder kommen beim Abruf des einzelnen Falls, nicht mit der Liste | Viele Bilder auf einmal überlasten die KI | 2026-12-24 |
| Fehlende Fälle in einer Eintragung werden nicht gelöscht | Löschen soll immer ausdrücklich geschehen | 2026-12-24 |
| Löschen in zwei Schritten, die Bestätigung gibt das Projekt selbst | Schutz vor Versehen, ohne den autonomen Ablauf anzuhalten. Eine falsche Entscheidung verhindert das nicht. | 2026-12-24 |
| Kein Zugangsschutz bis PROJ-8 | Betrieb nur im lokalen Netzwerk (ADR-003) | 2026-12-24 |
