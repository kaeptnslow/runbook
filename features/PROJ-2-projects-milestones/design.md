# Design: PROJ-2 Projects & Milestones

**Spec:** [spec.md](spec.md)

## A) Komponenten
```
App-Rahmen (jede Seite, auch Design System)
+-- Navigation links (am Handy: Menüknopf oben links, schließt nach der Auswahl)
|   +-- „Runbook" (Link zur Startseite)
|   +-- je Projekt (alphabetisch): Name, darunter offene Meilensteine, neuester zuerst, mit Stand „x/y"
|   +-- unten: Umschalter System / Light / Dark und Link „Design System"
|   +-- aktuelle Seite hervorgehoben
+-- Inhalt

Startseite „Projects"
+-- Kopf: Titel, rechts „Create project"
+-- je Projekt (alphabetisch): Name, ID, offene Meilensteine mit Fortschritt („No cases yet")
|   +-- ohne Meilenstein: „No milestones yet" mit „Create milestone"
+-- ohne Projekt: „No projects yet" mit „Create project"

Projektseite
+-- Kopf: „Projects" › Projektname, ID mit „Copy ID", „Edit", „Delete project", rechts „Create milestone"
+-- Offene Meilensteine (Zeilen: Name, Zustand, Fortschritt, Menü Rename / Complete / Delete)
+-- Abgeschlossene Meilensteine (Zeilen mit „Reopen")
+-- ohne Meilenstein: „No milestones yet" mit „Create milestone"

Meilensteinseite
+-- Kopf: Projekt › Name, Zustand (Open / Completed), Aktionen Rename, Complete bzw. Reopen, Delete
+-- Hinweis bei abgeschlossenem Meilenstein: schreibgeschützt, „Reopen" zum Ändern
+-- Reiter „Manual" („No test cases yet") und „Automated" („No automated runs yet")

Dialoge
+-- Projekt anlegen (Name, ID mit Vorschlag) · Projekt umbenennen (ID nur sichtbar)
+-- Meilenstein anlegen · umbenennen
+-- Abschließen mit offenen/fehlgeschlagenen Fällen (nennt beide Zahlen)
+-- Meilenstein löschen: leer = einfache Rückfrage, mit Inhalt = Zahlen + „endgültig"
+-- Projekt löschen: alle Zahlen, Löschknopf erst aktiv nach exakt eingetippter ID

„Not found" für gelöschte oder unbekannte Projekte und Meilensteine, mit Link zur Startseite
```

## B) Datenmodell
**Projekt:** ID (lesbar, fest, eindeutig, 2–40 Zeichen), Name (1–80 Zeichen), Anlagezeitpunkt.

**Meilenstein:** laufende Nummer (für die Adresse), Projekt, Name (1–80 Zeichen), Vergleichsschlüssel des Namens (klein geschrieben, für „kein Name doppelt im Projekt, unabhängig von Groß- und Kleinschreibung"), Zustand (offen / abgeschlossen), Anlage- und Abschlusszeitpunkt.

- Meilensteine gehören fest zu einem Projekt. Wird das Projekt gelöscht, verschwinden alle seine Meilensteine mit (auch abgeschlossene).
- Fälle und Läufe gibt es erst mit PROJ-3, PROJ-4 und PROJ-6. Bis dahin sind alle Zahlen null. Es gibt eine Stelle, an der diese Features ihre Zahlen beisteuern, und eine Prüfung „Meilenstein änderbar?", die sie beim Schreiben von Inhalt nutzen (AC-10).

Gespeichert in: einer SQLite-Datei im Datenordner der App (`RUNBOOK_DATA_DIR`, ohne Angabe `data/` im Projektordner, nicht im Repository). Die Tabellen werden beim ersten Zugriff angelegt; eine Versionsnummer in der Datei erlaubt spätere Erweiterungen ohne Datenverlust (AC-20).

## C) Technische Entscheidungen
- **SQLite über das in Node eingebaute Modul:** Node 26 bringt SQLite mit. Kein zusätzliches Paket, nichts muss beim Installieren übersetzt werden. Die Datei überlebt Neustart und Aktualisierung (AC-20).
- **Seiten lesen direkt auf dem Server:** Startseite, Projektseite, Meilensteinseite und Navigation holen ihre Daten beim Aufruf auf dem Server und kommen fertig im Browser an. Das ist schnell (AC-22) und zeigt immer den aktuellen Stand.
- **Änderungen über eine kleine Schnittstelle (`/api/...`):** Anlegen, Umbenennen, Abschließen, Wiederöffnen und Löschen laufen über klar benannte Adressen. Die Oberfläche ruft sie auf und lädt danach die Seite neu. PROJ-5 kann dieselben Regeln nutzen.
- **Alle Regeln auf dem Server:** Gültigkeit von Name und ID, doppelte IDs und Namen, Schreibschutz abgeschlossener Meilensteine, Bestätigungen beim Abschließen und Löschen. Die Oberfläche zeigt dieselben Gründe am Feld, verlässt sich aber nicht darauf (AC-2, AC-3, AC-7, AC-10, AC-13, AC-14).
- **Gleichzeitige Anfragen:** Jede Änderung läuft als eine Einheit in der Datenbank; eindeutige ID und eindeutiger Name je Projekt werden von der Datenbank selbst erzwungen. Doppelt gesendetes „Create" ergibt genau einen Eintrag, die zweite gleiche ID erhält „This ID is already in use" (EC-1, EC-2). Der Knopf ist während des Speicherns gesperrt.
- **Bestätigung mit erwarteten Zahlen:** Rückfragen schicken die Zahlen mit, die sie gezeigt haben. Weichen die aktuellen Zahlen ab, passiert nichts, und die Rückfrage zeigt die neuen (EC-4). Abschließen ohne offene oder fehlgeschlagene Fälle geschieht direkt (AC-9). Beim Projekt-Löschen muss zusätzlich die ID genau stimmen (AC-14).
- **Schreibschutz:** Umbenennen oder Löschen eines abgeschlossenen Meilensteins wird abgelehnt mit „This milestone is completed. Reopen it to make changes." – auch wenn die Änderung aus einem zweiten Fenster kommt (AC-10, AC-13, EC-3).
- **Schutz vor fremden Webseiten (AC-21):** Jede ändernde Anfrage wird abgelehnt, wenn der Browser meldet, dass sie von einer anderen Seite kommt (Herkunftsangabe passt nicht zur eigenen Adresse oder Kennzeichen „cross-site"). Außerdem nimmt die Schnittstelle nur JSON an, was einfache Formulare fremder Seiten ausschließt. Programme ohne Browser (später MCP) bleiben möglich.
- **ID-Vorschlag:** Aus dem Namen wird klein geschrieben, Umlaute umgeschrieben (ä→ae, ö→oe, ü→ue, ß→ss), andere Akzente entfernt, alles andere zu einzelnen Bindestrichen, höchstens 40 Zeichen. Bleibt nichts übrig, bleibt das Feld leer (AC-1, EC-7). Hat der Betreiber die ID selbst geändert, folgt sie dem Namen nicht mehr.
- **Sortierung:** Projekte alphabetisch ohne Rücksicht auf Groß- und Kleinschreibung, auf Startseite und in der Navigation gleich. Offene Meilensteine neuester zuerst.
- **Stand in der Navigation:** „erledigt/gesamt", erst wenn es Fälle gibt; bis dahin kein Zähler.
- **Copy ID:** Kopiert über die Zwischenablage des Browsers, der Knopf zeigt kurz „Copied". Verweigert der Browser, wird die ID markiert und ein Hinweis „Press Ctrl+C to copy" erscheint (AC-5, EC-8).
- **Fehler beim Speichern:** Die Eingabe bleibt im Dialog, darüber steht, was schiefging, mit „Try again" (EC-6).
- **Reiner Text:** Namen werden immer als Text ausgegeben, nie als HTML (EC-9).
- **Navigation:** Der shadcn-Baustein Sidebar; am Handy öffnet er sich als Seitenleiste und wird nach jeder Auswahl geschlossen (AC-18).

## D) Abhängigkeiten
- Keine neuen Pakete. SQLite ist in Node enthalten, Bausteine kommen aus PROJ-1 und shadcn/ui.

## E) Backend nötig?
Ja, weil Projekte und Meilensteine dauerhaft gespeichert werden und Regeln (eindeutige ID, Schreibschutz, Bestätigungen, Schutz vor fremden Seiten) auf dem Server gelten müssen.

## Decision Log
- **SQLite über das eingebaute Node-Modul** | **Alternative:** Paket `better-sqlite3` | **Abwägung:** Das Paket ist verbreiteter, muss aber beim Installieren übersetzt werden; das eingebaute Modul reicht für einen Nutzer und eine Instanz. (2026-12-24)
- **Schnittstelle unter `/api` statt Server Actions** | **Alternative:** Server Actions von Next.js | **Abwägung:** Server Actions lassen Anfragen ohne Herkunftsangabe ungeprüft durch und sind von außen schwer zu testen; eigene Adressen machen den Schutz (AC-21) prüfbar und sind für PROJ-5 wiederverwendbar. (2026-12-24)
- **Herkunftsprüfung in jeder ändernden Adresse** | **Alternative:** zentral im Proxy von Next.js | **Abwägung:** Prüfung direkt an der Stelle, die ändert, kann nicht umgangen werden; der zusätzliche Aufruf pro Adresse ist klein. (2026-12-24)
- **Navigation auf jeder Seite, auch dem Design System** | **Alternative:** Design System ohne Rahmen | **Abwägung:** AC-17 verlangt die Navigation auf jeder Seite. Umschalter und Link „Design System" ziehen von der alten Startseite in die Navigation, die Tests der Startseite werden entsprechend angepasst. (2026-12-24)
- **Bestätigung über mitgeschickte Zahlen** | **Alternative:** Sperre während die Rückfrage offen ist | **Abwägung:** Ohne Sperre bleibt alles einfach, und neue Inhalte werden trotzdem nie unbemerkt mitgelöscht oder mitabgeschlossen (EC-4). (2026-12-24)

## Umsetzung
- **Datenhaltung:** `src/lib/server/database.ts` (Schema mit Versionsnummer, Einheiten mit `BEGIN IMMEDIATE`), `src/lib/server/db.ts` (eine Verbindung je Prozess, Datei `runbook.db` in `RUNBOOK_DATA_DIR`, sonst `data/`), `src/lib/server/store.ts` (alle Regeln: eindeutige ID, Name je Projekt ohne Rücksicht auf Groß-/Kleinschreibung, Schreibschutz, Bestätigungen mit erwarteten Zahlen).
- **Inhalt von Meilensteinen:** `src/lib/server/milestone-content.ts` liefert bis PROJ-3/PROJ-6 nur Nullen. Dort tragen die Folge-Features ihre Zahlen ein; `requireWritableMilestone` in `store.ts` ist die Schreibschutz-Prüfung für deren Schreibzugriffe.
- **Regeln ohne Ein-/Ausgabe:** `src/lib/slug.rules.ts` (ID-Vorschlag und -Prüfung), `src/lib/names.rules.ts` (Namen), `src/lib/projects.schema.ts` (Zod-Schemas der Anfragen), `src/lib/same-origin.rules.ts` (Schutz vor fremden Webseiten).
- **Schnittstelle:** `src/app/api/projects/…` und `src/app/api/milestones/…`; jede ändernde Adresse ruft zuerst die Herkunftsprüfung auf (`src/lib/server/api.ts`).
- **Oberfläche:** Seiten unter `src/app/` (`page.tsx`, `projects/[projectId]/…`, `not-found.tsx`, `loading.tsx`, `error.tsx`), Bausteine unter `src/features/projects/`, Navigation unter `src/features/navigation/`, Seitenkopf `src/components/page-header.tsx`.

### Abweichungen und Ergänzungen
- **Rahmen auf jeder Seite:** Die Navigation liegt im Root-Layout und damit auch auf der Design-System-Seite. Deren eigener Umschalter bleibt erhalten. Die frühere Startseite (Titel, Umschalter, Link) ist durch die Projektübersicht ersetzt; Umschalter und Link „Design System" stehen jetzt unten in der Navigation. Der Test der Startseite und die PROJ-1-Browsertests (Navigation am Handy erst öffnen) wurden entsprechend angepasst.
- **Fallzeile (PROJ-1) richtet sich nach der eigenen Breite:** Mit der Navigation sind die Fassungen auf der Design-System-Seite schmaler. Die Fallzeile ordnet Titel und Bewertungsknöpfe deshalb nach der Breite ihres Bereichs statt nach der Fensterbreite an, sonst wurde der Titel zusammengedrückt.
- **Abgeschlossene Meilensteine:** „Rename" und „Delete" bleiben sichtbar; ein Klick nennt den Grund („This milestone is completed. Reopen it to make changes.") statt still deaktiviert zu sein (AC-10, AC-13). Die Meilensteinseite zeigt zusätzlich einen Hinweis.
- **Projekt ohne offene, aber mit abgeschlossenen Meilensteinen:** Auf der Startseite steht „No open milestones." mit „Create milestone".
- **Nach dem Anlegen eines Projekts** öffnet sich dessen Seite, damit die ID gleich kopiert werden kann.
- **Typen für Node:** `@types/node` auf Version 24 angehoben, weil Version 20 das eingebaute SQLite-Modul nicht kennt.
- **Datenordner:** `/data/` steht in `.gitignore`.
- **Nach der QA ergänzt:**
  - Sicherheitsheader für alle Seiten (`next.config.ts`): Runbook darf nicht in fremde Seiten eingebettet werden (Schutz gegen untergeschobene Klicks, AC-21).
  - Schutz gegen DNS-Rebinding: Änderungen werden nur angenommen, wenn die Adresse ein lokaler Name ist (localhost, IP-Adresse, Name ohne Punkt, Endungen wie `.lan`, `.local`, `.home.arpa`, `.internal`). Weitere Namen trägt der Betreiber in `RUNBOOK_ALLOWED_HOSTS` ein, durch Kommas getrennt.
  - Anfragen über 16 KB werden abgelehnt. Ein leerer Body gilt als `{}`.
  - Namen dürfen keine unsichtbaren Zeichen oder Richtungswechsel enthalten. Der Namensvergleich faltet Sonderfälle mit („Straße" = „STRASSE").
  - Keine Ladeseite auf oberster Ebene: Sonst antworten gelöschte Links mit Status 200 statt 404. Die Seiten kommen fertig vom Server, deshalb braucht es dort keine Platzhalter.
