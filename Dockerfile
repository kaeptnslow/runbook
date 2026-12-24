# syntax=docker/dockerfile:1
# Runbook as one container (ADR-002). Builds for linux/amd64 and linux/arm64:
#   docker buildx build --platform linux/amd64,linux/arm64 -t runbook .
# Installation and operation: docs/installation.md

# --- Build: all packages, production build, runtime folder --------------------------------------
FROM node:26-slim AS build
WORKDIR /src
ENV NEXT_TELEMETRY_DISABLED=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build && node scripts/assemble-runtime.mjs /runtime

# --- Runtime: only the server, its packages and the build output, without root rights -----------
FROM node:26-slim AS runtime
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    TZ=Europe/Berlin \
    RUNBOOK_DATA_DIR=/data \
    RUNBOOK_BACKUP_DIR=/backups \
    RUNBOOK_ALLOWED_HOSTS=""
WORKDIR /app
# The program files belong to root and stay read-only for the server; only the two folders are
# writable. The node user (UID 1000) comes with the base image.
COPY --from=build /runtime ./
RUN mkdir -p /data /backups && chown node:node /data /backups
USER node
VOLUME ["/data", "/backups"]
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 CMD ["node", "healthcheck.mjs"]
# Node runs the server directly: SIGTERM from "docker stop" reaches it, open requests finish and
# the database is closed before the process ends.
CMD ["node", "server.js"]
