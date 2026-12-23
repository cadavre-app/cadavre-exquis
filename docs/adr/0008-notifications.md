# 0008 Web Push (VAPID) and email behind a notification hub

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Notifications from the game design document: new round, stories waiting (at most daily), the reveal itself (the 24-hour reminder was dropped in D-40), and "5 minutes left" for a running reservation with "Send" and "Pause". Each type can be switched off. Without push permission, "new round" and "reveal" go by email. Later channels (Matrix bot) post to group chats.

## Decision

- **Notification hub** in the server: the game core emits a notification intent (type, recipients, parameters); the hub checks preferences and deduplication (`notification_log`) and hands it to channel adapters.
- **Web Push** with VAPID via the `web-push` library. Keys come from the environment; in development they are generated once and stored in `./data`.
- **Email** via SMTP (`nodemailer`), provider-agnostic. Without SMTP, emails are written to the log and kept in a development outbox visible at `/dev/outbox`.
- Texts are localized per recipient (ADR 0011).
- Push payloads contain no story text, only titles like "Noch 5 Minuten" and a URL.
- **Unsubscribing (2026-12-19, D-39):** every notification email carries three links: unsubscribe from all notifications (the account-wide `users.email_notifications` switch plus every kind in every group, push included, so the settings show everything off), unsubscribe from this kind in this group (the membership's `notify_prefs`), and the match settings. The HTML version shows them as short words; the plain-text version has a single link to the confirmation page, which offers all options. The links carry an HMAC-signed token (server secret), so they work without a session. Opening a link only shows a confirmation page (`/unsubscribe`); the change happens on `POST /api/unsubscribe`, so mail link scanners cannot unsubscribe anyone. Emails also carry `List-Unsubscribe` and `List-Unsubscribe-Post` (RFC 8058); the one-click POST switches off all notifications and is exempt from the CSRF header check. Notifications are service messages for a game the person joined, not advertising, so they stay on by default.

## Consequences

- Expired push subscriptions (HTTP 404/410) are deleted automatically.
- Matrix, Telegram and Discord become additional adapters of the same hub.
