# 0013 One Docker image, Compose with Postgres and Caddy, EU hosting

- **Status:** Accepted (running since 2026-12-18)
- **Date:** 2026-12-18

## Context

The pilot runs for a few groups of friends; the project should be easy to self-host. Data is private texts of European users.

## Decision

- **One Docker image** containing the server and the built web app.
- **Docker Compose** for production: `app`, `postgres` and `caddy` (automatic TLS, also for the short invite domain `cadavre.app` routing `/{code}` to the invite page).
- **Hosting in the EU** on a small VM (for example 2 vCPU, 4 GB). Daily encrypted `pg_dump` backups off the machine.
- Configuration only through environment variables (`.env.example` documents them).
- Health endpoint `/api/health`, structured logs (pino) to stdout.

## Consequences

- Web push requires HTTPS in production (localhost is exempt during development).
- Scaling beyond one instance needs the advisory lock (ADR 0006) and `LISTEN/NOTIFY` (ADR 0004).
