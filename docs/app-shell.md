# App-Rahmen und Navigation: Runbook

> Der feste Rahmen, **in dem alle Features liegen**: Navigation, Aufteilung und wiederkehrende Seitenmuster.
>
> - Erstellt von `/init`, vom Betreiber am 2026-12-24 freigegeben. `/architecture` verfeinert ihn je Feature.
> - **Flughöhe:** Aufbau, nicht Gestaltung. Farben, Schrift und Bausteine stehen in `docs/design-system.md`, das Innere einer Seite im `design.md` des Features.

## Zuständiges Feature

Owner: PROJ-2 (Projects & Milestones). Änderungen am Rahmen laufen über `/refine PROJ-2`. PROJ-1 liefert die Bausteine dafür.

## Bereiche

| Bereich | Was man dort tut | Feature |
|---|---|---|
| **Projects** (Startseite) | Alle Projekte mit offenen Meilensteinen und Fortschritt sehen, ein Projekt anlegen | PROJ-2 |
| **Project** | Meilensteine ansehen und anlegen, Projekt-ID kopieren, Projekt bearbeiten | PROJ-2 |
| **Milestone → Manual** | Testfälle abarbeiten | PROJ-3, PROJ-4 |
| **Milestone → Automated** | Automatische Läufe ansehen | PROJ-6 |
| **Design System** | Farben und Bausteine ansehen, erreichbar über einen kleinen Link unten in der Navigation | PROJ-1 |
| **Backups** | Sicherungen ansehen, von Hand sichern, herunterladen und wiederherstellen, erreichbar über einen Link unten in der Navigation; ein Hinweis oben auf jeder Seite meldet Probleme | PROJ-7 |

## Aufteilung
- **Navigation links:** oben Logo und „Runbook“, darunter die Projekte mit farbiger Kachel und ihren offenen Meilensteinen und dem Stand (zum Beispiel „3/6“), unten der Link zum Design System. Abgeschlossene Meilensteine stehen nur auf der Projektseite.
- **Kopf der Seite:** übergeordnetes Projekt, Titel, rechts die wichtigste Aktion.
- **Inhalt:** die Liste des Features, Details klappen in der Zeile auf.
- **Handy:** Die Navigation öffnet sich über einen Menüknopf oben links.

## Seitenmuster
- **Laden:** Platzhalterzeilen in der Form der Liste.
- **Leer:** ein kurzer Satz und der nächste Schritt, zum Beispiel „No milestones yet“ mit „Create milestone“.
- **Fehler:** was schiefging, dazu „Try again“.
- **Rückmeldung:** Ein gesetztes Ergebnis erscheint direkt in der Zeile. Eine Meldung am Rand kommt nur, wenn das Speichern scheitert.

## Anmeldung
Bis PROJ-8 gibt es keine Anmeldung und keine Rollen, alle Bereiche sind für jedes Gerät im lokalen Netzwerk sichtbar. Die Anmeldeseite kommt mit PROJ-8.

## Gemeinsame Bausteine
- **Rahmen mit Navigation:** `src/features/navigation/app-shell.tsx` und `app-sidebar.tsx`, eingebunden im Root-Layout (PROJ-2)
- **Seitenkopf** (übergeordnete Seiten, Titel, Aktionen rechts): `src/components/page-header.tsx` (PROJ-2)
- **Listenzustände** Laden, Leer, Fehler: `src/components/list-states.tsx` (PROJ-1)
- **„Not found"** mit Link zur Startseite: `src/app/not-found.tsx` (PROJ-2)
