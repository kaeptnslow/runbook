# Design: PROJ-5 MCP Access

**Spec:** [spec.md](spec.md)

## A) Komponenten
```
Projektseite (PROJ-2)
+-- Kopf: zusätzlich „Connect" (neben „Edit")
+-- Dialog „Connect" (AC-1)
    +-- Adresse des MCP-Zugangs (aus der Adresse, unter der die Seite geöffnet ist), „Copy"
    +-- Projekt-ID, „Copy"
    +-- fertige Konfiguration zum Kopieren (Format „mcpServers"), „Copy"
    +-- kurzer Hinweis für die KI des Projekts: welche Projekt-ID sie bei jedem Befehl mitgibt
    +-- Hinweis: ohne Anmeldung nur im lokalen Netzwerk (ADR-003)

Meilensteinseite, Reiter „Manual" (PROJ-3/PROJ-4), Fallzeile
+-- Hinweis „Ready for retest: <Notiz>", wenn ein Projekt den Fall mit Notiz auf „Open" gesetzt hat (AC-14)
+-- Hinweis „Set via MCP: <Begründung>", wenn ein Projekt den Status gesetzt hat (AC-15)
+-- Verlauf: Herkunft „MCP" (vorhanden seit PROJ-4)

MCP-Zugang (ohne Oberfläche), Befehle für die KI der Projekte
+-- list_milestones · create_milestone · rename_milestone · complete_milestone · reopen_milestone
+-- delete_milestone · delete_project
+-- upsert_cases · list_cases · get_case · set_case_status · delete_cases
```

## B) Datenmodell
- **Keine neuen Tabellen.** Alles, was PROJ-5 braucht, gibt es seit PROJ-2 bis PROJ-4:
  - Ein per MCP gesetzter Status ist eine normale Bewertung mit Herkunft „MCP"; Notiz bzw. Begründung stehen im Kommentar dieser Bewertung. Frühere Bewertungen bleiben im Verlauf (Datenmodell, Regel 1).
  - „Ready for retest" ist kein eigenes Feld: Es ist eine Bewertung „Open" mit Herkunft „MCP". Die nächste Bewertung ist neuer und lässt den Hinweis verschwinden.
  - Fälle werden über ihre Kennung im Meilenstein gefunden (eindeutig seit PROJ-3).
- **Stand-Merkmal (AC-17):** Jeder gelesene Fall trägt ein kurzes Merkmal aus Änderungsstand des Falls, neuester Bewertung und Änderungsstand ihres Kommentars. Es wird nicht gespeichert, sondern bei jedem Lesen neu gebildet.
- **Bestätigungsmerkmal (AC-6, AC-18, EC-2):** Die Vorschau beim Löschen und Abschließen nennt die Zahlen und ein Merkmal, das aus Ziel und Zahlen gebildet wird. Der bestätigende Befehl wiederholt es; stimmen die Zahlen nicht mehr, passt das Merkmal nicht. Auch das wird nicht gespeichert.

## C) Technische Entscheidungen
- **MCP in derselben Anwendung, über HTTP (Stack, ADR-001):** Ein Endpunkt `/api/mcp` spricht das MCP-Protokoll (JSON-RPC, „Streamable HTTP") ohne Sitzung: Jede Anfrage steht für sich und wird sofort beantwortet. So überlebt der Zugang jeden Neustart (EC-6), und gängige KI-Werkzeuge verbinden sich mit einer Adresse.
- **Projekt-ID als Pflichtangabe in jedem Befehl (AC-2, AC-3):** Jeder Befehl nennt die Projekt-ID. Meilensteine werden nur innerhalb dieses Projekts gesucht, Fälle nur innerhalb dieser Meilensteine. Eine unbekannte ID führt zu einer Meldung, ohne dass etwas gelesen oder geändert wird.
- **Meilensteine über den Namen (AC-4, AC-11):** Die KI kennt Versionen wie „v1.4", nicht interne Nummern. Gesucht wird mit derselben Schreibweisen-Regel wie bei doppelten Namen (PROJ-2 AC-7). Ein unbekannter Name nennt die vorhandenen Meilensteine.
- **Gleiche Regeln wie die Oberfläche:** Anlegen, Umbenennen, Abschließen, Wiederöffnen, Löschen, Fälle anlegen/ändern und Bewerten laufen über dieselben Bausteine wie die Oberfläche. Grenzen, Schreibschutz (AC-20) und „Anleitung geändert" (AC-9) gelten dadurch genau gleich.
- **Eintragen von Fällen als Einheit (AC-7, AC-8, AC-10, EC-3):** Bis zu 100 Fälle je Befehl, alle in einer Datenbank-Einheit. Vorab wird jeder Fall geprüft (Kennung Pflicht, keine Kennung doppelt, Titel bei neuen Fällen, Grenzen aus PROJ-3). Ein Fehler irgendwo verwirft die ganze Eintragung; die Meldung nennt Fall (Position und Kennung) und Grund. Weggelassene Angaben bleiben, fehlende Fälle bleiben. Die Antwort trennt neue, geänderte und unveränderte Kennungen.
- **Doppelt ankommende Befehle (EC-1):** Eintragen ist über die Kennung von selbst wiederholbar (beim zweiten Mal „unverändert"). Ein Status, der genau so (Status, Text, Herkunft MCP) schon der neueste ist, wird nicht noch einmal eingetragen. Ein zweites Anlegen eines Meilensteins scheitert an der Namensregel und nennt den vorhandenen. Wiederholtes Abschließen oder Wiederöffnen ändert nichts.
- **Status setzen (AC-14 bis AC-17):** Notiz bzw. Begründung ist Pflicht, nicht leer, höchstens 5.000 Zeichen. Der Befehl wiederholt das Stand-Merkmal aus dem letzten Lesen; hat sich der Fall seither geändert, wird abgelehnt und der aktuelle Stand samt neuem Merkmal mitgeschickt.
- **Lesen (AC-12, AC-13, EC-5):** Die Liste kommt in Abschnitten (höchstens 100 Fälle, voreingestellt 50) mit Angabe, ob weitere folgen, und enthält je Fall nur die Zahl der Bilder. Erst der Abruf eines einzelnen Falls liefert die Bilder als MCP-Bildinhalt, den eine KI direkt ansehen kann, auf Wunsch mit dem Verlauf samt früheren Bildern. Fehlt eine Bilddatei, kommt der Fall trotzdem, mit Hinweis auf das Bild.
- **Löschen in zwei Schritten (AC-18, AC-19, EC-2):** Ohne Bestätigungsmerkmal liefert der Befehl nur die Vorschau (Zahlen, „endgültig", Merkmal). Mit Merkmal wird gelöscht, wenn die Zahlen noch stimmen, sonst kommen die neuen Zahlen. Das ganze Projekt verlangt zusätzlich die genau wiederholte Projekt-ID und nimmt abgeschlossene Meilensteine mit. Bilddateien werden danach entfernt (wie PROJ-4).
- **Abschließen (AC-6):** Ohne offene und fehlgeschlagene Fälle sofort. Sonst nennt die Antwort beide Zahlen und ein Merkmal; erst die Wiederholung mit Merkmal schließt ab.
- **Abwehr fremder Webseiten (AC-21):** Jede Anfrage an den Zugang, auch eine lesende, läuft durch die bestehende Prüfung gegen fremde Seiten (PROJ-2 AC-21): Browser-Kennzeichen fremder Herkunft, fremder Host-Name (DNS-Rebinding) und andere Formate als JSON werden abgelehnt, bevor etwas gelesen wird. Andere Methoden als POST werden abgewiesen. Es gibt keine Freigabe für fremde Herkunft (kein CORS).
- **Anzeige in der Liste:** Die Fallzeile zeigt „Ready for retest" bzw. „Set via MCP" mit dem Text, gekürzt auf eine Zeile; der volle Text steht in den Details und im Verlauf.
- **Konflikt mit dem Betreiber (EC-4):** Jede Änderung per MCP erhöht den Änderungsstand des Falls. Speichert der Betreiber danach seinen Dialog, greift die bestehende Prüfung aus PROJ-3 EC-1.

## D) Abhängigkeiten
- Keine neuen Pakete. Das MCP-Protokoll ist für die benötigten Teile (Verbindungsaufbau, Befehlsliste, Befehl ausführen) klein und wird direkt umgesetzt; die Eingaben prüft das vorhandene `zod`.

## E) Backend nötig?
Ja, weil der MCP-Zugang auf dem Server läuft und dieselbe Datenbank mit denselben Regeln liest und ändert.

## Decision Log
- **Eigene, schlanke MCP-Umsetzung** | **Alternative:** offizielles MCP-SDK als Paket | **Abwägung:** kein neues Paket und volle Kontrolle über die Herkunftsprüfung; der benutzte Protokollteil ist klein. Bei neuen Protokollfunktionen muss nachgezogen werden. (2026-12-24)
- **Ohne Sitzung (stateless)** | **Alternative:** Sitzungen mit Kennung | **Abwägung:** übersteht Neustarts, nichts aufzuräumen; Benachrichtigungen vom Server an die KI sind nicht nötig (Nicht-Ziel). (2026-12-24)
- **Projekt-ID in jedem Befehl** | **Alternative:** Projekt-ID in der Adresse | **Abwägung:** Ein Befehl ist für sich verständlich und prüfbar (AC-2); eine Konfiguration genügt für alle Projekte. (2026-12-24)
- **Merkmale statt gespeicherter Vorschauen** | **Alternative:** Vorschau mit Ablaufzeit speichern | **Abwägung:** nichts zu speichern oder aufzuräumen; geänderte Zahlen fallen trotzdem auf (EC-2). (2026-12-24)
- **Notiz und Begründung im Kommentar der Bewertung** | **Alternative:** eigenes Feld | **Abwägung:** Verlauf, Anzeige und Bearbeiten durch den Betreiber funktionieren ohne Umbau. (2026-12-24)

## Umsetzung
- **Endpunkt:** `src/app/api/mcp/route.ts` (nur POST; GET/DELETE antworten 405). Zuerst läuft die bestehende Herkunftsprüfung (`rejectForeignWrite`), dann Größe (8 MB) und JSON.
- **Protokoll:** `src/lib/server/mcp-server.ts` – `initialize`, `ping`, `tools/list`, `tools/call`; Benachrichtigungen erhalten 202 ohne Inhalt, Sammelanfragen werden abgelehnt. Die Eingabeschemata der Befehle entstehen aus den `zod`-Schemata in `src/lib/mcp.schema.ts`.
- **Befehle:** `src/lib/server/mcp-store.ts` nutzt die Bausteine aus `store.ts`, `cases-store.ts` und `results-store.ts`. Neu in `results-store.ts`: `recordMcpResult` (Bewertung mit Herkunft MCP) und `attachmentCounts` (Zahlen für die Vorschau beim Löschen).
- **Regeln ohne Ein-/Ausgabe:** `src/lib/mcp.rules.ts` (Grenzen, Stand-Merkmal, Bestätigungsmerkmal, Notizprüfung, Abschnitte).
- **Verschachtelte Einheiten:** `transaction` in `database.ts` legt bei Aufrufen innerhalb einer laufenden Einheit Sicherungspunkte an. So bilden bis zu 100 Fälle eine einzige Einheit, obwohl jeder Fall über die vorhandenen Bausteine gespeichert wird.
- **Oberfläche:** „Connect" in `src/features/projects/connect-dialog.tsx` (Texte in `connect.ts`); Hinweise „Ready for retest" und „Set via MCP" sowie die Notiz in den Details in `src/features/cases/case-list.tsx`.

### Abweichungen und Ergänzungen
- **Befehlsnamen:** `list_milestones`, `create_milestone`, `rename_milestone`, `complete_milestone`, `reopen_milestone`, `delete_milestone`, `delete_project`, `upsert_cases`, `list_cases`, `get_case`, `set_case_status`, `delete_cases`.
- **Pflichtangabe Stand-Merkmal:** `set_case_status` verlangt das `version`-Feld aus dem letzten Lesen. Fehlt es, wird nichts geändert, und die Antwort enthält den aktuellen Stand samt Merkmal.
- **Wiederholtes Anlegen eines Meilensteins (EC-1):** wird mit der Meldung aus PROJ-2 abgelehnt; die Antwort nennt den vorhandenen Meilenstein.
- **Fehlermeldungen** kommen als Werkzeug-Ergebnis mit `isError`, damit die KI den Grund lesen kann; nur unbekannte Befehle und Protokollfehler sind JSON-RPC-Fehler.
