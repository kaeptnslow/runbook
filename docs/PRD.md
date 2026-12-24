# Produktanforderungen (PRD): Runbook

## Vision
Runbook ist ein schlankes, digitales Runbook für Softwareprojekte. Es zeigt je Projekt und Meilenstein, welche manuellen Tests und Aufgaben noch offen sind und was die automatischen Testläufe ergeben haben. Projekte tragen Testfälle und Ergebnisse per MCP ein und lesen sie wieder aus. Runbook ist Ablage und Übersicht, die Steuerung bleibt in den Projekten.

## Zielnutzer
- **Betreiber (einziger Nutzer):** Entwickelt mehrere Softwareprojekte mit KI und muss vor dem Abschluss eines Meilensteins manuell testen. Umfangreiche Testverwaltungen sind dafür zu schwerfällig und zu kompliziert. Gebraucht wird eine einfache Liste, in der sich Ergebnisse schnell setzen und Fehler mit Screenshot belegen lassen.
- **KI und Abläufe der Projekte (über MCP):** Legen Testfälle an, tragen automatische Läufe ein und lesen Befunde so aus, dass sie ohne Rückfrage damit weiterarbeiten können.

## Kernfunktionen (Roadmap)
Die erste Version beginnt mit dem Design System als gemeinsamer Grundlage der Oberfläche. Darauf folgen Projekte und Meilensteine, manuelle Testfälle mit schneller Bewertung und Screenshot, einen getrennten Bereich für automatische Läufe und den MCP-Zugang. Später folgen Anmeldung und Zugangsschlüssel, die Übernahme vorhandener Testfälle aus anderen Quellen und das automatische Löschen alter Läufe. Die Feature-Liste steht in `features/INDEX.md`.

## Erfolgskriterien
- Alle offenen Fälle eines Meilensteins stehen auf einer Seite.
- Ein Ergebnis ist mit einem Klick gesetzt, ein Fehler mit Kommentar und eingefügtem Screenshot in unter 30 Sekunden erfasst.
- Ein neues Projekt ist in unter 10 Minuten angebunden: anlegen, ID hinterlegen, ersten Fall per MCP eintragen.
- Mindestens ein Meilenstein eines echten Projekts wird vollständig über Runbook abgeschlossen, ohne zusätzliche Markdown-Liste oder zweite Testverwaltung.

## Rahmenbedingungen
- **Sprache:** Oberfläche, MCP-Befehle und Code englisch, Projektdokumente deutsch
- **Technische Basis:** Next.js mit den Standardbausteinen des AI Engineering Kits, Entscheidungen in `docs/decisions.md`
- **Datenhaltung:** SQLite, Screenshots als Dateien daneben
- **Hosting:** ein Docker-Container auf einem eigenen Server im lokalen Netzwerk, ohne Umbau auf andere Server übertragbar
- **Data region:** eigener Server, kein externer Dienst
- **Zugang:** keine Anmeldung in der ersten Version. Ohne Anmeldung nur Betrieb im lokalen Netzwerk. Die Projekt-ID ordnet zu, sie ist kein Zugangsschutz.
- **Allgemein nutzbar:** keine festen Vorgaben aus einzelnen Projekten, etwa zu Versionsnamen oder Kennungen
- **Daten:** nur Testdaten in Kommentaren und Screenshots, keine echten Daten Dritter
- **Entwicklung:** automatisierter Ablauf über GitHub-Issues und Pull Requests
- **Qualität:** Standard
- **Neutrale Dokumentation:** keine Servernamen, internen Adressen, Namen anderer Projekte oder sonstigen Hinweise auf die persönliche Umgebung des Betreibers
- **Design system:** siehe `docs/design-system.md`

## Betriebsbedingungen und Annahmen
**Bestätigt:** ein Nutzer, mehrere Projekte, Betrieb im lokalen Netzwerk.

**Annahmen (vom Betreiber am 2026-12-24 als Planungsgrundlage freigegeben):**

| Annahme | Erneut prüfen, wenn |
|---|---|
| Bis zu 20 Projekte und einige Hundert Fälle je Meilenstein | die Listen langsam werden |
| Ein Ausfall von einigen Stunden ist tragbar, Projekte dürfen daran nicht scheitern | ein Projekt sein Release fest an Runbook koppelt |
| Eine tägliche Sicherung genügt, höchstens ein Tag Datenverlust | Ergebnisse als Nachweis gegenüber Dritten dienen |

## Nicht-Ziele
- Tests selbst ausführen
- Issues anlegen oder Abläufe in Projekten anstoßen, auch keine GitHub-Anbindung
- Mehrere Nutzer, Rollen und Teams
- Aufwendige Auswertungen und Dashboards
