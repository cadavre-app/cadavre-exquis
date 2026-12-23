# 0011 i18next; start inspirations as content packs per locale

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

German and English from day one; French added on 2026-12-19 (D-41). The UI follows the person's language; each match has a language from which start inspirations are drawn. Start inspirations are localized, not translated literally ("Hintertupfingen" becomes "Puddlecombe-on-Sea"). Push and email texts must be localized per recipient.

## Decision

- **i18next** with `react-i18next` in the web app; resources as JSON per locale. The server uses the same library for push and email texts.
- Locale detection: user setting, then browser language, then English. German texts use correct umlauts and typographic quotes.
- **Content packs** in `packages/content`: the base set and the six theme packs, each with stable ids per inspiration and one localized text per language. A test checks that every id exists in every language.
- A story stores the inspiration id and the text it was started with, so later content edits do not change past stories.

## Consequences

- Adding a language means adding UI JSON and content texts; contributors need no code changes.
