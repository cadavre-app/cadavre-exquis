# 0001 Tech stack: TypeScript end to end, npm workspaces monorepo

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

The pilot is a mobile web app for groups of friends. It will later be embedded as a Matrix widget and reach Telegram, Discord and native apps. The team is small and the project is open source, so contributors should find one language, one toolchain and a setup that runs with a single command.

Several rules must run identically on client and server: the "fold" (which sentence the next person sees), the suggestion order and the countdown logic.

## Decision

- **TypeScript** (strict) for client, server and shared packages. **Node.js 24 LTS** as runtime.
- **npm workspaces** monorepo: `apps/web`, `apps/server`, `packages/domain`, `packages/contract`, `packages/content`. npm ships with Node, so no extra package manager is needed.
- Shared packages are consumed as TypeScript source (no build step between packages). The server runs with `tsx`; the web app is bundled by Vite.
- **Vitest** for unit and integration tests, **ESLint** and **Prettier** for style.
- Details per area: see ADRs 0002 to 0014.

## Alternatives considered

- **pnpm + Turborepo:** faster and stricter, but one more tool to install. Can be adopted later without code changes.
- **Kotlin/Go/Elixir backend:** good fits for timers and realtime, but the shared fold and suggestion logic would have to be written twice.
- **Full-stack framework (Next.js, Remix, SvelteKit):** server rendering brings little for an app behind a login, and a Matrix widget and native shells need a plain SPA plus API anyway.

## Consequences

- One `npm install` and `npm run dev` start everything.
- The domain logic is written once and imported by both sides.
- The ecosystem has mature libraries for Web Push, OAuth, i18n and the Matrix widget API.
