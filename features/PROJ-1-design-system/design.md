# Design: PROJ-1 Design System

**Spec:** [spec.md](spec.md)

## A) Komponenten
```
Gesamte App (Rahmen)
+-- Zentrale Gestaltungsdatei (globale Stildatei der App)
|   +-- Farben Hell und Dunkel, Statusfarben, Radius, Schriften
+-- Schriften Inter und JetBrains Mono (liegen im Projekt, werden von Runbook selbst ausgeliefert)
+-- Startskript für das Farbschema (setzt Hell/Dunkel, bevor die Seite sichtbar wird)

Startseite
+-- Titel und Beschreibung (bestehend)
+-- Umschalter System / Light / Dark
+-- Link „Design System"

Übersichtsseite /design-system
+-- Kopf: Titel, Link zurück zur Startseite, Umschalter
+-- Zwei Fassungen nebeneinander (ab 1024 px), darunter untereinander
    +-- Fassung „Light"   (immer hell, unabhängig vom Umschalter)
    +-- Fassung „Dark"    (immer dunkel, unabhängig vom Umschalter)
        +-- Farben: Muster, Name und tatsächlicher Wert
        +-- Schrift: Größen 12/14/16/20/24, Stärken, Mono-Beispiel
        +-- Abstände (4-px-Raster) und Radius
        +-- Grundbausteine: Knöpfe (Haupt, neutral, Löschen), Eingabefeld, Textfeld,
        |   Auswahl, Reiter, Dialog, Menü, Meldung – je normal, deaktiviert, ggf. fehlerhaft
        +-- Status: Passed, Failed, Skipped, Open
        +-- Fortschritt: Beispiel 1/1/1/3 und Beispiel ohne Fälle
        +-- Fallzeile mit Beispieldaten (kurzer und 200 Zeichen langer Titel)
        |   +-- Status | Titel (klappt Details auf) | Passed · Failed · Skipped
        |   +-- Details: Vorbereitung, Schritte, Erwartung | Kommentar, Screenshot
        +-- Listenzustände: Laden (Platzhalterzeilen), Leer (Satz + nächster Schritt),
            Fehler (Meldung + „Try again")
```

Wiederverwendbare Bausteine für spätere Features (unter `src/components/`):
Statusanzeige, Fortschrittsbalken, Fallzeile, Listenzustände (Laden/Leer/Fehler), Umschalter für das Farbschema.

## B) Datenmodell
Es werden keine Daten in der Datenbank gespeichert.

Einziger gespeicherter Wert: die Wahl des Farbschemas (`system`, `light` oder `dark`) im Speicher des Browsers. Fehlt der Wert oder ist er ungültig, gilt „System". Lässt der Browser kein Speichern zu, gilt die Wahl nur bis zum Neuladen.

Die Übersichtsseite nutzt feste Beispieldaten im Code (keine echten Fälle).

## C) Technische Entscheidungen
- **Eine zentrale Datei für alle Werte:** Alle Farben, der Radius und die Schriftzuordnung stehen als Variablen in der globalen Stildatei. shadcn/ui und Tailwind lesen nur diese Variablen. Ändert man dort einen Wert, ändert sich jede Seite.
- **Ein Radius überall:** Alle Rundungsstufen zeigen auf denselben Wert (6 px), damit „überall gleich" automatisch gilt.
- **Werte auf der Übersicht werden aus der Seite gelesen, nicht abgeschrieben:** Die angezeigten Farbwerte kommen direkt aus den Variablen. So kann die Übersicht nie von der zentralen Datei abweichen.
- **Hell und Dunkel nebeneinander:** Jede Fassung bekommt einen eigenen Bereich, der das Farbschema für alles darin festlegt. Aufklappende Teile (Dialog, Menü, Auswahl) öffnen sich innerhalb dieses Bereichs und behalten dadurch dessen Farben.
- **Eigener, kleiner Umschalter statt fertigem Paket:** Das vorhandene Paket für Farbschemata behandelt ungültige gespeicherte Werte nicht wie verlangt (EC-2). Ein kurzes Startskript setzt das Schema vor dem ersten Bild (kein Aufblitzen, AC-7) und folgt bei „System" dem Gerät auch während der Nutzung (AC-6).
- **Schriften aus dem Projekt:** Inter und JetBrains Mono liegen als Dateien im Projekt (lateinischer Zeichensatz, Lizenz OFL beiliegend) und werden über Next.js selbst ausgeliefert. Text erscheint sofort in einer Systemschrift und wechselt, sobald die Schrift geladen ist (EC-5).
- **Automatische Prüfungen laufen mit den Tests (`npm test`):**
  - Feste Farbwerte: durchsucht alle Seiten und Bausteine nach Farbcodes und festen Tailwind-Farben; nur die zentrale Datei darf Werte enthalten. Nennt jede betroffene Datei (AC-2).
  - Kontrast: berechnet für jedes vorgesehene Paar (Text auf Fläche, Feld- und Fokusrahmen auf Fläche) in Hell und Dunkel den Kontrast und nennt bei Unterschreitung Paar, Modus und Wert (AC-4).
  - Abgleich mit `docs/design-system.md`: liest die Farbtabellen dort und vergleicht sie mit der zentralen Datei (AC-3).
- **Handy:** Knöpfe, Eingabefelder, Auswahl und Reiter sind unter 640 px Breite 44 px hoch, darüber 36 px.
- **Fokus:** Alle Bedienelemente zeigen bei Tastaturbedienung einen durchgehend blauen Rahmen in der Farbe `ring`.
- **Reduzierte Bewegung:** Verlangt das Gerät reduzierte Bewegung, werden Übergänge und Animationen global abgeschaltet (EC-6).
- **Status nur in Statusfarben:** Grün, Rot und Gelb kommen nur über die Statusvariablen; Rot sonst nur für Löschen.

## D) Abhängigkeiten
- Keine neuen Pakete. Die Schriftdateien werden einmalig ins Projekt kopiert.

## E) Backend nötig?
Nein. Alles läuft im Browser, gespeichert wird nur die Wahl des Farbschemas im Browser.

## Decision Log
- **Eigenes Startskript für das Farbschema** | **Alternative:** vorhandenes Paket `next-themes` | **Abwägung:** Das Paket übernimmt ungültige gespeicherte Werte ungeprüft; etwas mehr eigener Code, dafür erfüllt es EC-1 und EC-2 genau. (2026-12-24)
- **Schriftdateien im Projekt** | **Alternative:** Next.js lädt Google-Schriften beim Bauen herunter | **Abwägung:** Der Bau bräuchte sonst Zugang zu fremden Servern; die Dateien im Projekt machen Build und Betrieb unabhängig. (2026-12-24)
- **Prüfungen als Tests** | **Alternative:** eigener Befehl neben Lint | **Abwägung:** Über `npm test` laufen sie automatisch in jedem Prüflauf mit, ohne den Ablauf zu ändern. (2026-12-24)
- **Angezeigte Farbwerte aus der Seite lesen** | **Alternative:** Werte in der Übersicht nochmals eintragen | **Abwägung:** Eine zweite Kopie würde die Regel „eine Quelle" brechen und könnte veralten. (2026-12-24)
- **Start-Test angepasst** | Der bestehende Test der Startseite verbietet Links; die Spec verlangt den Link „Design System" (AC-8), der Test erlaubt künftig genau diesen internen Link. (2026-12-24)

- **Kachelfarbe aus der Projekt-ID berechnen** | **Alternative:** Farbe je Projekt speichern und wählbar machen | **Abwägung:** Keine Datenbankänderung und keine Einstellung nötig; dafür können sich Farben wiederholen (EC-8). (2026-12-27)
- **Eigene Farbnamen für die Navigation** | **Alternative:** Navigation im dunklen Schema anzeigen | **Abwägung:** Eigene Namen lassen sich einzeln ändern und werden von der Kontrastprüfung erfasst. (2026-12-27)

## Umsetzung
- **Zentrale Datei:** `src/app/globals.css` enthält alle Farb-, Radius- und Schriftwerte für Hell (`:root, .light`) und Dunkel (`.dark`), dazu die Statusfarben `passed`, `failed`, `skipped`, `open` jeweils mit `-surface`. Alle Radius-Stufen zeigen auf `--radius` (6 px).
- **Schriften:** `src/app/fonts/` (Inter und JetBrains Mono, lateinischer Zeichensatz, Lizenz OFL beiliegend), eingebunden über `next/font/local` mit `display: swap`.
- **Farbschema:** `src/lib/theme.ts` (Regeln und Startskript), `src/lib/theme-store.ts` (Wahl im Speicher und im Browser), `src/components/theme-toggle.tsx`, `src/components/theme-sync.tsx` (folgt dem Gerät auf jeder Seite).
- **Gemeinsame Bausteine:** `src/components/status-badge.tsx`, `progress-bar.tsx`, `case-row.tsx`, `list-states.tsx`, `theme-scope.tsx`, `portal-container.tsx`.
- **Übersicht:** `src/app/design-system/page.tsx` mit `src/features/design-system/` (Beispieldaten, Anzeige der tatsächlichen Werte).
- **Farbe und Wiedererkennung (AC-17 bis AC-20):** Farben `sidebar…` und `tone-…` in der zentralen Datei, `src/components/logo.tsx`, `src/components/project-tile.tsx` mit `src/lib/project-tone.ts`, Statusfarben der Knöpfe in `status-badge.tsx`. `scripts/generate-favicon.mjs` zeichnet `favicon.ico` und `apple-icon.png`.
- **Prüfungen:** `src/test/design-checks.ts` und `src/test/design-system.checks.test.ts` laufen mit `npm test`.

### Abweichungen und Ergänzungen
- **shadcn/ui-Bausteine angepasst:** Die Bausteine unter `src/components/ui/` wurden an das Design System angepasst (44 px am Handy, durchgehend blauer Fokusrahmen, Löschen-Knopf in `destructive`, keine festen Farben, Aufklappteile öffnen im Bereich ihres Farbschemas). Ohne diese Anpassung wären AC-2, AC-15 und AC-16 nicht erfüllbar.
- **Fortschrittsbalken:** Die Breite der Abschnitte folgt den Zahlen und wird deshalb als Stilwert am Element gesetzt; eine feste Klasse kann beliebige Anteile nicht abbilden.
- **Testumgebung:** `src/test/setup.ts` stellt einen Browser-Speicher bereit, wenn die Node-Version den von jsdom überdeckt.
- **Zahlen im Fortschritt:** Der Text nennt immer alle vier Zahlen, auch wenn eine davon 0 ist.
