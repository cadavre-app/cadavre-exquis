# Architecture Decision Records

One file per decision, numbered. Format: status, context, decision, alternatives, consequences.
Status values: Proposed, Accepted, Superseded by NNNN, Deprecated.

| # | Decision | Status |
|---|---|---|
| [0001](0001-tech-stack.md) | Tech stack: TypeScript end to end, npm workspaces monorepo | Accepted |
| [0002](0002-modular-monolith.md) | Modular monolith with a pure domain core and channel adapters | Accepted |
| [0003](0003-frontend-pwa.md) | Frontend: React + Vite as an installable PWA | Accepted |
| [0004](0004-backend-api-and-realtime.md) | Backend: Fastify, REST with zod, Server-Sent Events | Accepted |
| [0005](0005-database.md) | PostgreSQL with Drizzle; PGlite for local development and tests | Accepted |
| [0006](0006-scheduling-and-time.md) | Scheduling by database sweeper; time zones with Temporal | Accepted |
| [0007](0007-authentication-and-identity.md) | Own session auth, email link, OAuth/OIDC via openid-client | Accepted |
| [0008](0008-notifications.md) | Web Push (VAPID) and email behind a notification hub | Accepted |
| [0009](0009-reservation-timer.md) | Reservation as a server-side lease with autosave heartbeat | Accepted |
| [0010](0010-fold-and-content-visibility.md) | Shared sentence splitter; visibility enforced in the API | Accepted |
| [0011](0011-i18n-and-content-packs.md) | i18next; start inspirations as content packs per locale | Accepted |
| [0012](0012-speech-input-and-output.md) | On-device dictation and read-aloud | Accepted |
| [0013](0013-hosting-and-deployment.md) | One Docker image, Compose with Postgres and Caddy, EU hosting | Accepted |
| [0014](0014-matrix-integration-path.md) | Matrix: same web app in widget mode, plus a bot | Proposed |
| [0015](0015-account-deletion.md) | Account deletion anonymizes contributions; data export | Accepted |

"Accepted" here means: decided for the pilot implementation on 2026-12-18 and implemented in this repository. All decisions are open to revision after the pilot.
