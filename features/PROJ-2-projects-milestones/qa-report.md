# QA-Bericht: PROJ-2 Projects & Milestones (#4)

**Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md)
**Getestet am:** 2026-12-24 · **Commit:** `dcd3691`

## Ergebnis
**Produktionsreif:** Ja
- Akzeptanzkriterien: 22 von 22 bestanden. Einschränkungen: AC-9, AC-13 und EC-4 nur ohne Fälle prüfbar, AC-22 lokal gemessen (siehe unten).
- Bugs: Critical 0 · High 0 · Medium 0 · Low 0 offen. Sechs Befunde der unabhängigen Prüfung wurden behoben (B-1 bis B-6).

Geprüft wurde zweimal: erst selbst, dann unabhängig in frischem Kontext. Grundlage war der Produktions-Build mit Chromium bei 375 und 1440 px, dazu Aufrufe der Schnittstelle direkt.

## Akzeptanzkriterien
- ✅ AC-1: Aus „Web Shop“ wird der Vorschlag `web-shop`. Die ID lässt sich vor dem Speichern ändern und folgt danach dem Namen nicht mehr.
- ✅ AC-2: Ungültige Namen (leer, 81 Zeichen) und IDs (`a`, 41 Zeichen, `A-b`, `-ab`, `a--b`, `a_b`, `ä-b`) werden abgelehnt. Der Grund steht am Feld, angelegt wird nichts.
- ✅ AC-3: Bei vergebener ID erscheint „This ID is already in use“ am ID-Feld, angelegt wird nichts.
- ✅ AC-4: Beim Bearbeiten ist die ID sichtbar, aber gesperrt. Eine per Schnittstelle mitgeschickte ID wird ignoriert.
- ✅ AC-5: „Copy ID“ legt die ID in die Zwischenablage, der Knopf zeigt „Copied“.
- ✅ AC-6: Meilensteine wie „v1.4“ oder „Beta“ erscheinen als „Open“ auf der Projektseite und in der Navigation.
- ✅ AC-7: Derselbe Name in anderer Schreibweise wird abgelehnt, auch beim Umbenennen und auch „Straße“/„STRASSE“. In anderen Projekten ist er erlaubt.
- ✅ AC-8: Ein umbenannter Meilenstein heißt überall neu (Liste, Navigation, Titel). Adresse und Inhalt bleiben gleich.
- ✅ AC-9: Ohne offene oder fehlgeschlagene Fälle wird direkt abgeschlossen. Den Fall mit Fällen gibt es erst ab PROJ-3/4; die Rückfrage samt Zahlenvergleich ist in Server und Dialog umgesetzt.
- ✅ AC-10: Ein abgeschlossener Meilenstein lehnt Umbenennen und Löschen ab, in der Oberfläche und per Schnittstelle (409). Der Grund lautet „This milestone is completed. Reopen it to make changes.“
- ✅ AC-11: „Reopen“ öffnet ihn wieder, mit unverändertem Namen.
- ✅ AC-12: Ein leerer Meilenstein wird nach einfacher Rückfrage („The milestone is empty.“) gelöscht.
- ✅ AC-13: Ein abgeschlossener Meilenstein ist erst nach dem Wiederöffnen löschbar. Den Text mit Zahlen und „cannot be undone“ gibt es; mit echtem Inhalt prüfbar ab PROJ-3/6.
- ✅ AC-14: Die Rückfrage nennt Meilensteine (davon abgeschlossene), Fälle und Läufe. Der Knopf wird erst bei exakt eingetippter ID aktiv. Danach sind Projekt und alle Meilensteine aus der Datenbank entfernt.
- ✅ AC-15: Projekte stehen alphabetisch (ohne Rücksicht auf Groß- und Kleinschreibung, Zahlen numerisch) mit offenen Meilensteinen und „No cases yet“.
- ✅ AC-16: „No projects yet …“ bzw. „No milestones yet.“ erscheint jeweils mit Knopf zum Anlegen.
- ✅ AC-17: Die Navigation zeigt alle Projekte, die offenen Meilensteine neuester zuerst, und hebt die aktuelle Seite hervor (`aria-current`). Unten stehen Umschalter und „Design System“.
- ✅ AC-18: Bei 375 px öffnet der Menüknopf die Navigation, nach der Auswahl schließt sie sich. Es gibt kein waagrechtes Scrollen.
- ✅ AC-19: Die Meilensteinseite zeigt Projekt, Name, Zustand sowie „Manual“ und „Automated“, jeweils mit Hinweis.
- ✅ AC-20: Nach einem Neustart des Produktionsservers sind alle 20 Projekte und 200 Meilensteine vorhanden. Spätere Aktualisierungen ergänzen das Schema über Versionsnummern.
- ✅ AC-21: Abgelehnt werden fremde Origin, `Origin: null`, ein anderer Port, `Sec-Fetch-Site: cross-site/same-site`, Formulare und `text/plain` (403/415), außerdem Einbetten (B-1) und DNS-Rebinding (B-2). In allen Fällen bleibt der Datenbestand unverändert.
- ✅ AC-22: Mit 20 Projekten × 10 Meilensteinen auf dem Produktions-Build, gemessen über 5 Aufrufe im Browser: Startseite höchstens 81 ms, Projektseite höchstens 51 ms. Nicht auf dem Zielserver gemessen, weil der hier nicht erreichbar ist.

## Edge Cases
- ✅ EC-1: Ein Doppelklick auf „Create“ ergibt einen Eintrag. Zwei gleichzeitige Anfragen ergeben 201 und 409.
- ✅ EC-2: Bei 20 gleichzeitigen Anlagen mit derselben ID gibt es 1×201 und 19×409 „This ID is already in use“.
- ✅ EC-3: Wird umbenannt, nachdem in einem anderen Fenster abgeschlossen wurde, kommt die Ablehnung mit Grund. Die Eingabe bleibt erhalten.
- ✅ EC-4: Hat sich beim Löschen eines Projekts der Inhalt geändert, wird nichts gelöscht und die Rückfrage zeigt die neuen Zahlen. Für Meilensteine (Abschließen, Löschen) antwortet die Schnittstelle bei veralteten Zahlen mit 409 und den neuen Zahlen.
- ✅ EC-5: Gelöschte oder unbekannte Projekte und Meilensteine zeigen „Not found“ mit Link zur Startseite, mit Status 404 (nach B-5).
- ✅ EC-6: Bei Netzwerkfehler oder Serverfehler bleibt die Eingabe erhalten und „Try again“ speichert.
- ✅ EC-7: „???“ ergibt ein leeres ID-Feld, „Prüfung“ ergibt `pruefung`.
- ✅ EC-8: Verweigert der Browser die Zwischenablage, wird die ID markiert und ein Hinweis erscheint.
- ✅ EC-9: HTML und Skript in Namen erscheinen als Text, in Titel, Navigation und Listen.

## Bugs
Alle behoben in `dcd3691`:
- **B-1 (High, behoben):** Clickjacking: Runbook ließ sich unsichtbar in fremde Seiten einbetten, ein Klick schloss einen Meilenstein ab.
  - Fix: `X-Frame-Options: DENY`, `frame-ancestors 'none'`, `nosniff` und `Referrer-Policy`.
- **B-2 (Medium, behoben):** DNS-Rebinding umging die Herkunftsprüfung.
  - Fix: Änderungen nur noch unter lokalen Namen; weitere Namen über `RUNBOOK_ALLOWED_HOSTS`.
- **B-3 (Low, behoben):** Namen nahmen unsichtbare Zeichen und Richtungswechsel an, etwa einen Namen aus nur einem Zero-Width-Space.
- **B-4 (Low, behoben):** Die Größe einer Anfrage war nicht begrenzt; 50 MB JSON ließen den Speicher auf über 1 GB wachsen. Jetzt gilt eine Grenze von 16 KB mit Antwort 413.
- **B-5 (Low, behoben):** „Not found“ kam mit Status 200, weil die Ladeseite das Streaming früh begann. Die Ladeseite auf oberster Ebene ist entfernt.
- **B-6 (Low, behoben):** „Straße“ und „STRASSE“ galten als verschiedene Namen.

## Sicherheit
- Kein Zugriff aus fremden Webseiten: Herkunftsprüfung, nur JSON, Hostprüfung, Schutz gegen Einbetten.
- SQL-Injection: Alle Abfragen sind parametrisiert, Eingaben werden wörtlich gespeichert.
- XSS: Namen werden immer als Text ausgegeben.
- Keine Secrets im Client, keine Stacktraces in Antworten.
- Anmeldung und Rollen gibt es bewusst nicht (ADR-003). Jedes Gerät im lokalen Netzwerk darf ändern.
- Ohne Ratenbegrenzung, für den MVP nicht verlangt.

## Automatisierte Tests
- **Unit/Integration (Vitest):** 134 Tests grün. Davon für PROJ-2: Regeln für ID, Namen und Herkunft, alle Regeln der Datenhaltung, Schnittstelle inklusive fremder Anfragen und Doppelanlage, Dialoge (Vorschlag, Feldfehler, Try again, Copy ID, Projekt löschen, EC-4) und Startseite.
- **E2E (Playwright):** `tests/proj-2-projects-milestones.spec.ts` mit 5 Abläufen, grün auf Desktop und Handy.
  - Die PROJ-1-Tests sind an die Navigation angepasst.
  - `PROJ-1 AC-13` (Desktop) schlägt in dieser Umgebung fehl, auf dem unveränderten `main` ebenso. Ursache ist vermutlich der Versionsunterschied zwischen Playwright 1.66 im Projekt und dem installierten Browser 1.65; die Funktion selbst klappt im Browser.
  - Für den Lauf war eine lokale Konfiguration nötig, die diesen Browser verwendet. Sie ist nicht eingecheckt.

## Screenshots
![Startseite: Projekte alphabetisch mit offenen Meilensteinen](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-4/1798110871-start-page.png?raw=true)
![Projektseite mit ID, Copy ID, offenen und abgeschlossenen Meilensteinen](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-4/1798110874-project-page.png?raw=true)
![Abgeschlossener Meilenstein: schreibgeschützt, Reiter Manual und Automated](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-4/1798110876-milestone-completed.png?raw=true)
![Not found für gelöschte Links](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-4/1798110879-not-found.png?raw=true)
![Startseite auf 375 px mit Menüknopf](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-4/1798110881-start-page-mobile.png?raw=true)
![Design System im neuen Rahmen](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-4/1798110884-design-system.png?raw=true)
