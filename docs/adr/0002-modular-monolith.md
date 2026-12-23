# 0002 Modular monolith with a pure domain core and channel adapters

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Traffic in the pilot is tiny (a handful of groups). The complexity lies in the rules: reservations, timers, the reveal, hidden texts. The roadmap adds channels (Matrix widget and bot, Telegram, Discord, native apps) that reuse the same game but differ in login, notifications and UI.

## Decision

- **One deployable server process** that contains the API, live updates, the scheduler and the notification adapters.
- **Pure domain package** (`packages/domain`): sentence fold, suggestion ranking, round schedule, reservation state transitions, validation constants. No I/O, fully unit-tested, also used by the web app.
- **Server modules** by feature (auth, matches, stories, reservations, drafts, social, notifications) that call the domain and persist through Drizzle.
- **Ports and adapters at the edges:** a `Notifier` with channel adapters (web push, email, later Matrix bot), identity providers as login adapters, an event bus for live updates. New channels add adapters; the game core stays the same.

## Alternatives considered

- **Microservices / serverless functions:** operational overhead without benefit at this size; timers and transactions across services are harder.
- **Backend as a service (Supabase, Firebase, Appwrite):** fast start, but the visibility rules ("only the last sentence") and server-side timers would end up in database policies and cloud functions, and self-hosting the open-source project would depend on that platform.

## Consequences

- Simple to run, debug and self-host.
- Horizontal scaling needs care later (single scheduler leader, cross-instance event fan-out). See ADR 0006 and 0004.
