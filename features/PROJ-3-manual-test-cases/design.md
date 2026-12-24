# Design: PROJ-3 Manual Test Cases

**Spec:** [spec.md](spec.md)

## A) Komponenten
```
Meilensteinseite (aus PROJ-2), Reiter „Manual"
+-- Werkzeugleiste (nur offener Meilenstein)
|   +-- „Add case" (Hauptknopf)
|   +-- „Select all" / Auswahl aufheben
|   +-- bei Auswahl: „n selected", „Move", „Delete"
+-- Liste, eine Seite, alle Fälle
|   +-- je Abschnitt eine Überschrift mit Anzahl: Gruppen alphabetisch, dann „General", zuletzt „Tasks"
|   +-- Fallzeile (Baustein aus PROJ-1)
|       +-- Auswahlkästchen (nur offener Meilenstein)
|       +-- Status „Open", Titel (klappt die Details auf), Art „Task" als Kennzeichen
|       +-- „Edit" (nur offener Meilenstein)
|       +-- keine Bewertungsknöpfe, kein Kommentar, kein Screenshot (AC-12, kommt mit PROJ-4)
|       +-- Details: Vorbereitung, nummerierte Schritte mit je erwartetem Ergebnis,
|           Kriterium, Testkonto, Kennung – leere Angaben fehlen (AC-8)
+-- leer: „No cases yet" mit „Add case" (AC-10)
+-- abgeschlossener Meilenstein: nur Lesen, keine Werkzeugleiste, kein Kästchen, kein „Edit" (AC-20)

Dialog „Add case" / „Edit case"
+-- Title (Pflicht) · Type (Test / Task) · Group (mit Vorschlägen aus dem Meilenstein)
+-- Preparation (mehrzeilig)
+-- Steps: je Schritt „Action" und „Expected result",
|   „Add step", „Move up", „Move down", „Remove" – alles per Tastatur bedienbar (AC-3)
+-- Criterion · Test account (Hinweis „Name only, never a password", AC-6)
+-- ID: beim Anlegen frei (leer = automatisch), beim Bearbeiten nur sichtbar (AC-5, AC-13)
+-- Fehler am Feld (AC-4), Fehler beim Speichern oben mit „Try again"
+-- Konflikt aus zweitem Fenster: Meldung mit „Load latest version", Eingabe bleibt (EC-1)
+-- Schließen mit ungespeicherten Eingaben: Rückfrage „Discard changes?" (EC-8)

Dialog „Move"
+-- Auswahl eines anderen offenen Meilensteins desselben Projekts
+-- keiner vorhanden: „No other open milestone" (EC-9)
+-- Konflikt: Meldung nennt die Fälle, deren Kennung im Ziel schon existiert (AC-18)

Rückfrage „Delete"
+-- „Delete n cases? This cannot be undone." erst nach Bestätigung wird gelöscht (AC-19)
```

## B) Datenmodell
**Test Case** (neue Tabelle, gehört fest zu einem Meilenstein):
- laufende Nummer (intern, bestimmt die Reihenfolge des Anlegens, AC-7)
- Meilenstein
- Art: Test oder Task (Vorgabe Test)
- Titel (1–200 Zeichen, einzeilig)
- Gruppe (bis 60 Zeichen, leer = „General") und ihr Vergleichsschlüssel (ohne Rand-Leerzeichen, klein geschrieben, EC-6)
- Vorbereitung (bis 5.000 Zeichen, mehrzeilig)
- Schritte: geordnete Liste, je Schritt Handlung und erwartetes Ergebnis (je bis 2.000 Zeichen, höchstens 50 Schritte)
- Kriterium (bis 200), Testkonto (bis 100, nur Name)
- Kennung (bis 100), im Meilenstein eindeutig, nach dem Anlegen fest
- Änderungsstand: zählt bei jeder echten Änderung hoch (für EC-1)
- Anleitungsstand: zählt nur hoch, wenn Vorbereitung, Schritte oder erwartete Ergebnisse sich ändern (Grundlage für AC-14 in PROJ-4)
- Anfragekennzeichen des Dialogs, der den Fall angelegt hat (für EC-3)
- Anlage- und Änderungszeitpunkt

**Project** bekommt einen Zähler für automatische Kennungen (`case-1`, `case-2`, … projektweit fortlaufend, AC-5).

- Wird ein Meilenstein oder ein Projekt gelöscht, verschwinden seine Fälle mit.
- Zeichen werden als Zeichen gezählt, nicht als Speichereinheiten („ä" oder ein Emoji zählt einmal), wie bei den Namen in PROJ-2.
- Gespeichert in: derselben SQLite-Datei wie PROJ-2. Die Erweiterung kommt als neue Versionsstufe der Datenbank, bestehende Daten bleiben erhalten.

## C) Technische Entscheidungen
- **Regeln an einer Stelle, auf dem Server erzwungen:** Grenzen und Pflichtfelder stehen in einer gemeinsamen Prüfung, die der Dialog vorab und die Schnittstelle verbindlich nutzt. Der Grund steht am Feld, nichts wird gespeichert (AC-4).
- **Schnittstelle wie in PROJ-2 unter `/api`:** Anlegen im Meilenstein, Bearbeiten eines Falls, Verschieben und Löschen mehrerer Fälle. Jede Adresse prüft zuerst die Herkunft (Schutz vor fremden Seiten) und dann den Schreibschutz des Meilensteins in derselben Datenbank-Einheit (AC-20, EC-4). Für Fälle gilt eine größere Obergrenze der Anfrage (1 MB), weil 50 Schritte mit je 2.000 Zeichen erlaubt sind.
- **Automatische Kennung:** Ohne eigene Angabe vergibt Runbook `case-<Zahl>` aus dem Zähler des Projekts. Ist eine Kennung mit dieser Zahl im Projekt schon vergeben (etwa als eigene Kennung), wird die nächste freie genommen. Eigene Kennungen werden ohne Rand-Leerzeichen gespeichert, Groß- und Kleinschreibung zählt. Eine doppelte eigene Kennung im Meilenstein lehnt die Datenbank selbst ab („This ID is already used in this milestone").
- **Gruppen:** Gleich bei gleichem Vergleichsschlüssel. Angezeigt wird die Schreibweise des zuerst angelegten Falls der Gruppe (EC-6). „general" in beliebiger Schreibweise ist die Gruppe „General". Vorschläge im Dialog sind die vorhandenen Gruppen des Meilensteins.
- **Reihenfolge (AC-7):** Tests nach Gruppe, Gruppen alphabetisch (ohne Rücksicht auf Groß-/Kleinschreibung), danach „General". Alle Tasks stehen zuletzt im Abschnitt „Tasks", unabhängig von ihrer Gruppe; innerhalb jedes Abschnitts in der Reihenfolge des Anlegens.
- **Doppeltes „Save" (EC-3):** Der Knopf ist während des Speicherns gesperrt. Zusätzlich schickt jeder geöffnete Dialog ein zufälliges Anfragekennzeichen mit. Kommt es ein zweites Mal an, liefert der Server den schon angelegten Fall zurück, statt einen neuen anzulegen.
- **Zwei Fenster (EC-1):** Der Dialog schickt den Änderungsstand mit, den er geladen hat. Ist der Fall inzwischen geändert, lehnt der Server ab und liefert den aktuellen Stand mit. Die Eingabe bleibt; „Load latest version" übernimmt den neuen Stand in den Dialog.
- **Gelöschte Fälle (EC-2):** Bearbeiten oder Verschieben eines nicht mehr vorhandenen Falls ergibt „This case no longer exists"; es entsteht nichts Neues.
- **Speichern ohne Änderung (AC-16):** Der Server vergleicht mit dem gespeicherten Stand. Ohne Unterschied ändert sich nichts, auch kein Zeitpunkt und kein Stand.
- **Erkennen geänderter Anleitung (AC-14, AC-15, Prüfhinweis):** Eine reine Regel vergleicht alte und neue Anleitung (Vorbereitung, Schritte, erwartete Ergebnisse) und erhöht nur dann den Anleitungsstand. Titel, Gruppe, Art, Kriterium und Testkonto zählen nicht. PROJ-4 vergleicht damit den Stand einer Bewertung und zeigt „Changed since last result"; „Keep result" kommt erst mit PROJ-4. Belegt durch automatische Tests.
- **Verschieben (AC-17, AC-18, EC-4, EC-5):** Eine Einheit in der Datenbank: Quelle und Ziel müssen offen und im selben Projekt sein, alle Fälle müssen noch in der Quelle liegen, und keine Kennung darf im Ziel schon vorkommen. Sonst wird kein Fall verschoben, die Meldung nennt die betroffenen Fälle mit Titel und Kennung. Der Fall behält Inhalt, Kennung und alles, was an ihm hängt.
- **Löschen (AC-19, EC-5):** Eine Einheit; fehlt ein Fall schon, wird keiner gelöscht und die Meldung sagt es. Was später an einem Fall hängt (Bewertungen, Bilder), wird mitgelöscht.
- **Zahlen (AC-11):** Die Stelle für Meilensteininhalte aus PROJ-2 zählt jetzt die Fälle. Ohne Bewertungen sind alle Fälle „Open". Startseite, Projektseite, Meilenstein und Navigation lesen dort; nach jeder Änderung lädt die Seite ihre Daten neu.
- **Texte sicher anzeigen (AC-9, EC-7):** Texte werden immer als reiner Text ausgegeben, Zeilenumbrüche bleiben. Eine Regel zerlegt Text in Textstücke und Adressen; nur Adressen mit `http://` oder `https://` werden zu Links, die in einem neuen Tab öffnen und der Zielseite keinen Zugriff auf Runbook geben. `javascript:` und alles andere bleibt Text.
- **Fallzeile aus PROJ-1 wiederverwenden:** Der Baustein bekommt Platz für Auswahlkästchen, „Edit" und eigene Details; Bewertungsknöpfe und Kommentarbereich lassen sich abschalten. Die Design-System-Seite zeigt ihn unverändert.
- **Ungespeicherte Eingaben (EC-8):** Der Dialog merkt sich den Ausgangsstand. Weicht die Eingabe ab, fragen Abbrechen, Escape und Klick daneben erst „Discard changes?".

## D) Abhängigkeiten
- Keine neuen Pakete. Datenbank aus PROJ-2, Bausteine aus PROJ-1 und shadcn/ui (Dialog, Rückfrage, Kästchen, Auswahl, Textfeld).

## E) Backend nötig?
Ja, weil Fälle dauerhaft gespeichert werden und Eindeutigkeit, Grenzen, Schreibschutz, Konflikte und „alle oder keiner" auf dem Server gelten müssen.

## Decision Log
- **Schritte als geordnete Liste im Fall gespeichert** | **Alternative:** eigene Tabelle je Schritt | **Abwägung:** Schritte werden immer zusammen gelesen und geschrieben; eine Liste im Fall hält Änderungen in einem Schritt und ist für PROJ-5 genauso lesbar. (2026-12-24)
- **Tasks immer im Abschnitt „Tasks"** | **Alternative:** Tasks in ihren Gruppen | **Abwägung:** AC-7 nennt „Tasks" als letzten Abschnitt; Aufgaben sollen nicht zwischen den Tests untergehen. Die Gruppe eines Tasks bleibt gespeichert. (2026-12-24)
- **Anfragekennzeichen gegen doppeltes Anlegen** | **Alternative:** nur gesperrter Knopf | **Abwägung:** Der Knopf allein schützt nicht vor zwei Fenstern oder einer wiederholten Anfrage bei schlechter Verbindung; das Kennzeichen kostet eine Spalte. (2026-12-24)
- **Änderungsstand statt Zeitvergleich für EC-1** | **Alternative:** Zeitpunkt der letzten Änderung vergleichen | **Abwägung:** Ein Zähler ist eindeutig, auch wenn zwei Änderungen in derselben Millisekunde ankommen. (2026-12-24)
- **Bearbeitungselemente im abgeschlossenen Meilenstein ausblenden** | **Alternative:** sichtbar lassen und beim Klick den Grund nennen (wie „Rename" in PROJ-2) | **Abwägung:** Kästchen und „Edit" an jeder Zeile wären reine Hindernisse; der Hinweis oben auf der Seite erklärt den Schreibschutz, der Server lehnt trotzdem ab. (2026-12-24)

## Umsetzung
- **Datenhaltung:** neue Versionsstufe in `src/lib/server/database.ts` (Tabelle `test_cases`, Zähler `next_case_number` je Projekt). Alle Regeln in `src/lib/server/cases-store.ts`: automatische Kennung, eindeutige Kennung je Meilenstein, Anfragekennzeichen (EC-3), Änderungsstand (EC-1), Anleitungsstand (AC-14), Verschieben und Löschen als eine Einheit mit Schreibschutz. `milestone-content.ts` zählt jetzt die Fälle (alle „Open").
- **Regeln ohne Ein-/Ausgabe:** `src/lib/cases.rules.ts` (Grenzen, Normalisierung, Gruppierung, Erkennen geänderter Anleitung, Links), `src/lib/cases.schema.ts` (Anfragen).
- **Schnittstelle:** `POST`/`DELETE /api/milestones/[id]/cases`, `POST /api/milestones/[id]/cases/move`, `PATCH /api/cases/[id]`. Für Fälle gilt 1 MB als Obergrenze der Anfrage, für Verschieben und Löschen 64 KB.
- **Oberfläche:** `src/features/cases/` (Liste, Dialog, Verschieben/Löschen, Details), `src/components/linked-text.tsx` für Texte mit Links.

### Abweichungen und Ergänzungen
- **Fallzeile (PROJ-1):** neue optionale Plätze `leading`, `badge`, `trailing`, `details` und `ratings={false}`. Ohne diese Angaben sieht sie aus wie bisher (Design-System-Seite unverändert).
- **Feldfehler der Schnittstelle:** verschachtelte Felder heißen jetzt z. B. `steps.2.action`. Bisher wurden nur `name` und `id` übernommen; die übrigen Meldungen kommen jetzt ebenfalls am Feld an.
- **Erster Schritt:** Ein neuer Fall öffnet mit einem leeren Schritt; leere Schritte werden beim Speichern weggelassen.
- **Leere Liste im abgeschlossenen Meilenstein:** „No cases yet" ohne „Add case".
- **Kennungen:** eigene Kennungen ohne Rand-Leerzeichen, Groß- und Kleinschreibung zählt; Zeilenumbrüche und unsichtbare Zeichen sind nicht erlaubt.
- **Verlassen der Seite** mit ungespeicherter Eingabe fragt über den Browser nach (EC-8).
