/**
 * Game timing and limits. Values for the pilot come from the game design
 * document (decision D-25) and are meant to be tuned after the pilot.
 */
export const MINUTE = 60_000;

/** Idle time before a running reservation expires. Every input restarts it. */
export const RESERVATION_IDLE_MS = 15 * MINUTE;

/** A push warning is sent this long before a reservation expires. */
export const RESERVATION_WARNING_MS = 5 * MINUTE;

/** Undo window after sending a contribution. */
export const UNDO_WINDOW_MS = 30_000;

/** Grace period at the reveal for people who are actively writing. */
export const REVEAL_GRACE_MS = 10 * MINUTE;

/**
 * The editor counts as visible while its last heartbeat is at most this old.
 * An expired timer only sends the draft if the writer was warned by push or the
 * editor was visible; otherwise the story is returned and the text kept (ADR 0009).
 */
export const HEARTBEAT_TIMEOUT_MS = 60_000;

/** How often the editor sends a heartbeat while it is visible. */
export const HEARTBEAT_INTERVAL_MS = 20_000;

/** Technical cap per contribution, only as protection against abuse. */
export const MAX_CONTRIBUTION_CHARS = 1000;

/** A fold longer than this is shortened to its end. */
export const MAX_FOLD_CHARS = 280;

/** Max length of comments after the reveal. */
export const MAX_COMMENT_CHARS = 500;

/** Minimum lead time between creating a weekly match and its first reveal. */
export const MIN_FIRST_ROUND_LEAD_MS = 24 * 60 * MINUTE;
/** Minimum lead time between creating a daily match and its first reveal (D-36). */
export const MIN_FIRST_DAILY_LEAD_MS = 6 * 60 * MINUTE;

/** Fixed reaction set after the reveal. No counters are shown, only names. */
export const REACTIONS = ['😄', '😂', '❤️', '😮', '🤯', '👏'] as const;
export type Reaction = (typeof REACTIONS)[number];

export const LOCALES = ['de', 'en', 'fr'] as const;
export type Locale = (typeof LOCALES)[number];

export function isLocale(value: unknown): value is Locale {
  return value === 'de' || value === 'en';
}
