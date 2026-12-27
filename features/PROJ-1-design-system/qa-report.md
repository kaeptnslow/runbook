# QA-Bericht: PROJ-1 Design System (#2)

**Spec:** [spec.md](spec.md) · **Design:** [design.md](design.md)
**Getestet am:** 2026-12-24 · **Commit:** `48ab3f8`

## Ergebnis
**Produktionsreif:** Ja
- Akzeptanzkriterien: 16 von 16 bestanden, Randfälle 6 von 6
- Bugs: Critical 0 · High 0 · Medium 0 · Low 0 offen (7 Befunde der ersten Runde behoben, siehe unten)

Getestet mit Chromium bei 375 px, 800 px, 1024 px und 1440 px, in Hell und Dunkel. Eine unabhängige Prüfung lief ohne Kenntnis der Umsetzung. Ihre Befunde wurden behoben und erneut geprüft.

## Akzeptanzkriterien
- ✅ **AC-1:** In einer Kopie wurden Radius (14 px), `primary` und die Schrift in der zentralen Datei geändert. Alle Bausteine auf beiden Seiten übernahmen die neuen Werte. Alle Radius-Stufen hängen an `--radius`.
- ✅ **AC-2:** `npm test` schlägt bei festen Farbwerten fehl und nennt Datei und Zeile. Erkannt werden Hex-Werte, Farbfunktionen, feste Tailwind-Farben und benannte Farben (z. B. `text-[red]`, `{ color: "red" }`).
- ✅ **AC-3:** Ein Test liest die Tabellen aus `docs/design-system.md` und vergleicht sie mit der zentralen Datei. Hell und Dunkel weichen in keinem Wert ab. Die Übersicht liest ihre angezeigten Werte direkt aus der Seite, im Browser geprüft: alle 24 Werte je Bereich stimmen.
- ✅ **AC-4:** `npm test` prüft Text gegen 4,5:1 und Feld- und Fokusrahmen gegen 3:1, in Hell und Dunkel. Bei Unterschreitung nennt der Test Paar, Modus und Wert, z. B. „muted-foreground on background (light): 2.91:1, needs 4.5:1“. Text und Rahmen mit verringerter Deckkraft sind verboten, weil die Prüfung sie sonst nicht erfassen würde.
- ✅ **AC-5:** Alle Anfragen gehen an Runbook selbst. Inter und JetBrains Mono werden aus `/_next/static/media/` geladen.
- ✅ **AC-6:** Ohne gespeicherte Wahl steht der Umschalter auf „System“. Ein Wechsel des Geräts zwischen Hell und Dunkel schaltet ohne Neuladen um.
- ✅ **AC-7:** Light und Dark bleiben nach dem Neuladen erhalten. Die Klasse ist schon vor dem ersten Bild gesetzt, es blitzt nichts auf.
- ✅ **AC-8:** Der Link „Design System“ auf der Startseite öffnet `/design-system`. Dort stehen Farben mit Namen und Werten, Schriftgrößen, Abstände, Radius und alle Bausteine.
- ✅ **AC-9:** Ab 1024 px stehen Hell und Dunkel nebeneinander, bei 1023 px untereinander. Die Stellung des Umschalters ändert daran nichts.
- ✅ **AC-10:** Vorhanden sind Knöpfe (Haupt, neutral, Löschen), Eingabefeld, Textfeld, Auswahl, Reiter, Dialog, Menü und Meldung, jeweils normal, deaktiviert und, wo zutreffend, mit Fehler. Dialog und Menü öffnen im Farbschema ihres Bereichs.
- ✅ **AC-11:** Passed, Failed, Skipped und Open zeigen Symbol, Wort und Farbe, in beiden Modi wie in der Doku.
- ✅ **AC-12:** Der Balken zeigt die Anteile 1:1:1:3 in Statusfarben, darunter steht „1 passed, 1 failed, 1 skipped, 3 open“.
- ✅ **AC-13:** Ein Klick auf den Titel klappt die Details auf und wieder zu. Die Knöpfe heißen für Vorleseprogramme „Mark "<Titel>" as passed/failed/skipped“.
- ✅ **AC-14:** Laden zeigt Platzhalterzeilen. Leer zeigt einen Satz und „Add a case“. Fehler zeigt eine Meldung und „Try again“.
- ✅ **AC-15:** Mit Tab ist jedes aktive Element erreichbar, jeder Tab-Stopp zeigt den Rahmen in der Farbe `ring`. Das gilt auch für Felder mit Fehler (nach Behebung von B-1). Reiter werden wie üblich mit den Pfeiltasten gewechselt.
- ✅ **AC-16:** Bei 375 px scrollt keine Seite seitlich. Knöpfe, Eingabefelder, Auswahlen und Reiter sind mindestens 44 px hoch.

### Nachprüfung 2026-12-27: Farbe und Wiedererkennung
Unabhängige Prüfung in Chromium bei 1280 px und 375 px, hell und dunkel, dazu Tests und Produktionsprüfung.
- ✅ **AC-17:** Navigation dunkelblau mit Logo, aktiver Eintrag hervorgehoben, Kontrast mindestens 4,69:1, Fokusrahmen überall sichtbar.
- ✅ **AC-18:** Kachel bei 11 Projekten in Navigation, Startseite und Projektseite gleich, auch nach Umbenennung. Neustart nur aus dem Code belegt: Die Farbe hängt allein an der ID.
- ✅ **AC-19:** Symbole und gewählter Knopf in Statusfarbe, Kontrast mindestens 5,05:1.
- ✅ **AC-20:** Favicon (16, 32, 48 px) und Symbol mit 180 px werden ausgeliefert. Nicht auf einem Handy oder Tablet geprüft.
- ✅ **EC-7, EC-8:** Satzzeichen, Emoji und Ziffern am Namensanfang sowie wiederholte Farben geprüft.

Vier Befunde (Low) behoben: Umbruch der Kachel bei langen Namen, „ß“ als „SS“, Menüknopf im Dunkeln, Logo im Dunkeln.

Offen, schon vor dieser Änderung vorhanden:
- **B-8 (Medium, AC-16):** Statusfilter der Fallliste und „Restore“ bei den Sicherungen sind bei 375 px nur 28 px statt 44 px hoch.
- **B-9 (Low):** Projekt- und Meilensteinname mit je 80 Zeichen ohne Leerzeichen führen bei 1280 px zu seitlichem Scrollen.

## Edge Cases
- ✅ **EC-1:** Ist der Speicher gesperrt, gilt Dark bis zum Neuladen, danach wieder System. Es erscheint keine Fehlermeldung.
- ✅ **EC-2:** Die gespeicherten Werte `purple`, `DARK`, `""` und ` dark` ergeben jeweils System.
- ✅ **EC-3:** Bei 375 px bricht der Titel mit 200 Zeichen um und verdeckt weder Status noch Knöpfe.
- ✅ **EC-4:** Ohne Fälle bleibt der Balken leer, darunter steht „No cases yet“.
- ✅ **EC-5:** Mit blockierten Schriftdateien erscheint der Text sofort in der Systemschrift (`font-display: swap`).
- ✅ **EC-6:** Bei reduzierter Bewegung laufen Aufklappen, Dialog und Menü ohne Animation.

## Bugs
Alle Befunde der ersten Runde sind behoben und erneut geprüft:
- **B-1 (High, behoben):** Bei Feldern mit Fehler war der Fokusrahmen nicht zu sehen, weil der Fehlerstil ihn überdeckte. Jetzt erscheint der blaue Rahmen, der rote Feldrand bleibt.
- **B-2 (Medium, behoben):** Die Kontrastprüfung übersah Farben mit Deckkraft. Betroffen waren der inaktive Reiter (4,12:1) und der Fehlerrahmen in Dunkel (2,75:1). Beide nutzen jetzt volle Tokens, und die Prüfung verbietet solche Fälle.
- **B-3 (Medium, behoben):** Die Prüfung auf feste Farben erkannte keine benannten CSS-Farben. Jetzt erkennt sie diese.
- **B-4 (Low, behoben):** Einige Radien waren fest auf 4, 10 oder 12 px gesetzt. Sie folgen jetzt `--radius`. Nur die kleine Pfeilspitze am Tooltip behält ihre eigene Rundung.
- **B-5 (Low, behoben):** Der offene Anteil im Fortschrittsbalken hatte dieselbe Farbe wie die leere Spur. Jetzt nutzt er die Statusfarbe `open`.
- **B-6 (Low, behoben):** Die neutrale Meldung wurde als Alarm vorgelesen. Jetzt nutzt sie `role="status"`, nur Fehlermeldungen bleiben Alarm.
- **B-7 (behoben):** Wechselte das Gerät das Farbschema vor dem Start der Seite, wurde das verpasst. Jetzt gleicht die Seite beim Start ab.

## Sicherheit
- Keine Auffälligkeiten. Das einzige eingebettete Skript ist ein fester Text ohne Nutzereingaben. Der gespeicherte Wert wird nur verglichen, nie eingefügt.
- Keine Anfragen an fremde Server, keine Endpunkte, keine Zugangsdaten im Client-Code.

## Automatisierte Tests
- **Unit (Vitest, `npm test`):** 12 Dateien, 51 Tests. Abgedeckt sind die Design-Prüfungen (AC-2, AC-3, AC-4), Farbschema, Startskript, Speicher, Kontrast, Fortschritt sowie die Bausteine Status, Fortschritt, Fallzeile, Listenzustände, Umschalter, Übersicht und Startseite.
- **E2E (Playwright, `npm run test:e2e`):** `tests/proj-1-design-system.spec.ts` mit 8 Tests (AC-5, AC-6, AC-7, EC-2, AC-8/AC-9, AC-13, AC-15, AC-16), alle grün.
- **`npm run check`** (Lint, Typprüfung, Struktur, Tests, Build) ist grün.

## Screenshots
![Startseite mit Umschalter und Link zum Design System](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-2/1798105637-startseite.png?raw=true)
![Übersicht: Hell und Dunkel nebeneinander (1440 px)](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-2/1798105640-design-system-desktop.png?raw=true)
![Übersicht bei 375 px](https://github.com/kaeptnslow/runbook/blob/factory-assets/screenshots/issue-2/1798105643-design-system-mobile.png?raw=true)
