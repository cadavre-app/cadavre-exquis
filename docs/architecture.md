# Architecture

**Status:** Accepted for the pilot · **Date:** 2026-12-18 · **Scope:** pilot (standalone mobile web app), with the Matrix widget and later channels in view.

This document gives the big picture. Each decision and its alternatives are recorded as an ADR in [`adr/`](adr/README.md). Product rules come from the [game design document](de/game-design-document.md) (German); when in doubt, the game design document wins.

## 1. What drives the architecture

The game is small in data and traffic (a few groups of friends in the pilot), but it has a few hard requirements that shape everything:

| Driver | Source | Consequence |
|---|---|---|
| Texts stay hidden until the reveal; the next writer sees only the last sentence | GDD 3.3, 3.5 | The server is the only place that holds full texts. The API decides per request what a person may see. |
| Timed reservation (15 min idle timer, pause, auto-send, push 5 min before expiry, 10 min grace at the reveal) | GDD 3.4, 3.5, D-25 | Timers are server-authoritative, persisted in the database and driven by a scheduler. The client only displays them. |
| No text is ever lost; drafts sync across devices | GDD 1, 3.3 | Drafts are server-side records with continuous autosave plus a local copy in the browser. |
| Fixed reveal time per match, weekly or one-off | GDD 3.1, 3.5 | Rounds are scheduled in the match's time zone, stored as UTC instants. |
| Mobile web app first, installable, web push | Roadmap, D-20 | PWA with a service worker, Web Push (VAPID), email fallback. |
| Matrix widget next, Telegram/Discord/native later | D-24 | One game core, several channels: identity, notifications and UI entry points are adapters. |
| German, English and French, localized start inspirations | D-15, 3.6 | i18n in UI, emails and push texts; content packs per locale. |
| Open source, small team | – | One language (TypeScript), one deployable, one database, self-hostable with Docker Compose. |

## 2. Tech stack at a glance

| Concern | Choice | ADR |
|---|---|---|
| Language, repo | TypeScript everywhere, npm workspaces monorepo | [0001](adr/0001-tech-stack.md) |
| System shape | Modular monolith: one server process, domain core with channel adapters | [0002](adr/0002-modular-monolith.md) |
| Frontend | React + Vite, PWA (custom service worker), React Router, TanStack Query | [0003](adr/0003-frontend-pwa.md) |
| API | Node.js + Fastify, REST/JSON with zod schemas and OpenAPI, Server-Sent Events for live updates | [0004](adr/0004-backend-api-and-realtime.md) |
| Data | PostgreSQL, Drizzle ORM and migrations; PGlite (embedded Postgres) for local runs and tests | [0005](adr/0005-database.md) |
| Time and jobs | Sweeper over deadline columns in the database, Temporal API for time zones | [0006](adr/0006-scheduling-and-time.md) |
| Login | Own session auth, passwordless email link, Google/Apple/Microsoft/Facebook via openid-client; Matrix OpenID later | [0007](adr/0007-authentication-and-identity.md) |
| Notifications | Web Push (VAPID) and email (SMTP), behind a notification hub | [0008](adr/0008-notifications.md) |
| Reservation timer | Server-side lease, autosave as heartbeat, auto-pause without push | [0009](adr/0009-reservation-timer.md) |
| Hiding texts | Shared deterministic sentence splitter, fold stored at submit, visibility enforced in the API | [0010](adr/0010-fold-and-content-visibility.md) |
| Languages and content | i18next (ICU), theme packs as versioned JSON per locale | [0011](adr/0011-i18n-and-content-packs.md) |
| Dictation and read-aloud | On-device: OS keyboard dictation, `speechSynthesis` with a ranked, selectable voice | [0012](adr/0012-speech-input-and-output.md) |
| Hosting | One Docker image, Docker Compose with Postgres and Caddy, EU hosting | [0013](adr/0013-hosting-and-deployment.md) |
| Matrix (phase 2) | Same web app in widget mode via matrix-widget-toolkit, plus a bot | [0014](adr/0014-matrix-integration-path.md) |

## 3. System context and containers

```mermaid
flowchart TB
  player(["Player / game master<br/>phone or desktop browser"])

  subgraph clients["Clients"]
    pwa["Web app (PWA)<br/>React + Vite<br/>service worker: offline shell, push"]
    widget["Matrix widget (phase 2)<br/>same web app in widget mode"]
    native["Native apps (later)<br/>Capacitor shell around the web app"]
  end

  subgraph srv["Server: one Node.js process (modular monolith)"]
    api["HTTP API<br/>Fastify, REST + OpenAPI"]
    sse["Live updates<br/>Server-Sent Events per match"]
    auth["Auth module<br/>sessions, email link, OAuth (openid-client)"]
    core["Game core<br/>matches, rounds, stories,<br/>reservations, suggestions, fold"]
    jobs["Sweeper<br/>reveal, timers, reminders"]
    hub["Notification hub<br/>channel adapters"]
  end

  db[("PostgreSQL / PGlite<br/>game data, drafts, sessions,<br/>deadlines")]

  idp["Identity providers<br/>Google, Apple, Microsoft, Facebook"]
  push["Browser push services<br/>Apple, Google, Mozilla"]
  smtp["SMTP provider<br/>magic links, email fallback"]
  matrix["Matrix homeserver (phase 2)<br/>OpenID check, bot messages"]

  player --> pwa
  player -.-> widget
  player -.-> native
  pwa -- "HTTPS JSON" --> api
  pwa -- "EventSource" --> sse
  widget -. "HTTPS JSON, bearer token" .-> api
  native -.-> api

  api --> auth
  api --> core
  jobs --> core
  core --> hub
  core -- "domain events" --> sse
  auth --> db
  core --> db
  jobs --> db

  auth -- "OIDC / OAuth 2" --> idp
  hub -- "Web Push (VAPID)" --> push
  hub -- "SMTP" --> smtp
  auth -- "magic link" --> smtp
  hub -. "bot adapter" .-> matrix
  auth -. "OpenID userinfo" .-> matrix
  push -- "notification" --> pwa
```

Dashed lines are planned for later phases. Everything in the "Server" box is one deployable; modules talk through function calls, not the network.

## 4. Server modules

```mermaid
flowchart LR
  subgraph adapters_in["Inbound adapters"]
    rest["REST routes"]
    ssein["SSE endpoint"]
    workers["Sweeper"]
    botin["Matrix bot commands<br/>(phase 2)"]
  end

  subgraph core["Game core (packages/domain + server/modules)"]
    matchm["Match and round<br/>schedule, rollover, reveal"]
    storym["Stories and contributions<br/>fold"]
    resm["Reservations<br/>lease, pause, expiry"]
    sugg["Suggestions<br/>first visit before revisit"]
    draftm["Drafts<br/>autosave, My drafts"]
    social["After the reveal<br/>comments, reactions, share links"]
    feed["Activity feed<br/>content-free events"]
  end

  subgraph ports["Outbound ports"]
    repo["Repositories (Drizzle)"]
    notifyp["Notifier"]
    clock["Clock"]
    eventbus["Event bus (in-process, NOTIFY later)"]
  end

  rest --> matchm & storym & resm & sugg & draftm & social
  workers --> matchm & resm & storym
  botin -.-> resm & storym
  ssein --> eventbus
  core --> repo & notifyp & clock & eventbus

  notifyp --> webpush["Web Push adapter"]
  notifyp --> email["Email adapter"]
  notifyp -.-> mxbot["Matrix bot adapter"]
```

Pure rules (sentence fold, suggestion order, round schedule, reservation state transitions) live in `packages/domain` without I/O, so the web app can run the same code for the fold preview and they can be unit-tested exhaustively.

## 5. Data model (pilot)

```mermaid
erDiagram
  USER ||--o{ IDENTITY : "logs in with"
  USER ||--o{ MEMBERSHIP : has
  GROUP ||--o{ MEMBERSHIP : has
  GROUP ||--o{ MATCH : runs
  MATCH ||--o{ ROUND : has
  MATCH ||--o{ PREDEFINED_INSPIRATION : "may define"
  ROUND ||--o{ STORY : contains
  STORY ||--o{ CONTRIBUTION : "chain of"
  STORY ||--o| RESERVATION : "locked by (max one active)"
  USER ||--o{ DRAFT : owns
  STORY ||--o{ COMMENT : "after reveal"
  STORY ||--o{ REACTION : "after reveal"
  MATCH ||--o{ ACTIVITY_EVENT : logs
  USER ||--o{ PUSH_SUBSCRIPTION : registers

  USER {
    uuid id
    text locale
    text display_name
    timestamptz deleted_at "anonymized placeholder, ADR 0015"
  }
  IDENTITY {
    text provider "google, apple, email, matrix ..."
    text subject
  }
  GROUP {
    uuid id
    text invite_code "short link, e.g. k7x2"
    text external_ref "Matrix room id later"
  }
  MEMBERSHIP {
    text nickname
    text role "game_master or player"
    jsonb notification_prefs
  }
  MATCH {
    text name
    text language "de or en, source of inspirations"
    text rhythm "weekly or once"
    text weekday_and_time "weekly only"
    timestamptz end_at "once only"
    text time_zone "IANA, e.g. Europe/Berlin"
    text theme_pack "nullable"
    text inspiration_mode "random or predefined"
  }
  ROUND {
    int number
    timestamptz reveal_at
    text status "open, grace, revealed"
  }
  STORY {
    uuid starter_id
    text inspiration_ref
    text inspiration_text
    text status "active, ended, carried_over"
  }
  CONTRIBUTION {
    int seq
    uuid author_id
    text body "max 1000 chars"
    text fold_sentence "frozen at submit"
    text status "final (undo_window only in old rows)"
    timestamptz final_at
  }
  RESERVATION {
    uuid user_id
    text state "running, paused, auto_paused"
    timestamptz expires_at
    timestamptz last_seen_at
    timestamptz warned_at
  }
  DRAFT {
    uuid story_id "nullable when returned"
    text body
    int revision
    timestamptz updated_at
  }
```

`GROUP` and `MATCH` are separate even though the pilot has one active match per group (GDD 3.1), because a Matrix room or a Telegram chat is a group that may run several matches over time.

## 6. Key lifecycles

### 6.1 Reservation

```mermaid
stateDiagram-v2
  [*] --> Running : "Weiterschreiben" (reserve)
  Running --> Running : input / autosave (expires_at = now + 15 min)
  Running --> Paused : Pause button or push action (no time limit)
  Paused --> Running : Resume or new input
  Running --> Final : Send (final at once, D-33)
  Running --> Final : timer expired with text, writer warned or watching
  Running --> Returned : "Zurückgeben", timer expired with empty draft, or expired unseen (text kept in My drafts)
  Paused --> Released : reveal reached (draft kept in My drafts)
  Final --> [*]
  Returned --> [*]
  Released --> [*]
```

The timer keeps running when the app is left, so a story is never blocked by accident. A sent contribution is final at once; there is no undo (D-33), so the story is free for the next writer immediately. Details: [ADR 0009](adr/0009-reservation-timer.md).

### 6.2 Round

```mermaid
stateDiagram-v2
  [*] --> Open : match created / previous round revealed
  Open --> Grace : reveal_at reached and someone is actively writing
  Open --> Revealed : reveal_at reached, nobody writing
  Grace --> Revealed : 10 min passed (running drafts auto-sent)
  Revealed --> [*]
  note right of Revealed
    Weekly: next round opens immediately.
    Stories with only their beginning move to the next round.
    Notifications: "Die Geschichten der Woche sind da".
  end note
```

### 6.3 Continuing a story (happy path with push warning)

```mermaid
sequenceDiagram
  autonumber
  participant P as Player (PWA)
  participant SW as Service worker
  participant API as API
  participant DB as PostgreSQL
  participant J as Sweeper job
  participant WP as Push service

  P->>API: GET /matches/:id/suggestion
  API->>DB: rank free stories (first visit before revisit)
  API-->>P: story id, contribution number (no text)
  P->>API: POST /stories/:id/reservation
  API->>DB: insert reservation (unique active per story)
  API-->>P: fold sentence of last contribution, expires_at
  loop while typing (debounced ~1.5 s)
    P->>API: PUT /drafts/:id (body, revision)
    API->>DB: save draft, expires_at = now + 15 min
  end
  Note over P: app goes to background
  J->>DB: find running reservations with expires_at - 5 min passed, not warned
  J->>WP: push "Noch 5 Minuten" with actions Pause / Send
  WP->>SW: push event
  SW->>API: POST /reservations/:id/pause (action tapped)
  Note over P: later, back in the app
  P->>API: POST /reservations/:id/resume
  P->>API: POST /stories/:id/contributions (body, fold shown in preview)
  API->>DB: final contribution, end reservation, activity event
  API-->>P: SSE: story free again, next suggestion available
```

## 7. Repository layout (proposed)

```
apps/
  web/              React PWA (UI strings in src/i18n); later also built in Matrix widget mode
  server/           Fastify API, SSE, auth, sweeper, notification adapters, push/email texts
packages/
  domain/           Pure game rules: fold, suggestion order, round schedule, state machines
  contract/         zod schemas for the API, generated OpenAPI document, typed client
  content/          Start inspirations and theme packs per locale (JSON), validated by schema
docs/
  adr/              Architecture decision records
  architecture.md   This document
  de/               Product documents (German)
design/             Wireframes
docker/             Dockerfile, compose.yaml, Caddyfile
```

## 8. Security and privacy notes

- **Hidden until reveal:** list and overview endpoints never return contribution bodies. Before the reveal, a person can read only (a) the fold sentence of the story they currently hold a reservation for and (b) their own contributions and drafts. After the reveal, members of the group can read the whole round. Integration tests assert this for every endpoint ([ADR 0010](adr/0010-fold-and-content-visibility.md)).
- **No end-to-end encryption:** the server has to compute folds, run auto-send and reveal stories, so it needs plaintext. Data is encrypted in transit (TLS) and at rest (disk or volume encryption, encrypted backups).
- **Data minimization:** from identity providers we keep only a stable subject id, display name and (for the email link and fallback) the email address. No profile pictures (text only).
- **GDPR:** hosting in the EU; export (`GET /api/me/export`) and deletion (`POST /api/me/delete`) of a user's data. Deleting an account anonymizes contributions ("former member") instead of tearing holes into stories; all other personal data is removed ([ADR 0015](adr/0015-account-deletion.md)).
- **Abuse limits:** 1,000 character cap per contribution, rate limits on auth and write endpoints, unguessable invite codes and share tokens. Reporting and moderation come after the pilot (D-09).

## 9. Open questions and pilot defaults

These came up while designing and building and are not answered by the game design document. The pilot implementation uses the defaults below; they are listed as assumptions in the game design document (section 6) for confirmation.

| # | Question | Pilot default (implemented) |
|---|---|---|
| 1 | May a person hold several reservations at once? | No: at most one active reservation (running or paused) per person and match. "Continue writing" leads back to it. |
| 2 | Does a carried-over story (only its beginning at the reveal) count as the starter's entry ticket in the next round? | Yes. The story moves to the next round; the starter does not start another one. |
| 3 | Someone is writing the first contribution of their own story at the reveal. | No grace for own stories (no timer, nobody waits). In weekly matches the draft moves to the next round; in one-off matches it goes to "My drafts". |
| 4 | Can shared stories be read without login? | Yes: read-only page with nicknames behind an unguessable token; the starter can revoke it (API only so far). |
| 5 | Account deletion vs. "no text is lost" | Decided (D-31, ADR 0015): contributions stay as "former member", everything else is deleted. |
| 6 | Undo after sending? | Decided (D-33): no undo at all; every contribution is final once sent. |
| 7 | Language of a contribution for read-aloud | The match language. |
| 8 | License | Decided (D-32): AGPL-3.0-or-later. |
| 9 | First reveal of a weekly match very soon after creation | The first reveal is at least 24 hours away; otherwise the following week. |
| 10 | Reveal and new round at the same moment | One notification ("The stories are here"); "New round" is only sent when nothing was revealed. |

## 10. Known limitations of the pilot implementation

- Social login is implemented but untested against the real providers (needs credentials). Microsoft multi-tenant ("common") is not supported; use `consumers` or a tenant id.
- Single server instance: the sweeper and the event bus run in-process (see ADR 0004 and 0006 for the path to several instances).
- No reporting or moderation yet (planned after the pilot, D-09).
- Backups: nightly database dumps on the server plus an encrypted off-site copy (README, "Backups").
- A brand-new sending domain may land in spam at first despite SPF, DKIM and DMARC.
