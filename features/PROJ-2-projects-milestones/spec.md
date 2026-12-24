# PROJ-2: Projects & Milestones

## Abhängigkeiten
- Benötigt: PROJ-1 (Design System), für Bausteine und Umschalter

## User Stories
- Als Betreiber will ich ein Projekt mit eindeutiger ID anlegen, damit ich mein Softwareprojekt damit verbinden kann.
- Als Betreiber will ich Meilensteine je Projekt anlegen, damit Testfälle einem Abschnitt zugeordnet sind.
- Als Betreiber will ich alle Projekte und offenen Meilensteine sehen und schnell wechseln, damit ich weiß, wo etwas ansteht.
- Als Betreiber will ich einen Meilenstein abschließen und wieder öffnen, damit fertige Arbeit unverändert erhalten bleibt.
- Als Betreiber will ich Projekte und Meilensteine löschen, ohne versehentlich Nachweise zu verlieren.

## Nicht enthalten
- Testfälle, Bewertungen und Läufe (PROJ-3, PROJ-4, PROJ-6)
- MCP-Zugang (PROJ-5). Löschen per MCP gehört dorthin und verlangt dieselben Bestätigungen wie AC-13 und AC-14.
- Archiv und Papierkorb
- Projekt-ID nachträglich ändern, Meilensteine zwischen Projekten verschieben
- Termine, Beschreibungen und eigene Sortierung

## Akzeptanzkriterien

### Projekte
- [ ] **AC-1** — Angenommen der Betreiber legt ein Projekt an, wenn er „Web Shop“ eingibt, dann schlägt Runbook die ID `web-shop` vor, und er kann sie vor dem Speichern ändern.
- [ ] **AC-2** — Angenommen Name oder ID ist ungültig, wenn er speichert, dann wird nichts angelegt und am Feld steht der Grund. Name: 1 bis 80 Zeichen. ID: 2 bis 40 Zeichen aus Kleinbuchstaben, Ziffern und einzelnen Bindestrichen, nicht am Anfang oder Ende.
- [ ] **AC-3** — Angenommen die ID ist schon vergeben, wenn er speichert, dann wird nichts angelegt und am ID-Feld steht „This ID is already in use“.
- [ ] **AC-4** — Angenommen ein Projekt besteht, wenn er es bearbeitet, dann kann er den Namen ändern, die ID ist sichtbar, aber nicht änderbar.
- [ ] **AC-5** — Angenommen die Projektseite ist offen, wenn er „Copy ID“ wählt, dann liegt die ID in der Zwischenablage und der Knopf bestätigt das.

### Meilensteine
- [ ] **AC-6** — Angenommen ein Projekt besteht, wenn er einen Meilenstein mit 1 bis 80 Zeichen anlegt, dann erscheint er als offen auf der Projektseite und in der Navigation. Jede Schreibweise ist erlaubt, zum Beispiel „v1.4“ oder „Beta“.
- [ ] **AC-7** — Angenommen der Name kommt im selben Projekt schon vor, auch in anderer Groß- und Kleinschreibung, wenn er speichert, dann wird nichts angelegt oder geändert und am Feld steht der Grund. In anderen Projekten darf der Name vorkommen.
- [ ] **AC-8** — Angenommen ein offener Meilenstein, wenn er ihn umbenennt, dann gilt der neue Name überall, und der Inhalt bleibt erhalten.

### Abschließen
- [ ] **AC-9** — Angenommen ein Meilenstein hat offene oder fehlgeschlagene Fälle, wenn er „Complete“ wählt, dann nennt eine Rückfrage beide Zahlen, und erst nach Bestätigung wird abgeschlossen. Ohne solche Fälle wird direkt abgeschlossen.
- [ ] **AC-10** — Angenommen ein Meilenstein ist abgeschlossen, wenn sein Name oder Inhalt geändert werden soll, dann lehnt Runbook das ab und nennt den Grund, unabhängig davon, woher die Änderung kommt.
- [ ] **AC-11** — Angenommen ein Meilenstein ist abgeschlossen, wenn er „Reopen“ wählt, dann ist er wieder offen und änderbar, mit unverändertem Inhalt.

### Löschen
- [ ] **AC-12** — Angenommen ein offener, leerer Meilenstein, wenn er ihn löscht, dann genügt eine einfache Rückfrage.
- [ ] **AC-13** — Angenommen ein offener Meilenstein mit Inhalt, wenn er ihn löscht, dann nennt die Rückfrage die Zahl der Fälle und Läufe und dass es endgültig ist. Ein abgeschlossener Meilenstein ist erst nach dem Wiederöffnen löschbar.
- [ ] **AC-14** — Angenommen ein Projekt, wenn er es löscht, dann nennt die Rückfrage alle betroffenen Zahlen, und der Löschknopf wird erst aktiv, wenn die Projekt-ID genau eingetippt ist. Danach sind Projekt und gesamter Inhalt entfernt, auch abgeschlossene Meilensteine.

### Übersicht und Navigation
- [ ] **AC-15** — Angenommen es gibt Projekte, wenn die Startseite geöffnet wird, dann stehen sie alphabetisch mit ihren offenen Meilensteinen und deren Fortschritt. Ohne Fälle steht dort „No cases yet“.
- [ ] **AC-16** — Angenommen es gibt kein Projekt oder ein Projekt hat keinen Meilenstein, wenn die Seite geöffnet wird, dann erscheint ein Satz mit dem Knopf zum Anlegen.
- [ ] **AC-17** — Angenommen eine beliebige Seite, wenn man die Navigation ansieht, dann zeigt sie alle Projekte mit offenen Meilensteinen, den neuesten zuerst, hebt die aktuelle Seite hervor und enthält unten Umschalter und Link zum Design System. Abgeschlossene stehen nur auf der Projektseite.
- [ ] **AC-18** — Angenommen ein Bildschirm unter 768 px, wenn der Menüknopf gewählt wird, dann öffnet sich die Navigation und schließt sich nach der Auswahl.
- [ ] **AC-19** — Angenommen ein Meilenstein wird geöffnet, wenn die Seite lädt, dann zeigt sie Projekt, Name, Zustand und die Reiter „Manual“ und „Automated“ mit einem Hinweis, dass noch nichts vorhanden ist.

### Daten und Schutz
- [ ] **AC-20** — Angenommen Runbook wird neu gestartet oder aktualisiert, wenn es wieder läuft, dann sind alle Projekte und Meilensteine vorhanden.
- [ ] **AC-21** — Angenommen eine fremde Webseite im Browser des Betreibers sendet eine Änderung oder Löschung an Runbook, wenn sie ankommt, dann wird sie abgelehnt und nichts geändert.
- [ ] **AC-22** — Angenommen 20 Projekte mit je 10 Meilensteinen auf dem Zielserver, wenn Start- oder Projektseite im lokalen Netzwerk geöffnet wird, dann ist der Inhalt in höchstens 1 Sekunde sichtbar, gemessen im Browser über 5 Aufrufe.

## Randfälle
- **EC-1** — Angenommen „Create“ wird doppelt gewählt, wenn beide Anfragen ankommen, dann entsteht genau ein Eintrag.
- **EC-2** — Angenommen zwei Anfragen legen gleichzeitig dieselbe Projekt-ID an, wenn beide ankommen, dann gewinnt die erste, die zweite erhält die Meldung aus AC-3.
- **EC-3** — Angenommen ein Meilenstein wird abgeschlossen, während in einem anderen Fenster eine Änderung daran gespeichert wird, wenn diese nach dem Abschluss ankommt, dann wird sie abgelehnt.
- **EC-4** — Angenommen seit dem Öffnen der Rückfrage sind Inhalte dazugekommen, wenn Abschließen oder Löschen bestätigt wird, dann geschieht nichts, und die Rückfrage zeigt die neuen Zahlen.
- **EC-5** — Angenommen ein Projekt oder Meilenstein ist gelöscht, wenn sein alter Link geöffnet wird, dann erscheint „Not found“ mit einem Link zur Startseite.
- **EC-6** — Angenommen das Speichern scheitert, wenn die Meldung erscheint, dann bleibt die Eingabe erhalten und „Try again“ ist möglich.
- **EC-7** — Angenommen aus dem Namen lässt sich keine ID bilden, etwa bei „???“, wenn er eingegeben wird, dann bleibt das ID-Feld leer. Umlaute werden umgeschrieben, „Prüfung“ wird zu `pruefung`.
- **EC-8** — Angenommen der Browser verweigert die Zwischenablage, wenn „Copy ID“ gewählt wird, dann wird die ID zum Kopieren markiert.
- **EC-9** — Angenommen ein Name enthält HTML oder Skriptcode, wenn er angezeigt wird, dann erscheint er als reiner Text.

## Offene Fragen
- Keine

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Lesbare, danach feste Projekt-ID | In Konfigurationen erkennbar, Umbenennen bricht keine Anbindung | 2026-12-24 |
| Abschließen fragt nach, statt zu sperren | Runbook hält fest, die Entscheidung liegt beim Betreiber und seinen Projekten | 2026-12-24 |
| Abgeschlossen heißt schreibgeschützt, Wiederöffnen ist möglich | Verlässlicher Nachweis, ohne Sackgasse | 2026-12-24 |
| Abgestuftes, endgültiges Löschen ohne Archiv | Einfacher Start, Schutz passend zum möglichen Verlust | 2026-12-24 |
| Löschen auch per MCP, umgesetzt in PROJ-5 | Wunsch des Betreibers, mit denselben Bestätigungen | 2026-12-24 |
| Änderungen von fremden Webseiten werden abgelehnt | Ohne Anmeldung könnte sonst jede besuchte Webseite Daten löschen | 2026-12-24 |
