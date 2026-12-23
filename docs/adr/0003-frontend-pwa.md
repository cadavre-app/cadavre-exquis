# 0003 Frontend: React + Vite as an installable PWA

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

The pilot is reached by invite link on phones. It must be installable (required for web push on iOS), work with flaky connections without losing text, and later run inside Element as a Matrix widget. Native apps come later.

## Decision

- **React 19 + Vite**, single-page app, mobile-first CSS with design tokens (CSS custom properties). No component framework; the visual design is still open and the wireframes are simple.
- **React Router** for routes, **TanStack Query** for server state.
- **PWA:** web app manifest and a custom service worker (via `vite-plugin-pwa`, `injectManifest`) for the app shell cache, `push` and `notificationclick` handling.
- **Draft safety:** every keystroke updates a local copy (localStorage) immediately; the server copy is saved debounced (ADR 0009). On reconnect the newer copy wins.
- **Matrix widget later:** the same app gets a "widget mode" (ADR 0014). React matches the existing Matrix widget tooling (`@matrix-widget-toolkit/react`).
- **Native later:** wrap the PWA with Capacitor first; rewrite only if needed.

## Alternatives considered

- **Svelte/SvelteKit, Vue, Solid:** smaller bundles, but React has the Matrix widget toolkit and the largest contributor pool.
- **React Native / Expo from the start:** the pilot is web-first; web push and invite links are simpler in a PWA.

## Consequences

- iOS web push only works after "Add to Home Screen"; the onboarding (B2) explains it.
- Notification action buttons are not available everywhere (notably iOS); tapping a notification opens the editor where the same actions exist.
