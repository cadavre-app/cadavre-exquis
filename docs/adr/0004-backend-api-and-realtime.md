# 0004 Backend: Fastify, REST with zod, Server-Sent Events

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Clients need request/response operations (reserve, autosave, send, comment) and live updates of the overview (who is writing, paused, activity feed, round revealed). Later clients include a Matrix bot, Telegram and Discord bots and native apps.

## Decision

- **Fastify 5** on Node.js. JSON over HTTPS, resource-oriented REST under `/api`.
- **zod** schemas in `packages/contract` validate requests and type the web client. An OpenAPI document can be generated from them for other clients.
- **Server-Sent Events** (`GET /api/matches/:id/events`) push small, content-free change notifications ("story 3 is now reserved", "round revealed"). Clients react by refetching the affected queries. All writes go through REST.
- Inside one process an in-memory event bus fans out events. With several instances this becomes Postgres `LISTEN/NOTIFY`.
- The server also serves the built web app, so one origin and one port suffice.

## Alternatives considered

- **WebSockets:** bidirectional, but not needed; SSE reconnects automatically and passes proxies easily.
- **tRPC:** great typing for a TypeScript client, but bots and native clients prefer plain HTTP with OpenAPI.
- **GraphQL:** more machinery than the small API needs.

## Consequences

- Events never carry texts, so a leaked event stream reveals nothing.
- Clients must refetch after events; acceptable for small payloads.
