# 0006 Scheduling by database sweeper; time zones with Temporal

- **Status:** Accepted
- **Date:** 2026-12-18

## Context

Time drives the game: reservation timers that restart on every input, a push warning 5 minutes before expiry, the reveal at a fixed local time with 10 minutes of grace, daily reminders, 24-hour reminders and round rollover (weekly or daily, D-36). Timers that restart on each keystroke would mean rescheduling a job many times per minute.

## Decision

- **All deadlines are columns in the database** (`reservations.expires_at`, `contributions.final_at`, `rounds.reveal_at`, ...). The database is the single source of truth for time-based state.
- **A sweeper** runs every few seconds inside the server and processes everything that is due, each step in its own transaction and idempotent: finalize contributions left in the former undo window (D-33), send expiry warnings, auto-send or return expired reservations, auto-pause reservations without heartbeat (ADR 0009), start the grace period, reveal rounds, open the next round, send reminders.
- With several instances, the sweeper runs under a Postgres advisory lock so only one instance processes a tick.
- **Time zones:** a match stores an IANA time zone (taken from the game master's browser). Reveal instants are computed with the **Temporal** API (`@js-temporal/polyfill`) in that zone and stored as UTC, so "Sunday 19:00" stays 19:00 across daylight saving changes.
- Clients show countdowns from server timestamps, corrected by the server time offset sent with each response.

## Alternatives considered

- **Job queue (pg-boss, BullMQ):** one job per deadline, but resettable timers mean constant cancel and reschedule; BullMQ also needs Redis.
- **In-memory timers (`setTimeout`):** lost on restart.

## Consequences

- Deadlines are processed with a delay of at most one sweep interval (default 5 s), which is invisible for minute-scale timers.
- Restarts lose nothing; overdue work is processed on the next tick.
