# 0015 Account deletion anonymizes contributions

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

The GDPR gives people the right to have their data erased and to get a copy of it. The game, on the other hand, promises that no text is ever lost, and a story is a chain: every contribution was written on top of the previous one. Removing someone's contributions would tear holes into stories that other people wrote and care about.

## Decision

Deleting an account **anonymizes** it (`POST /api/me/delete` with `{ "confirm": true }`):

- **Kept:** stories and contributions. The `users` row stays as a placeholder (`display_name` empty, `email` null, `deleted_at` set), so foreign keys keep working. The author is shown as "former member" ("ehemaliges Mitglied") in the language of the viewer, because the nickname lived only in the membership.
- **Removed:** identities (logins), sessions, login tokens, memberships (nicknames, notification settings), drafts, comments, reactions, push subscriptions and the notification log.
- **Open reservations** are returned (the story is free again); a contribution in its undo window counts as sent and becomes final. The person's own story beginning in its undo window becomes final as well.
- **Groups:** if the person was the only game master, the longest-standing remaining member becomes game master. A group without other members is deleted completely, with its matches and stories.
- A session of a deleted account is no longer accepted. Logging in again with the same address creates a new, empty account; there is no link to the old one.

**Export** (`GET /api/me/export`) returns JSON with the account, logins, group memberships, the person's own contributions (with match name and story id), comments, reactions, drafts and the number of push devices. It never contains other people's texts.

## Alternatives

- **Delete contributions:** true erasure, but breaks stories for everyone else and contradicts "no text is ever lost".
- **Replace contributions with a placeholder text:** keeps the chain technically intact but still destroys the story for readers.
- **Keep everything with the name:** not compatible with the GDPR.

## Consequences

- Contributions are personal data only through their author link; after anonymization the text itself may still reveal who wrote it. The deletion dialog says that contributions stay.
- Activity entries keep the anonymous user id and show "former member".
- Moderation (deleting single contributions) is a separate topic and comes after the pilot (D-09).
