# Installation mit Docker

Runbook läuft als **ein Docker-Container** auf einem eigenen Server. Diese Anleitung führt durch die erste Installation, Updates und einen Umzug. Die Befehle werden auf dem Server in einem Terminal eingegeben.

> **Sicherheitshinweis:** Runbook hat in dieser Version **keine Anmeldung**. Jedes Gerät, das Runbook erreicht, kann alles lesen, ändern und löschen. Betreibe Runbook deshalb **nur im lokalen Netzwerk** und gib den Port nie ins Internet frei (keine Portweiterleitung am Router, kein öffentlicher Proxy). In Kommentare und Screenshots gehören nur Testdaten.

## Voraussetzungen

- Ein Server mit Linux auf **x86-64 (amd64)** oder **ARM 64 Bit (arm64)**, zum Beispiel ein kleiner Heimserver
- **Docker** mit dem Zusatz **Docker Compose** (Befehl `docker compose`)
- Etwa 1 GB freier Speicher für das Image, dazu Platz für Daten und Sicherungen
- Der Ordner mit dem Runbook-Quellcode auf dem Server (zum Beispiel per `git clone` oder als entpacktes Archiv)

## Die Ordner

Runbook braucht zwei Ordner auf dem Server. Der Container selbst enthält keine Daten, er kann jederzeit gelöscht und neu erstellt werden.

| Ordner | Inhalt | Einstellung |
|---|---|---|
| Datenordner | Datenbank und Screenshots | `RUNBOOK_DATA_DIR` |
| Sicherungsordner | tägliche und manuelle Sicherungen | `RUNBOOK_BACKUP_DIR` |

Lege den Sicherungsordner am besten auf einen **anderen Datenträger** als den Datenordner, etwa eine zweite Festplatte oder ein eingehängtes Netzlaufwerk. Fällt ein Datenträger aus, bleibt so der andere erhalten.

**Schreibrechte:** Runbook läuft im Container ohne Root-Rechte, als Benutzer mit der Nummer **1000** (einstellbar mit `RUNBOOK_UID` und `RUNBOOK_GID`). Dieser Benutzer muss in beide Ordner schreiben dürfen. Die Ordner müssen vor dem ersten Start existieren.

```bash
sudo mkdir -p /srv/runbook/data /mnt/backup/runbook
sudo chown 1000:1000 /srv/runbook/data /mnt/backup/runbook
```

Die Pfade `/srv/runbook/data` und `/mnt/backup/runbook` sind Beispiele, wähle sie passend zu deinem Server.

## Einstellungen

Alle Einstellungen werden beim Start als Umgebungsvariablen mitgegeben. Eine `.env`-Datei ist nicht nötig, der Code bleibt unverändert.

| Variable | Bedeutung | Voreinstellung |
|---|---|---|
| `RUNBOOK_PORT` | Port, unter dem Runbook im Netzwerk erreichbar ist | `3000` |
| `RUNBOOK_DATA_DIR` | Datenordner auf dem Server | `./data` neben `compose.yaml` |
| `RUNBOOK_BACKUP_DIR` | Sicherungsordner auf dem Server | `./backups` neben `compose.yaml` |
| `RUNBOOK_TIMEZONE` | Zeitzone, nach der die tägliche Sicherung um 03:00 Uhr läuft | `Europe/Berlin` |
| `RUNBOOK_ALLOWED_HOSTS` | Weitere Hostnamen, unter denen Runbook aufgerufen wird, durch Kommas getrennt. Lokale Namen (etwa `runbook.lan`, Namen ohne Punkt) und IP-Adressen gehen immer. | leer |
| `RUNBOOK_UID`, `RUNBOOK_GID` | Benutzer und Gruppe, unter denen Runbook läuft | `1000` |
| `RUNBOOK_VERSION` | Name der Version des Image, hilft beim Zurückgehen | `latest` |

## Erste Installation

1. In den Ordner mit dem Runbook-Quellcode wechseln:
   ```bash
   cd /pfad/zu/runbook
   ```
2. Ordner anlegen und Schreibrechte setzen (siehe oben).
3. Image bauen und starten. Die Einstellungen stehen vor dem Befehl:
   ```bash
   RUNBOOK_DATA_DIR=/srv/runbook/data \
   RUNBOOK_BACKUP_DIR=/mnt/backup/runbook \
   RUNBOOK_VERSION=1 \
   docker compose up -d --build
   ```
4. Prüfen, ob Runbook läuft. Nach etwa einer halben Minute steht in der Spalte „Status“ `healthy`:
   ```bash
   docker compose ps
   ```
5. Im Browser `http://<adresse-des-servers>:3000` öffnen.

Damit du die Einstellungen nicht jedes Mal neu eingeben musst, kannst du den Befehl aus Schritt 3 in einer kleinen Skriptdatei außerhalb des Runbook-Ordners ablegen und diese später aufrufen.

Der Container startet nach einem Absturz oder einem Neustart des Servers von selbst wieder. Er bleibt nur aus, wenn du ihn mit `docker compose stop` oder `docker compose down` beendest. Beim Beenden schließt Runbook die Datenbank sauber.

## Sicherung und Wiederherstellung

Runbook sichert jede Nacht um 03:00 Uhr in der eingestellten Zeitzone und holt eine ausgefallene Sicherung beim nächsten Start nach. Auf der Seite „Backups“ lässt sich jederzeit eine Sicherung anlegen, herunterladen oder wiederherstellen. Beide Ordner dürfen dabei auf verschiedenen Datenträgern liegen.

## Update

1. **Vorher sichern:** In Runbook auf der Seite „Backups“ auf „Back up now“ klicken und warten, bis die neue Sicherung in der Liste steht.
2. Den neuen Quellcode holen, zum Beispiel:
   ```bash
   cd /pfad/zu/runbook
   git pull
   ```
3. Mit den gewohnten Einstellungen und einer neuen Versionsnummer neu bauen und starten:
   ```bash
   RUNBOOK_DATA_DIR=/srv/runbook/data \
   RUNBOOK_BACKUP_DIR=/mnt/backup/runbook \
   RUNBOOK_VERSION=2 \
   docker compose up -d --build
   ```
4. Mit `docker compose ps` prüfen, ob der Status `healthy` ist, und Runbook im Browser öffnen.

Die Daten bleiben beim Update im Datenordner erhalten. Die alte Version bleibt als Image `runbook:1` auf dem Server.

## Zurück zur vorigen Version

Falls nach einem Update etwas nicht stimmt:

1. Die vorige Version mit ihrer Versionsnummer starten, ohne neu zu bauen:
   ```bash
   RUNBOOK_DATA_DIR=/srv/runbook/data \
   RUNBOOK_BACKUP_DIR=/mnt/backup/runbook \
   RUNBOOK_VERSION=1 \
   docker compose up -d --no-build
   ```
2. Hat die neue Version die Datenbank schon umgestellt, zeigt die alte Version unter Umständen Fehler. Dann auf der Seite „Backups“ die Sicherung von **vor dem Update** wiederherstellen. Änderungen seit dieser Sicherung gehen dabei verloren.

Welche Images es gibt, zeigt `docker image ls runbook`.

## Umzug auf einen anderen Server

1. Auf dem alten Server auf der Seite „Backups“ eine Sicherung anlegen und herunterladen.
2. Auf dem neuen Server Runbook wie unter „Erste Installation“ einrichten.
3. Die heruntergeladene Sicherungsdatei in den Sicherungsordner des neuen Servers kopieren, mit Schreibrechten für den Runbook-Benutzer:
   ```bash
   sudo cp runbook-backup-*.sqlite /mnt/backup/runbook/
   sudo chown 1000:1000 /mnt/backup/runbook/runbook-backup-*.sqlite
   ```
4. Auf dem neuen Server auf der Seite „Backups“ diese Sicherung wiederherstellen.
5. Den alten Server erst abschalten, wenn auf dem neuen alles stimmt: `docker compose down`.

Alternativ lässt sich bei gestopptem Container der ganze Datenordner kopieren.

## Für Fachleute

- Image für beide Architekturen bauen: `docker buildx build --platform linux/amd64,linux/arm64 -t runbook .`
- Das Image enthält nur den Produktionsstand der Anwendung (Next.js im Modus „standalone“), läuft als Benutzer `node` und hat eine eingebaute Zustandsprüfung.
- Ohne Docker lässt sich derselbe Stand prüfen: `npm run build && npm run test:production`.
