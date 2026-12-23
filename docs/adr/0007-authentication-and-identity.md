# 0007 Own session auth, email link, OAuth/OIDC via openid-client

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Players log in with accounts they already have (Google, Apple, Microsoft, Facebook) or with a passwordless email link. Later, Matrix users log in through the widget (Matrix OpenID token), and Telegram/Discord users through their bots. A person has one nickname per group. The app must also run locally without any provider credentials.

## Decision

- **Users and identities are separate:** `users` (locale, display name) and `identities` (provider, subject, email). One user can link several identities; new channels add identity providers without changing the game.
- **Sessions:** random 256-bit token in an `HttpOnly`, `Secure`, `SameSite=Lax` cookie; only its SHA-256 hash is stored. Bearer tokens with the same session table are possible for the Matrix widget (third-party cookies are blocked in iframes).
- **Email link:** single-use token (hashed, valid for 12 hours; 15 minutes until 2026-12-19) sent by email. Without SMTP configured (development), the link is printed to the server log and shown on screen.
- **Social login:** OAuth 2 / OIDC with **openid-client** (certified OIDC relying party library, authorization code flow with PKCE and state) for Google, Microsoft Entra ID and Apple; Facebook through the same library with manually configured OAuth 2 endpoints. A provider button appears only when its client id and secret are configured.
- **Development login:** with `DEV_LOGIN=true` (default in development), a list of demo users allows switching identities to play several roles in one browser. Never enabled in production.
- **Nickname per membership**, defaulting to the provider's first name.

## Alternatives considered

- **better-auth / Auth.js:** feature-rich, but their own schema and plugin system add weight; the needed flows are small.
- **Arctic:** was the first choice, but the package is marked as no longer supported (December 2026).
- **Keycloak, Zitadel:** strong identity servers, but another service to run for a game among friends.

## Consequences

- We own a small amount of security-sensitive code; it is kept minimal and tested (token hashing, expiry, single use; state, nonce and PKCE checks via openid-client).
- App Store rules ("Sign in with Apple" when other social logins exist) are already covered.
