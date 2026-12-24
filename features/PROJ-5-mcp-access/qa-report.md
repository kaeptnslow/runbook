# QA-Bericht: PROJ-5 MCP Access (#7)

**Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md)
**Getestet am:** 2026-12-24 · **Commit:** `0a4739f`

## Ergebnis
**Produktionsreif:** Ja
- Akzeptanzkriterien: 21 von 21 bestanden
- Randfälle: 5 von 6 im Betrieb bestanden, EC-6 über Code und automatische Tests (kein echter Neustart)
- Bugs: Critical 0 · High 0 · Medium 1 · Low 6, alle behoben

Ein frischer Kontext, der den Bau nicht kannte, hat geprüft: mit echten HTTP-Aufrufen an den MCP-Zugang, mit Chromium bei 1280 px und 375 px und mit Angriffen aus einer fremden Webseite. Die Befunde wurden behoben und mit Tests abgesichert. Danach liefen alle Checks und alle E2E-Tests gegen den Produktionsbuild.

## Akzeptanzkriterien
- ✅ AC-1: „Connect“ zeigt Adresse, Projekt-ID, eine Konfiguration im Format „mcpServers“ und eine Anweisung für die KI, jeweils mit „Copy“. Bei 375 px gibt es kein seitliches Scrollen.
- ✅ AC-2: Bei unbekannter Projekt-ID (auch bei anderer Schreibweise oder angehängtem Leerzeichen) wird nichts geändert; die Meldung nennt den Grund.
- ✅ AC-3: Fälle mit gleicher Kennung in zwei Projekten bleiben getrennt. Meilensteine fremder Projekte sind nicht erreichbar.
- ✅ AC-4: Die Antwort enthält Name, Zustand und Zahlen je Status.
- ✅ AC-5: Die Namensregeln aus PROJ-2 gelten: doppelt in anderer Schreibweise, 80/81 Zeichen, leer, Zeilenumbruch.
- ✅ AC-6: Mit offenen oder fehlgeschlagenen Fällen nennt die Antwort beide Zahlen und schließt erst nach Bestätigung ab. Ohne solche Fälle wird direkt abgeschlossen. Wiederöffnen geht.
- ✅ AC-7: Bis 100 Fälle (auch mit Höchstinhalt) werden gespeichert, alles oder nichts. Ab 101 wird nichts gespeichert, die Meldung nennt die Grenze. Die Antwort trennt neue, geänderte und unveränderte Fälle.
- ✅ AC-8: Bei einer vorhandenen Kennung wird der Fall aktualisiert; weggelassene Angaben bleiben. Ohne Kennung wird abgelehnt.
- ✅ AC-9: Geänderte Vorbereitung oder Schritte setzen den Fall auf „Open“ (Herkunft „instructions-changed“). Andere Änderungen behalten das Ergebnis.
- ✅ AC-10: Fälle, die in der Eintragung fehlen, bleiben unverändert.
- ✅ AC-11: Bei unbekanntem Meilenstein wird nichts angelegt; die Meldung nennt die vorhandenen Meilensteine.
- ✅ AC-12: Die Antwort enthält Kennung, Titel, Anleitung, Status, Kommentar, Zeitpunkt, Herkunft, Bildanzahl und Stand-Merkmal. Lange Listen kommen in Abschnitten mit `hasMore` und `nextOffset`.
- ✅ AC-13: Die Bilder der aktuellen Bewertung kommen als MCP-Bildinhalt, mit `includeHistory` auch die früheren.
- ✅ AC-14: Die Liste zeigt „Ready for retest: <Notiz>“, die volle Notiz steht in den Details. Der frühere Kommentar und die Bilder bleiben im Verlauf. Nach der nächsten Bewertung verschwindet der Hinweis.
- ✅ AC-15: Die Liste zeigt „Set via MCP: <Begründung>“, der Verlauf die Herkunft „MCP“.
- ✅ AC-16: Abgelehnt wird eine Notiz, die fehlt, leer ist, nur aus unsichtbaren Zeichen besteht oder 5.001 Zeichen hat. Genau 5.000 Zeichen (auch Emoji) gehen.
- ✅ AC-17: Neu bewertet, Kommentar geändert, neues Bild oder fehlendes Stand-Merkmal: Die Antwort lehnt ab und enthält den aktuellen Stand.
- ✅ AC-18: Die Vorschau löscht nichts und nennt Zahlen und „cannot be undone“. Die Bestätigung löscht samt Verlauf und Bilddateien; Bildadressen liefern danach 404.
- ✅ AC-19: Das Projekt wird nur mit exakt wiederholter ID gelöscht, abgeschlossene Meilensteine werden mitgelöscht.
- ✅ AC-20: Im abgeschlossenen Meilenstein werden Eintragen, Umbenennen, Status setzen und Löschen abgelehnt, jeweils mit Grund. Wiederöffnen geht.
- ✅ AC-21: Abgelehnt werden:
  - fremder Origin, `Origin: null`, `Sec-Fetch-Site` cross-site/same-site und fremder Host (DNS-Rebinding) → 403
  - `text/plain`, Formulare und fehlender Content-Type → 415
  - andere Methoden als POST → 405
  - Kein CORS. Im Browser scheiterten `fetch`, `sendBeacon` und Formular einer fremden Seite.

## Edge Cases
- ✅ EC-1: Wiederholtes Eintragen ergibt „unchanged“, wiederholtes Status-Setzen „alreadySet“ ohne zweiten Verlaufseintrag. Ein zweiter Meilenstein wird abgelehnt, wiederholtes Abschließen ändert nichts.
- ✅ EC-2: Ändert sich der Inhalt zwischen Vorschau und Bestätigung, auch bei gleichbleibenden Zahlen, wird nichts gelöscht oder abgeschlossen. Die Antwort enthält die neuen Zahlen (nach Behebung von B-1).
- ✅ EC-3: Eine doppelte Kennung, ein zu langer oder fehlender Titel oder eine falsche Art speichert nichts. Die Meldung nennt Fall, Kennung und Grund.
- ✅ EC-4: Speichert der Betreiber den Dialog nach einer MCP-Änderung, meldet er den Konflikt („changed in another window“), und die Eingabe bleibt erhalten.
- ✅ EC-5: Fehlt eine Bilddatei, ist sie unlesbar oder beschädigt, kommt der Fall trotzdem, mit `imageWarnings`.
- ✅ EC-6 (Code und Tests): Es gibt keine Sitzungen. Jede Änderung ist vor der Antwort festgeschrieben (SQLite im WAL-Modus), Befehle lassen sich wiederholen. Ein echter Neustart wurde nicht getestet.

## Bugs (alle behoben)
- **B-1 (Medium):** Bestätigungen beim Löschen und Abschließen prüften nur die Zahlen. Gleiche Zahlen mit ausgetauschtem Inhalt wurden trotzdem gelöscht oder abgeschlossen. Behoben: Das Merkmal umfasst jetzt die betroffenen Fälle und ihren Stand.
- **B-2 (Low):** Eine Notiz aus unsichtbaren Zeichen galt nicht als leer. Behoben.
- **B-3 (Low):** Ein neues Bild änderte das Stand-Merkmal nicht. Behoben.
- **B-4 (Low):** Eine beschädigte Bilddatei wurde als PNG ausgeliefert. Jetzt kommt stattdessen ein Hinweis.
- **B-5 (Low):** Ungültiges Unicode (einzelne Surrogates) wurde still ersetzt, Kennungen konnten zusammenfallen. Solche Eingaben werden jetzt abgelehnt.
- **B-6 (Low):** Die Grenze von 8 MB griff vor 100 Fällen mit Höchstinhalt. Die Grenze liegt jetzt bei 32 MB, und die Meldung nennt sie.
- **B-7 (Low):** Meldungen waren irreführend: falscher Bestätigungswert, fehlender Punkt, Typfehler als „required“. Behoben.

## Sicherheit
- Fremde Webseiten können über den Browser des Betreibers nichts lesen und nichts ändern (siehe AC-21).
- Projekte sind voneinander getrennt. Die Projekt-ID ist laut ADR-003 kein Zugangsschutz; Betrieb nur im lokalen Netzwerk bis PROJ-8.
- XSS-Versuche in Namen, Kennungen und Notizen werden als Text ausgegeben, SQL-artige Eingaben wörtlich behandelt. In keinem Test gab es einen Serverfehler (500).
- Keine Begrenzung der Anfragerate; für das MVP im lokalen Netzwerk nicht vorgesehen.

## Automatisierte Tests
- **Unit und API (Vitest):** `src/app/api/mcp.api.test.ts` mit 37 Tests über alle AC/EC und die QA-Befunde. Dazu `src/lib/mcp.rules.test.ts`, `src/lib/server/database.test.ts` (verschachtelte Einheiten), `src/features/projects/connect.test.tsx` und die Hinweise in `src/features/results/results.test.tsx`. Insgesamt 281 Tests grün.
- **E2E (Playwright, `tests/proj-5-mcp-access.spec.ts`):**
  - „Connect“
  - Eintragen und Status setzen per MCP mit den Hinweisen in der Liste
  - Abwehr fremder Seiten

  Alle 26 E2E-Tests von PROJ-1 bis PROJ-5 sind grün gegen den Produktionsbuild. Auf dem Dev-Server scheitert der PROJ-1-Test „AC-13: the case title toggles its details“ (Klick vor dem Laden der Seite). Das ist unabhängig von PROJ-5.

## Screenshots
![Fallliste: „Ready for retest“ und „Set via MCP“ mit Notiz](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-7/1798118619-proj5-list.png?raw=true)
![Fallliste bei 375 px](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-7/1798118621-proj5-list-mobile.png?raw=true)
![Projektseite mit „Connect“](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-7/1798118624-proj5-project.png?raw=true)
