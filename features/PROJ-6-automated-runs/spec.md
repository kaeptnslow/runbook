# PROJ-6: Automated Runs

## Abhängigkeiten
- Benötigt: PROJ-2 (Projects & Milestones), für Meilensteine, den Reiter „Automated“ und den Schreibschutz
- Benötigt: PROJ-5 (MCP Access), für Eintragen und Lesen
- Ergänzt: die Rückfrage beim Abschließen aus PROJ-2 AC-9 und PROJ-5 AC-6 um fehlgeschlagene Läufe (AC-13)

## User Stories
- Als KI oder Ablauf eines Projekts will ich das Ergebnis eines automatischen Laufs mit wenig Aufwand eintragen, damit es beim Meilenstein steht.
- Als Betreiber will ich je Testlauf den neuesten Stand sehen, damit ich weiß, ob gerade etwas fehlschlägt.
- Als Betreiber will ich fehlgeschlagene Tests mit Meldung lesen, damit ich den Fehler einordnen kann.
- Als Betreiber will ich vor dem Abschließen auf fehlgeschlagene Läufe hingewiesen werden, damit ich sie nicht übersehe.
- Als KI eines Projekts will ich frühere Läufe lesen, damit ich ohne Rückfrage weiterarbeiten kann.

## Nicht enthalten
- Tests ausführen oder anstoßen
- Läufe in der Oberfläche anlegen oder bearbeiten, Berichtsdateien hochladen
- Auswertungen, Trends und Benachrichtigungen
- Automatisches Löschen alter Läufe (PROJ-10)
- Verknüpfung einzelner automatischer Tests mit manuellen Fällen

## Akzeptanzkriterien

### Eintragen per MCP
- [ ] **AC-1** — Angenommen ein offener Meilenstein, wenn das Projekt einen Lauf mit Name (1 bis 80 Zeichen), Kennung (1 bis 100 Zeichen) und den Zahlen für bestanden, fehlgeschlagen und übersprungen einträgt, dann ist er gespeichert. Zeitpunkt, Dauer, Version und Link zum Protokoll sind freiwillig, ohne Zeitpunkt gilt der des Eintragens.
- [ ] **AC-2** — Angenommen Tests sind fehlgeschlagen, wenn der Lauf eingetragen wird, dann gehört zu jedem ein Name und eine Meldung. Passt ihre Anzahl nicht zur Zahl der Fehler, wird nichts gespeichert, und die Meldung nennt den Grund. Ausgenommen ist AC-3.
- [ ] **AC-3** — Angenommen mehr als 100 Tests sind fehlgeschlagen, wenn der Lauf eingetragen wird, dann genügen Einzelheiten zu 100 davon, und Runbook zeigt zum Beispiel „100 of 250 failures shown“.
- [ ] **AC-4** — Angenommen das Projekt gibt auch bestandene oder übersprungene Tests einzeln an, wenn der Lauf geöffnet wird, dann sind sie dort einsehbar.
- [ ] **AC-5** — Angenommen die Kennung ist im Meilenstein schon vorhanden, wenn sie mit demselben Namen erneut eingetragen wird, dann wird der Lauf vollständig ersetzt. Mit einem anderen Namen wird sie abgelehnt, und die Meldung nennt den Grund.
- [ ] **AC-6** — Angenommen ein Lauf ist abgebrochen, etwa weil der Build scheiterte, wenn er mit einer Meldung als abgebrochen eingetragen wird, dann zeigt Runbook „Did not finish“ samt Meldung und behandelt ihn wie einen fehlgeschlagenen. Ein nicht abgebrochener Lauf ohne einen einzigen Test wird abgelehnt.
- [ ] **AC-7** — Angenommen ein Lauf wird eingetragen, wenn er gespeichert ist, dann bleiben alle manuellen Fälle und ihr Fortschrittsbalken unverändert.

### Anzeige
- [ ] **AC-8** — Angenommen es gibt Läufe, wenn der Reiter „Automated“ geöffnet wird, dann steht je Name eine Zeile mit dem neuesten Lauf: Ergebnis, Zahlen, Zeitpunkt und, falls angegeben, Dauer und Version. Fehlgeschlagene stehen oben, sonst gilt alphabetische Reihenfolge.
- [ ] **AC-9** — Angenommen eine Zeile, wenn sie gewählt wird, dann klappen die fehlgeschlagenen Tests mit Meldung und, falls angegeben, der Link zum Protokoll auf.
- [ ] **AC-10** — Angenommen es gibt ältere Läufe eines Namens, wenn „History“ gewählt wird, dann erscheinen sie, der neueste zuerst, jeweils mit ihren Einzelheiten.
- [ ] **AC-11** — Angenommen bei mindestens einem Namen ist der neueste Lauf fehlgeschlagen, wenn der Meilenstein geöffnet wird, dann zeigt der Reiter die Zahl dieser Namen, zum Beispiel „Automated · 1 failed“. Ist deren neuester Lauf bestanden, verschwindet der Hinweis.
- [ ] **AC-12** — Angenommen es gibt keine Läufe, wenn der Reiter geöffnet wird, dann stehen dort „No automated runs yet“ und ein Hinweis auf „Connect“ aus PROJ-5.

### Abschließen, Lesen, Löschen
- [ ] **AC-13** — Angenommen der neueste Lauf mindestens eines Namens ist fehlgeschlagen, wenn der Meilenstein abgeschlossen werden soll, dann nennt die Rückfrage diese Läufe, in der Oberfläche und per MCP, auch wenn kein manueller Fall offen ist. Erst nach Bestätigung wird abgeschlossen. Gibt es keine Läufe, erscheint dazu kein Hinweis.
- [ ] **AC-14** — Angenommen ein Projekt fragt die Läufe eines Meilensteins ab, wenn der Befehl ankommt, dann erhält es den neuesten Lauf je Name und auf Wunsch Verlauf und Einzelheiten. Lange Listen kommen in Abschnitten.
- [ ] **AC-15** — Angenommen ein Lauf soll gelöscht werden, wenn das in der Oberfläche nach einer Rückfrage oder per MCP in zwei Schritten wie in PROJ-5 AC-18 bestätigt ist, dann ist er mit allen Einzelheiten endgültig entfernt.
- [ ] **AC-16** — Angenommen ein abgeschlossener Meilenstein, wenn ein Lauf eingetragen, ersetzt oder gelöscht werden soll, dann wird das abgelehnt, und die Meldung nennt den Grund. Lesen bleibt möglich.
- [ ] **AC-17** — Angenommen Runbook wird neu gestartet oder aktualisiert, wenn es wieder läuft, dann sind alle Läufe mit Einzelheiten vorhanden.

## Randfälle
- **EC-1** — Angenommen derselbe Lauf kommt doppelt oder gleichzeitig an, wenn er verarbeitet wird, dann bleibt genau ein Eintrag.
- **EC-2** — Angenommen ein älterer Lauf kommt nach einem neueren an, wenn er gespeichert wird, dann entscheidet der Zeitpunkt des Laufs, und der ältere steht im Verlauf. Bei gleichem Zeitpunkt zählt der zuletzt eingetragene.
- **EC-3** — Angenommen eine Fehlermeldung ist länger als 5.000 Zeichen, wenn der Lauf eingetragen wird, dann wird sie gekürzt und als gekürzt gekennzeichnet, und der Lauf wird gespeichert.
- **EC-4** — Angenommen zwei Namen unterscheiden sich nur in Groß- und Kleinschreibung oder Leerzeichen am Rand, wenn sie angezeigt werden, dann gelten sie als ein Name.
- **EC-5** — Angenommen Name, Meldung oder Link enthält HTML, Skriptcode oder eine Adresse mit `javascript:`, wenn der Lauf angezeigt wird, dann erscheint alles als reiner Text, und anklickbar sind nur Adressen mit `http://` und `https://`.
- **EC-6** — Angenommen die Rückfrage zum Abschließen ist offen und ein neuer Lauf kommt an, wenn bestätigt wird, dann wird nicht abgeschlossen, und die Rückfrage zeigt den neuen Stand.
- **EC-7** — Angenommen der neueste Lauf eines Namens wird gelöscht, wenn das gespeichert ist, dann rückt der nächstältere nach, und Zeile und Reiter stimmen.
- **EC-8** — Angenommen der angegebene Zeitpunkt liegt mehr als 5 Minuten in der Zukunft oder ist ungültig, wenn der Lauf eingetragen wird, dann wird nichts gespeichert, und die Meldung nennt den Grund.

## Offene Fragen
- Keine

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Zahlen für alles, Einzelheiten nur bei Fehlern | Spart Zeit und Tokens, das vollständige Protokoll ist über den Link erreichbar | 2026-12-24 |
| Eine Zeile je Name mit dem neuesten Lauf | Übersicht trotz vieler Läufe, Älteres steht im Verlauf | 2026-12-24 |
| Fehlgeschlagene Läufe warnen beim Abschließen, sperren aber nicht | Runbook hält fest, die Entscheidung liegt beim Betreiber und seinen Projekten | 2026-12-24 |
| Der Fortschrittsbalken zählt nur manuelle Fälle | Manuell und automatisch bleiben getrennt | 2026-12-24 |
| Abgebrochene und leere Läufe gelten nie als bestanden | Sonst sähe ein gescheiterter Build aus wie ein Erfolg | 2026-12-24 |
| Dieselbe Kennung mit anderem Namen wird abgelehnt | Schützt davor, dass ein Lauf einen anderen unbemerkt ersetzt | 2026-12-24 |
