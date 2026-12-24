# Design: PROJ-7 Backup & Restore

**Spec:** [spec.md](spec.md)

## A) Komponenten
```
Navigation (PROJ-2), unten
+-- Link „Backups" neben „Design System" (AC-8)

Jede Seite
+-- Hinweis oben im Inhalt, nur bei Problemen (AC-11)
    +-- Grund („The last backup failed: …" / „No backup in the last 48 hours")
    +-- Link „Open Backups"

Seite „Backups" (/backups)
+-- Kopf: Titel, kurze Erklärung, Knopf „Back up now" (AC-3)
+-- Hinweis Speicherort, wenn keiner festgelegt ist (AC-7)
+-- Fortschritt „Backing up…" und Ergebnis (Erfolg oder Grund) (AC-3, EC-4, EC-5)
+-- leerer Zustand: „No backups yet" + „Back up now" (AC-9)
+-- Liste, neueste zuerst (AC-8, AC-16)
|   +-- Zeile: Datum, Art (Daily, Weekly, Manual, Before restore), Größe
|   +-- Kennzeichen „Unusable" mit Grund (EC-1, EC-6, EC-9)
|   +-- „Download" (AC-10), „Restore" (AC-12)
+-- Dialog „Restore backup?" (AC-12 bis AC-14)
    +-- lädt: Prüfung der Datei, Zahlen
    +-- unbrauchbar: Grund, kein Wiederherstellen (EC-1, EC-6, EC-9)
    +-- Übersicht: Zeitpunkt; Projekte, Fälle, Bilder je „In backup" und „Current"
    +-- Warnung: der aktuelle Stand wird ersetzt, vorher wird er gesichert
    +-- Eingabe „Type RESTORE to confirm", Knopf „Restore" erst danach aktiv (AC-13)
    +-- „Restoring…", danach lädt die Seite neu; bei Fehler der Grund (AC-14)
```

## B) Datenmodell
Keine neue Tabelle in der Datenbank. Neu sind Dateien:

**Sicherungsdatei** (eine Datei je Sicherung, AC-1):
- Selbst eine SQLite-Datei: eine stimmige Kopie der Datenbank plus zwei Zusatztabellen
  - Bilder: je Bild die Kennung und der Inhalt
  - Angaben: Format der Sicherung, Schemaversion der Datenbank, Zeitpunkt, Art, Zahl der Projekte, Fälle und Bilder
- Name: `runbook-backup-<Zeitpunkt UTC>-<Art>.sqlite`, Art = `daily`, `manual` oder `pre-restore`. „Weekly" wird nicht gespeichert, sondern abgeleitet: die erste tägliche Sicherung einer Kalenderwoche (AC-5).
- Nur Dateien mit genau diesem Namensmuster gelten als Sicherung. Alles andere im Ordner wird weder gelesen, verändert noch gelöscht (EC-7).

**Ordner** (AC-7): festgelegt über die Umgebungsvariable `RUNBOOK_BACKUP_DIR` bei der Installation. Fehlt sie, liegt er als `backups` im Datenordner; die Seite weist dann darauf hin, dass das bei einem Ausfall der Festplatte nicht schützt.

**Zustand der Sicherung** (AC-11): eine kleine Datei `backup-state.json` im Datenordner mit dem letzten Fehlschlag (Zeitpunkt, Art, Grund). Eine gelungene Sicherung löscht den Eintrag. Das Wiederherstellen ersetzt diese Datei nicht.

**Wiederherstellen:** ein Arbeitsordner `.restore` im Datenordner mit dem neuen Stand, dem alten Stand und einer Markierung „Austausch läuft" (EC-2).

## C) Technische Entscheidungen
- **Format als SQLite-Datei:** SQLite bringt eine eingebaute Prüfung auf Beschädigung mit (AC-4, EC-1), braucht kein neues Paket und lässt sich mit dem vorhandenen Datenbankzugang lesen. Bilder liegen als Inhalt in der Datei, nicht als Pfad; ihre Kennungen müssen dem bekannten Muster (32 Hex-Zeichen) entsprechen, sonst ist die Datei unbrauchbar. Damit kann eine Datei nie außerhalb des Datenordners schreiben (EC-9).
- **Stimmiger Stand während der Arbeit (EC-8, AC-1):** Die Kopie der Datenbank entsteht in einem Schritt (Momentaufnahme). Danach werden die Bilder dieser Momentaufnahme eingelesen. Solange das läuft, werden gelöschte Bilddateien nicht sofort entfernt, sondern beim nächsten Aufräumen. Neue Bilder sind in der Momentaufnahme nicht enthalten und werden nicht gebraucht. Fehlt ein Bild schon vorher auf der Festplatte, wird es aus der Sicherung entfernt, damit kein Fall darauf verweist. Schreiben bleibt während der Sicherung möglich.
- **Prüfung vor „erfolgreich" (AC-4):** Die Datei wird zuerst unter einem Zwischennamen geschrieben, dann geöffnet und geprüft (Datenbankprüfung, Angaben, jedes Bild vorhanden und in der erwarteten Größe). Erst danach wird sie umbenannt. Schlägt etwas fehl (Ordner fehlt, nicht beschreibbar, voll), wird der Zwischenname entfernt, ältere Sicherungen bleiben unberührt, und der Fehlschlag wird mit Grund festgehalten (EC-5).
- **Aufräumen (AC-5, AC-6):** nach jeder gelungenen Sicherung. Täglich: die 7 neuesten bleiben, dazu die erste tägliche der 4 neuesten Kalenderwochen (Woche ab Montag, Serverzeit). Von Hand und vor dem Wiederherstellen: je die 5 neuesten. Nur Dateien mit unserem Namensmuster werden betrachtet (EC-7).
- **Zeitplan (AC-1, AC-2, EC-4):** Beim Start der Anwendung beginnt ein Zeitgeber, der jede Minute prüft, ob eine tägliche Sicherung fällig ist: fällig, wenn es Projekte gibt und seit dem letzten 03:00 Uhr Serverzeit keine tägliche Sicherung entstanden ist. Das deckt 03:00 Uhr, das Nachholen beim Start (älter als 24 Stunden oder noch keine; erste Prüfung nach einer Minute) und das Nachholen nach einem belegten Zeitpunkt ab. Nach einem Fehlschlag wartet der Zeitgeber 30 Minuten bis zum nächsten Versuch.
- **Ohne Projekte keine tägliche Sicherung:** Ein frisch installiertes, leeres Runbook würde sonst über eine Woche die mitgebrachten Sicherungen aus dem Ordner verdrängen (AC-16). Von Hand geht es immer.
- **Eine Sache zurzeit (EC-4):** Sichern und Wiederherstellen laufen nacheinander. Kommt ein zweiter Auslöser, erhält er „A backup is already running." bzw. „Restore in progress." und es passiert nichts.
- **Wiederherstellen (AC-12 bis AC-15):**
  1. Datei vollständig prüfen (wie AC-4), Schemaversion vergleichen: neuer als die laufende Version → abgelehnt mit Grund (EC-6).
  2. Sperre setzen: Änderungen aus Oberfläche und MCP werden mit „Restore in progress" abgelehnt, Lesen geht weiter (EC-3). Die Sperre gilt zusätzlich direkt an der Datenbank, falls eine Änderung schon unterwegs war.
  3. Aktuellen Stand sichern (Art `pre-restore`). Gelingt das nicht, wird nichts ersetzt; die Meldung nennt den Grund (AC-14).
  4. Neuen Stand im Arbeitsordner vorbereiten: Datenbank aus der Sicherung, an die laufende Version angepasst (die vorhandenen Migrationen, EC-6), Bilder als Dateien.
  5. Austausch: Datenbank schließen, Markierung setzen, Datenbank und Bilderordner per Umbenennen tauschen, Markierung entfernen, Datenbank neu öffnen.
- **Alles oder nichts, auch beim Neustart (EC-2):** Beim Öffnen der Datenbank wird zuerst der Arbeitsordner geprüft. Steht die Markierung, wird der Austausch zu Ende geführt (neuer Stand). Fehlt sie, wird der halb vorbereitete neue Stand verworfen (alter Stand). Umbenennen im selben Ordner ist ein Schritt ohne Zwischenzustand.
- **Der Ordner der Sicherungen bleibt (AC-15):** Der Austausch betrifft nur Datenbank und Bilderordner.
- **Nach Neuinstallation (AC-16):** Die Liste liest den Ordner bei jedem Aufruf neu; Sicherungen eines anderen Servers erscheinen dort und lassen sich wie eigene wiederherstellen.
- **Liste (EC-1):** Beim Anzeigen wird jede Datei kurz geöffnet und ihre Angaben gelesen (Ergebnis gemerkt, solange sich Größe und Änderungszeit nicht ändern). Ist das nicht möglich, steht sie als „Unusable" da. Die gründliche Prüfung läuft beim Öffnen von „Restore" und noch einmal beim Wiederherstellen.
- **Hinweis auf jeder Seite (AC-11):** Das Seitengerüst fragt bei jedem Aufruf: Ist der letzte Fehlschlag neuer als die neueste Sicherung → Hinweis mit Grund. Sonst: Gibt es Projekte und keine Sicherung in den letzten 48 Stunden → Hinweis. Beides verschwindet mit der nächsten gelungenen Sicherung.
- **Fremde Webseiten (AC-17):** Sichern und Wiederherstellen laufen durch die bestehende Herkunftsprüfung für Änderungen (nur JSON, gleiche Herkunft, lokaler Hostname). Herunterladen und die Prüfung vor „Restore" sind Lesezugriffe; sie werden abgelehnt, wenn der Browser sie als Anfrage einer anderen Seite kennzeichnet oder der Hostname nicht lokal ist (Schutz gegen DNS-Rebinding). Antworten tragen zusätzlich die Angabe, dass nur die eigene Seite sie einbinden darf.
- **Download (AC-10):** Die Datei wird unverändert und als Anhang ausgeliefert, nur wenn ihr Name dem Muster entspricht und sie brauchbar ist.

## D) Abhängigkeiten
- Keine neuen Pakete. SQLite (eingebaut in Node), Dateisystem und Zeitgeber der Laufzeit.

## E) Backend nötig?
Ja, weil Dateien auf dem Server geschrieben, geprüft und ausgetauscht werden und ein Zeitgeber im Server läuft.

## Decision Log
- **Sicherung als SQLite-Datei mit Bildern darin** | **Alternative:** ZIP- oder Tar-Archiv | **Abwägung:** kein neues Paket, eingebaute Prüfung, kein Pfad aus der Datei wird je zum Schreiben benutzt (EC-9); dafür ist die Datei nicht mit einem Packprogramm zu öffnen. (2026-12-24)
- **Speicherort per Umgebungsvariable** | **Alternative:** Einstellung in der Oberfläche | **Abwägung:** Die Spec schließt Einstellungen in der Oberfläche aus; die Installation legt den Ordner ohnehin als Laufwerk fest. (2026-12-24)
- **Standardordner im Datenordner** | **Alternative:** Ordner neben dem Datenordner | **Abwägung:** Im Container ist nur der Datenordner dauerhaft; daneben gingen die Sicherungen beim Neuaufbau verloren. (2026-12-24)
- **„Weekly" abgeleitet** | **Alternative:** eigene Art beim Schreiben | **Abwägung:** Ob eine Sicherung die erste der Woche ist, steht erst fest, wenn sie geschrieben ist; abgeleitet bleibt es stimmig, auch nach dem Löschen. (2026-12-24)
- **Austausch per Umbenennen mit Markierung** | **Alternative:** Inhalt in die offene Datenbank kopieren | **Abwägung:** Umbenennen ist ein Schritt ohne Mischzustand und übersteht einen Neustart (EC-2). (2026-12-24)
- **Fortschritt ohne Prozentangabe** | **Alternative:** Prozent je Bild | **Abwägung:** Eine Sicherung dauert bei der geplanten Datenmenge Sekunden; „Backing up…" bis zum Ergebnis genügt. (2026-12-24)

## Umsetzung
- **Regeln ohne Ein-/Ausgabe:** `src/lib/backups.rules.ts` (Dateinamen, Aufbewahrung, „Weekly", Fälligkeit 03:00, Hinweis nach 48 Stunden, `RESTORE`).
- **Sicherungsdatei:** `src/lib/server/backup-file.ts` (Schreiben über `.partial` mit Prüfung und Umbenennen, schnelle und gründliche Prüfung, Vorbereiten des neuen Stands mit Migrationen).
- **Austausch:** `src/lib/server/restore-swap.ts` (Arbeitsordner `.restore`, Markierung `commit`, Fortsetzen oder Verwerfen beim Öffnen der Datenbank in `db.ts`).
- **Ablauf:** `src/lib/server/backups.ts` (Liste, Sichern, Aufräumen, Übersicht, Wiederherstellen, Hinweis, täglicher Takt), `src/lib/server/maintenance.ts` (eine Operation zurzeit, Schreibsperre, Bilder zurückhalten), `src/lib/server/backup-runtime.ts` (echte Ordner und Verbindung).
- **Zeitgeber:** `src/instrumentation.ts` startet `src/lib/server/backup-schedule.ts` einmal je Serverprozess.
- **Endpunkte:** `POST /api/backups` (Back up now), `GET /api/backups/[name]` (Übersicht), `GET /api/backups/[name]/download`, `POST /api/backups/[name]/restore` mit `{ "confirm": "RESTORE" }`.
- **Oberfläche:** `src/app/backups/page.tsx`, `src/features/backups/` (Liste, Dialog, Hinweis), Link in `app-sidebar.tsx`, Hinweis über `app-shell.tsx` aus `layout.tsx`.

### Abweichungen und Ergänzungen
- **Schreibsperre doppelt:** Neben der Prüfung an den Endpunkten (Antwort 423 „Restore in progress. Nothing was changed.", MCP-Befehle mit Änderung liefern denselben Fehler) setzt Runbook die laufende Datenbank während des Wiederherstellens auf „nur lesen". So geht auch eine Änderung, die schon unterwegs war, nicht verloren, sondern wird abgelehnt. Lesende MCP-Befehle bleiben möglich.
- **Gleichzeitiger Auslöser (EC-4):** Antwort 409 mit „A backup is already running." bzw. „Restore in progress.".
- **Download nur für brauchbare Sicherungen:** Unbrauchbare Dateien zeigen keinen Download-Knopf; der Endpunkt antwortet 404.
- **Fehlende Bilddateien:** Fehlt eine Bilddatei schon vor der Sicherung, wird ihr Eintrag in der Sicherung entfernt, damit kein Fall auf ein fehlendes Bild zeigt (EC-8).
- **Nach dem Wiederherstellen** lädt die Seite vollständig neu und zeigt „The backup was restored"; die vorherige Sicherung steht als „Before restore" in der Liste.
- **Prüfsumme über die ganze Datei (#18):** Neue Sicherungen tragen in `backup_meta` den Eintrag `checksum` mit dem Wert `<Zufallswert>:<SHA-256>`. Berechnet wird über alle Bytes der Datei, wobei die 64 Zeichen der Prüfsumme als „0“ zählen; danach wird sie an genau diese Stelle geschrieben, die Länge bleibt gleich. Die gründliche Prüfung (Übersicht vor „Restore“ und Wiederherstellen) vergleicht sie zuletzt; jede Abweichung macht die Sicherung unbrauchbar („damaged“). Sicherungen ohne Prüfsumme aus früheren Versionen bleiben nutzbar, sofern `backup_meta` nur die bisherigen Einträge enthält. Eine Sicherung bleibt eine einzelne Datei.
