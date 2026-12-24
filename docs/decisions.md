# Projektweite Entscheidungen

## ADR-001: Next.js als technische Basis
- **Status:** Accepted · 2026-12-24
- **Gilt für:** alle Features
- **Kontext:** Runbook braucht eine Weboberfläche und einen Server für Daten und MCP-Zugang.
- **Entscheidung:** Next.js mit den Standardbausteinen des Kits: TypeScript, Tailwind, shadcn/ui, Vitest, Playwright, npm.
- **Alternativen:** Keine gegenübergestellt. Der Betreiber hat Next.js vorgegeben, weil das Kit darauf ausgelegt ist.
- **Folgen:** Oberfläche und Server liegen in einer Anwendung. Die Anleitungen des Kits gelten direkt.

## ADR-002: SQLite in einem einzelnen Container
- **Status:** Accepted · 2026-12-24
- **Gilt für:** PROJ-2 bis PROJ-10
- **Kontext:** Ein Nutzer, mehrere Projekte, Betrieb auf einem eigenen Server. Ein Umzug soll einfach bleiben.
- **Entscheidung:** SQLite als Datenbankdatei, Screenshots als Dateien daneben, alles in einem Docker-Container mit dauerhaftem Datenordner.
- **Alternativen:** Supabase wurde verworfen, weil der Eigenbetrieb aus vielen Diensten besteht und für einen Nutzer zu schwer ist.
- **Folgen:** Sicherung und Umzug betreffen einen Ordner. Die Anwendung läuft in genau einer Instanz. Eine spätere Anmeldung wird selbst gebaut. Das Kit bringt keine Anleitung für SQLite mit.
- **Aufwand einer Umkehr:** mittel, Datenzugriff und Bestand müssten umziehen.

## ADR-003: Erste Version ohne Anmeldung
- **Status:** Accepted · 2026-12-24
- **Gilt für:** PROJ-1 bis PROJ-7, endet mit PROJ-8
- **Kontext:** Runbook hat einen Nutzer und läuft im lokalen Netzwerk.
- **Entscheidung:** Keine Anmeldung und keine Zugangsschlüssel. Projekt-IDs ordnen zu und sind kein Zugangsschutz.
- **Alternativen:** Anmeldung von Anfang an, vom Betreiber zugunsten eines einfachen Starts zurückgestellt.
- **Folgen:** Jedes Gerät im lokalen Netzwerk kann alles lesen und ändern. Ein Betrieb außerhalb des lokalen Netzwerks ist erst nach PROJ-8 zulässig.
