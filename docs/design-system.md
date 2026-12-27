# Design System: Runbook

_Vom Betreiber am 2026-12-24 anhand einer Vorschau freigegeben. Umsetzung: PROJ-1. Verbindlich für alle Features._

## Leitidee
Ruhig, sachlich und kompakt. Neutrale Inhaltsflächen neben einer dunkelblauen Navigation, Blau für Bedienung, kräftige Farben für Status und Projektkacheln. Viele Testfälle sind auf einen Blick lesbar.

## Grundregel: eine Quelle
- Farben, Schrift, Radius und Abstände stehen an **einer zentralen Stelle** als CSS-Variablen, aus denen shadcn/ui und Tailwind ihre Werte beziehen.
- Seiten und Bausteine nutzen nur die Namen unten, nie feste Farbwerte.
- Bausteine stammen aus shadcn/ui und werden für Runbook zusammengesetzt, nicht nachgebaut.

## Farben

| Name | Zweck | Hell | Dunkel |
|---|---|---|---|
| `background` | Seitenhintergrund | `#F8FAFB` | `#12171D` |
| `card`, `popover` | Flächen, Eingabefelder, Dialoge | `#FDFDFE` | `#1A2129` |
| `foreground` | Text | `#18212B` | `#E6EAEF` |
| `muted-foreground` | Nebentext | `#566270` | `#9DA9B6` |
| `muted`, `secondary` | Dezente Flächen, Maus über neutralen Knöpfen | `#EBEEF1` | `#28313B` |
| `border` | Trennlinien | `#D9DFE5` | `#2D3742` |
| `input` | Rahmen von Eingabefeldern | `#838F9C` | `#6B7887` |
| `primary` | Hauptknopf, aktive Elemente | `#2B62C4` | `#7FA8F2` |
| `primary-hover` | Maus darüber | `#2454AB` | `#98B9F5` |
| `primary-active` | Gedrückt | `#1D4690` | `#B0C9F8` |
| `primary-foreground` | Text auf `primary` und `destructive` | `#F9FBFE` | `#111A28` |
| `accent` | Auswahl, dezentes Blau | `#E8EFFB` | `#1E2C45` |
| `ring` | Fokusrahmen | `#2B62C4` | `#7FA8F2` |
| `destructive` | Löschen | `#B92C2C` | `#F38E8E` |

### Navigation
Dunkelblau in Hell und Dunkel, damit sie sich vom Inhalt abhebt.

| Name | Zweck | Hell | Dunkel |
|---|---|---|---|
| `sidebar` | Fläche der Navigation | `#1B2F57` | `#151F36` |
| `sidebar-foreground` | Text in der Navigation | `#E9EFFA` | `#E6EAEF` |
| `sidebar-muted` | Nebentext in der Navigation | `#B3C2E0` | `#A7B4CC` |
| `sidebar-accent` | Aktiver Eintrag, Maus darüber | `#2F4C86` | `#263A66` |
| `sidebar-border` | Trennlinien in der Navigation | `#34497A` | `#2A3856` |
| `sidebar-ring` | Fokusrahmen in der Navigation | `#9DBDF7` | `#7FA8F2` |

### Projektkacheln
Jedes Projekt trägt eine Kachel mit seinem Anfangsbuchstaben. Die Farbe ergibt sich aus der Projekt-ID und bleibt gleich. Mehrere Projekte können dieselbe Farbe haben, der Name steht immer daneben. Text auf der Kachel: `primary-foreground`.

| Name | Zweck | Hell | Dunkel |
|---|---|---|---|
| `tone-blue` | Projektkachel | `#2B62C4` | `#7FA8F2` |
| `tone-violet` | Projektkachel, Buchrücken im Logo | `#6D45C2` | `#B79BF0` |
| `tone-cyan` | Projektkachel | `#0B7285` | `#5CC0D3` |
| `tone-magenta` | Projektkachel | `#A8327A` | `#EC8FC4` |

### Status
Immer mit Symbol **und** Wort, nie nur als Farbe.

| Status | Name | Symbol | Hell (Text / Fläche) | Dunkel (Text / Fläche) |
|---|---|---|---|---|
| Passed | `passed` | Haken | `#1B7340` / `#E5F4EB` | `#69CB92` / `#173324` |
| Failed | `failed` | Kreuz | `#B92C2C` / `#FBE9E9` | `#F38E8E` / `#411F22` |
| Skipped | `skipped` | Überspringen | `#8A5A00` / `#FBF1DA` | `#E5B854` / `#3A2D12` |
| Open | `open` | Kreis | `#566270` / `#EBEEF1` | `#A5B0BC` / `#28313B` |

Grün, Rot und Gelb sind dem Status vorbehalten. Einzige Ausnahme ist Rot für Löschen.

### Hell und Dunkel
Beides ist von Anfang an vorhanden und folgt der Systemeinstellung.

## Schrift
- **Inter** für die Oberfläche, **JetBrains Mono** für Kennungen und Fehlermeldungen. Beide werden mit der App ausgeliefert, nicht von fremden Servern geladen.
- **Größen:** 12, 14 (Standard), 16, 20, 24 px
- **Stärken:** Fließtext 400, Bedienelemente 500, Überschriften 600
- Zähler und Zeiten mit gleich breiten Ziffern

## Logo
Ein Buch mit violettem Rücken und hellem Haken. Es steht in der Navigation und als Symbol im Browser-Tab (`scripts/generate-favicon.mjs`).

## Form und Abstand
- **Radius:** 6 px, überall gleich
- **Raster:** 4 px
- **Abgrenzung:** Trennlinien statt Schatten. Schatten nur für Dialoge und Menüs. Listen sind Zeilen mit Trennlinien, keine Karten.

## Bausteine

| Baustein | Vorgabe |
|---|---|
| Knopf | 36 px hoch, am Handy 44 px. Höchstens ein blauer Hauptknopf je Seite, alle anderen neutral. |
| Eingabefeld | 36 px hoch, am Handy 44 px, sichtbare Beschriftung |
| Fallzeile | mindestens 40 px. Status links, Titel in der Mitte, Passed, Failed und Skipped rechts, ihre Symbole in Statusfarbe, der gewählte Knopf ganz in Statusfarbe. Am Handy stehen die drei Knöpfe unter dem Titel, je 44 px hoch. |
| Falldetails | klappen unter der Zeile auf: Vorbereitung und Schritte links, Kommentar und Screenshot rechts, am Handy untereinander |
| Fortschritt | Balken in Statusfarben, darunter die Zahlen als Text |
| Sammelaktion | verlangt vor dem Ausführen eine Bestätigung mit Anzahl |
| Laden | Platzhalterzeilen in der Form der Liste |
| Leer | ein kurzer Satz und der passende nächste Schritt |
| Fehler | was schiefging, dazu „Try again“ |

## Zugänglichkeit
- Text hat mindestens 4,5:1 Kontrast zum Hintergrund, in Hell und Dunkel. Bei jeder Farbänderung neu prüfen.
- Rahmen von Eingabefeldern haben mindestens 3:1.
- Jedes Bedienelement hat einen sichtbaren Zustand für Maus und Tastaturfokus.
- Knöpfe, die nur ein Symbol zeigen, tragen einen beschreibenden Namen für Vorleseprogramme.
- Animationen entfallen, wenn das System reduzierte Bewegung verlangt.
- Kein reines Schwarz oder Weiß.
