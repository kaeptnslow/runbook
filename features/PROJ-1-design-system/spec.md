# PROJ-1: Design System

## Abhängigkeiten
- Keine Features. Issue #1 (Startseite) sollte vorher gemergt sein, weil beide dieselben Dateien ändern.

## User Stories
- Als Betreiber will ich das Aussehen an einer Stelle ändern, damit ich nicht jede Seite einzeln anpassen muss.
- Als Betreiber will ich alle Farben und Bausteine in Hell und Dunkel auf einer Seite sehen, damit ich eine Änderung sofort beurteilen kann.
- Als Betreiber will ich zwischen System, Light und Dark wechseln, damit die Anzeige zur Umgebung passt.
- Als Betreiber will ich den Status eines Falls auf einen Blick erkennen, damit ich Listen schnell abarbeiten kann.
- Als KI, die spätere Features baut, will ich fertige Bausteine vorfinden, damit alle Seiten gleich aussehen.

## Nicht enthalten
- Farben in der App einstellen
- Navigation und App-Rahmen (PROJ-2)
- Echte Testfälle, Speichern von Ergebnissen, Einfügen von Screenshots (PROJ-3, PROJ-4). Die Übersicht nutzt Beispieldaten.
- Weitere Farbthemen neben Hell und Dunkel

## Akzeptanzkriterien

### Eine Quelle
- [ ] **AC-1** — Angenommen ein Farbwert, der Radius oder die Schrift wird in der zentralen Datei geändert, wenn die Anwendung neu geladen wird, dann zeigen alle Seiten und Bausteine den neuen Wert, ohne dass eine weitere Datei geändert wurde.
- [ ] **AC-2** — Angenommen eine Seite oder ein Baustein enthält einen festen Farbwert, wenn die automatischen Prüfungen laufen, dann schlagen sie fehl und nennen die Datei.
- [ ] **AC-3** — Angenommen die Übersichtsseite ist geöffnet, wenn man die Farben mit `docs/design-system.md` vergleicht, dann stimmen alle Werte in Hell und Dunkel überein.
- [ ] **AC-4** — Angenommen eine Textfarbe hat weniger als 4,5:1 oder ein Feld- bzw. Fokusrahmen weniger als 3:1 Kontrast zu seinem vorgesehenen Hintergrund, wenn die automatischen Prüfungen laufen, dann schlagen sie fehl und nennen Farbpaar, Modus und gemessenen Wert.
- [ ] **AC-5** — Angenommen eine Seite wird geöffnet, wenn man die Netzwerkanfragen prüft, dann werden Inter und JetBrains Mono von Runbook selbst geladen und keine Anfrage geht an fremde Server.

### Hell und Dunkel
- [ ] **AC-6** — Angenommen es wurde noch nichts gewählt, wenn Runbook geöffnet wird, dann steht der Umschalter auf „System“ und die Anzeige folgt dem Gerät, auch wenn dieses währenddessen wechselt.
- [ ] **AC-7** — Angenommen der Betreiber wählt „Light“ oder „Dark“, wenn er die Seite neu lädt, dann bleibt die Wahl in diesem Browser erhalten, und die andere Fassung blitzt beim Laden nicht auf.

### Übersichtsseite
- [ ] **AC-8** — Angenommen der Betreiber ist auf der Startseite, wenn er den Link „Design System“ wählt, dann öffnet sich `/design-system` mit Farben samt Namen und Werten, Schriftgrößen, Abständen, Radius und allen Bausteinen aus AC-10 bis AC-14.
- [ ] **AC-9** — Angenommen die Übersichtsseite ist geöffnet, wenn das Fenster mindestens 1024 px breit ist, dann stehen Hell und Dunkel nebeneinander, darunter untereinander, unabhängig vom Umschalter.

### Bausteine
- [ ] **AC-10** — Angenommen die Übersichtsseite ist geöffnet, wenn man die Grundbausteine ansieht, dann sind Knöpfe (Haupt, neutral, Löschen), Eingabefeld, Textfeld, Auswahl, Reiter, Dialog, Menü und Meldung zu sehen, jeweils mit ihren Zuständen: normal, deaktiviert und, wo zutreffend, fehlerhaft.
- [ ] **AC-11** — Angenommen ein Status wird angezeigt, wenn er Passed, Failed, Skipped oder Open ist, dann zeigt er Symbol, Wort und Farbe nach `docs/design-system.md`.
- [ ] **AC-12** — Angenommen ein Meilenstein hat 1 Passed, 1 Failed, 1 Skipped und 3 Open, wenn der Fortschritt angezeigt wird, dann zeigt der Balken die Anteile in Statusfarben und darunter steht „1 passed, 1 failed, 1 skipped, 3 open“.
- [ ] **AC-13** — Angenommen eine Fallzeile mit Beispieldaten, wenn man den Titel wählt, dann klappen die Details auf und zu. Die Zeile zeigt Status, Titel und die Knöpfe Passed, Failed und Skipped mit beschreibenden Namen für Vorleseprogramme.
- [ ] **AC-14** — Angenommen eine Liste lädt, ist leer oder konnte nicht geladen werden, wenn sie angezeigt wird, dann erscheinen Platzhalterzeilen, ein Satz mit nächstem Schritt bzw. eine Fehlermeldung mit „Try again“.

### Bedienung
- [ ] **AC-15** — Angenommen der Betreiber nutzt nur die Tastatur, wenn er durch die Übersichtsseite geht, dann erreicht er jedes aktive Bedienelement und sieht immer den blauen Fokusrahmen.
- [ ] **AC-16** — Angenommen ein Bildschirm mit 375 px Breite, wenn eine Seite geöffnet wird, dann gibt es kein seitliches Scrollen, und Knöpfe und Eingabefelder sind mindestens 44 px hoch.

### Farbe und Wiedererkennung
- [ ] **AC-17** — Angenommen eine Seite ist geöffnet, wenn man die Navigation ansieht, dann ist sie in Hell und Dunkel dunkelblau, zeigt oben das Logo neben „Runbook“, und der aktive Eintrag ist hervorgehoben. Am Handy trägt die obere Leiste dieselbe Farbe und das Logo.
- [ ] **AC-18** — Angenommen ein Projekt wird angezeigt, wenn man Navigation, Startseite und Projektseite vergleicht, dann trägt es überall dieselbe farbige Kachel mit seinem Anfangsbuchstaben, und die Farbe bleibt auch nach Neustart und Umbenennung gleich.
- [ ] **AC-19** — Angenommen eine Fallzeile, wenn man die Knöpfe Passed, Failed und Skipped ansieht, dann haben ihre Symbole die Statusfarbe, und der gewählte Knopf ist mit Rahmen, Fläche und Text in seiner Statusfarbe hervorgehoben.
- [ ] **AC-20** — Angenommen Runbook ist im Browser geöffnet, wenn man den Tab ansieht, dann zeigt er das Logo als Symbol: ein blaues Buch mit violettem Rücken und hellem Haken. Für Lesezeichen auf Handy und Tablet gibt es dasselbe Symbol in 180 px.

## Randfälle
- **EC-1** — Angenommen der Browser erlaubt kein Speichern, wenn „Dark“ gewählt wird, dann gilt die Wahl bis zum Neuladen, danach wieder „System“, ohne Fehlermeldung.
- **EC-2** — Angenommen die gespeicherte Wahl ist ungültig, wenn Runbook geöffnet wird, dann gilt „System“.
- **EC-3** — Angenommen ein Falltitel hat 200 Zeichen, wenn er bei 375 px angezeigt wird, dann bricht er um und verdeckt weder Status noch Knöpfe.
- **EC-4** — Angenommen ein Meilenstein hat keine Fälle, wenn der Fortschritt angezeigt wird, dann bleibt der Balken leer und darunter steht „No cases yet“.
- **EC-5** — Angenommen die Schriftdateien laden nicht, wenn eine Seite geöffnet wird, dann erscheint der Text sofort in einer Systemschrift.
- **EC-6** — Angenommen das Gerät verlangt reduzierte Bewegung, wenn Bausteine auf- oder zuklappen, dann geschieht das ohne Animation.
- **EC-7** — Angenommen ein Projektname beginnt mit einem Satzzeichen, wenn die Kachel angezeigt wird, dann steht dort der erste Buchstabe oder die erste Ziffer, ohne beides ein „#“.
- **EC-8** — Angenommen es gibt mehr Projekte als Kachelfarben, wenn sich eine Farbe wiederholt, dann bleibt jedes Projekt am Namen neben der Kachel erkennbar.

## Offene Fragen
- Keine

## Entscheidungen

### Produktentscheidungen
| Entscheidung | Begründung | Datum |
|---|---|---|
| Design wird über eine zentrale Datei geändert, nicht in der App | Ein Nutzer, seltene Änderungen, in Git nachvollziehbar | 2026-12-24 |
| Kontrast wird automatisch geprüft | Eine spätere Farbänderung soll Texte nicht unbemerkt unlesbar machen | 2026-12-24 |
| Umschalter mit System, Light und Dark, Wahl je Browser | Schneller Wechsel ohne Geräteeinstellung und ohne Datenbank | 2026-12-24 |
| Umschalter und Link liegen zunächst auf Start- und Übersichtsseite | Die Navigation entsteht erst mit PROJ-2 | 2026-12-24 |
| Mehr Farbe: dunkelblaue Navigation, Projektkacheln, Statusfarben an den Bewertungsknöpfen, neues Logo und Favicon | Wunsch des Betreibers, anhand eines Entwurfs freigegeben. Ersetzt die rein neutralen Flächen | 2026-12-27 |
| Projektkacheln nur in Blau, Violett, Türkis und Magenta | Grün, Rot und Gelb bleiben dem Status vorbehalten | 2026-12-27 |
| Fallzeile nur als Baustein mit Beispieldaten | Speichern und Bewerten gehören zu PROJ-3 und PROJ-4 | 2026-12-24 |
