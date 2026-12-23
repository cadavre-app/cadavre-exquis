# 0014 Matrix: same web app in widget mode, plus a bot

- **Status:** Proposed
- **Date:** 2026-12-18

## Context

The first messenger integration is a Matrix widget for Element. In messenger versions, a group is an existing room, reactions happen in the group chat, and a bot can run the "1:1 dialog" flow (GDD flow E).

## Decision

- **Widget mode** of the existing web app, bootstrapped with `@matrix-widget-toolkit/api` and `/react`. The room becomes the group (`groups.external_ref`), room members become members.
- **Login in the widget:** the widget requests a Matrix OpenID token; the server verifies it against the homeserver (`/_matrix/federation/v1/openid/userinfo`) and issues a bearer session. Identity provider `matrix`.
- **Bot** (separate process using the same domain package and database, `matrix-bot-sdk`) posts round start and reveal to the room and can later run the 1:1 writing dialog.
- Comments and reactions after the reveal stay in the room instead of the in-app thread.

## Consequences

- The game core and the API stay unchanged; Matrix adds an identity adapter, a notifier adapter and a UI mode.
