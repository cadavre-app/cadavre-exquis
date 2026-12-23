# 0009 Reservation as a server-side lease with autosave heartbeat

- **Status:** Accepted
- **Date:** 2026-12-18 (revised the same day: no automatic pause, see "Revision")

## Context

Continuing a story reserves it. A visible 15 minute timer runs while there is no input and restarts on every input. On expiry, the draft is sent, or the story is returned if the draft is empty. "Pause" stops the timer. A push comes 5 minutes before expiry. There are 30 seconds of undo after sending.

The timer exists so that nobody blocks a story by reserving it and walking away. Nothing should be published without the writer having seen the countdown or having been warned.

## Decision

- A reservation is a row with `state` (`running`, `paused`, `submitted`, `ended`), `expires_at`, `last_seen_at`, `warned_at` and `push_capable`. A partial unique index guarantees one active reservation per story; one active reservation per user and match is also enforced.
- **Autosave is the heartbeat:** each draft save (debounced about 1.5 s after typing) moves `expires_at` to now + 15 minutes. The client restarts its visible timer locally on every keystroke, so the difference is at most the debounce delay.
- **Heartbeat while visible:** the editor pings every 20 s. On `visibilitychange` to hidden it sends a `keepalive` heartbeat with `visible: false`, which marks it as unseen at once. The editor counts as visible while `last_seen_at` is at most 60 s old. The timer keeps running in every case; the heartbeat only answers "could the writer see the countdown?".
- **Warning:** five minutes before expiry the sweeper sends one push warning (if push-capable) and sets `warned_at`.
- **Expiry:** the sweeper sends the draft (as a final contribution, no undo window) only if it has text **and** the writer was warned (`warned_at` set) or the editor was visible. Otherwise it returns the story (`auto_returned`); a non-empty draft becomes a saved draft in "My drafts" that stays linked to the reservation. The ended view shows it and offers "Continue writing" (`POST /api/stories/:id/reserve` with `fromDraftId`) if the story is still free.
- **Pause** has no time limit. A paused story stays reserved until the writer resumes, returns it or the reveal releases it. The writer gets at most one reminder a day.
- **No undo (D-33, changed 2026-12-18):** a sent contribution is final at once and the reservation ends, so the story is free immediately. The former 30-second `undo_window` state only remains for rows written before the change; the sweeper finalizes them.
- **Reveal:** running reservations get 10 minutes of grace and are then handled like an expiry (sent or returned by the same rule); paused ones are released and their drafts stay in "My drafts".

## Revision (2026-12-18)

The first version paused the timer automatically when a writer without push permission left the app (`auto_paused`). That protected against sending unseen text, but let a story stay blocked until the reveal, up to a week in a weekly match, which is exactly what the timer should prevent. Now the timer always runs, and the "seen or warned" rule decides between sending and returning. Migration `0001` turns remaining `auto_paused` rows into `paused`.

Alternatives considered: limiting the manual pause (for example to 2 hours) was rejected for the pilot; pausing stays a deliberate choice of the writer and is visible to everyone in the overview.

## Consequences

- Nothing depends on the client being online for correctness; the client is only a view of the lease.
- A story can only be blocked longer than 15 minutes by a deliberate pause.
- Without push, a writer who leaves the app for longer than the remaining time loses the reservation but never the text.
- If the device is offline while typing, the server sends the last saved text on expiry; the newer local text is kept as a draft in "My drafts" when the client reconnects.
