/**
 * Database schema. See docs/architecture.md (data model) and ADR 0005.
 * Generate a migration after changes with `npm run db:generate`.
 */
import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import type { NotifyPrefs } from '@cadavre/contract';

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: 'date' });
const createdAt = () => ts('created_at').notNull().defaultNow();

// ---------------------------------------------------------------- identity

export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  displayName: text('display_name').notNull(),
  email: text('email'),
  locale: text('locale').notNull().default('de'),
  isDemo: boolean('is_demo').notNull().default(false),
  /** Email notifications (new round, reveal) for all groups; push is controlled by the browser. */
  emailNotifications: boolean('email_notifications').notNull().default(true),
  /**
   * Set when the account was deleted (ADR 0015). The row stays as an anonymous
   * placeholder so contributions in other people's stories keep their author.
   */
  deletedAt: ts('deleted_at'),
  createdAt: createdAt(),
});

export const identities = pgTable(
  'identities',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    provider: text('provider').notNull(),
    subject: text('subject').notNull(),
    email: text('email'),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('identities_provider_subject').on(t.provider, t.subject), index('identities_user').on(t.userId)],
);

export const sessions = pgTable(
  'sessions',
  {
    /** SHA-256 hash of the session token; the token itself is never stored. */
    id: text('id').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: ts('expires_at').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('sessions_user').on(t.userId)],
);

export const loginTokens = pgTable('login_tokens', {
  tokenHash: text('token_hash').primaryKey(),
  email: text('email').notNull(),
  locale: text('locale').notNull().default('de'),
  expiresAt: ts('expires_at').notNull(),
  usedAt: ts('used_at'),
  createdAt: createdAt(),
});

// ---------------------------------------------------------------- groups and matches

export const groups = pgTable('groups', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  inviteCode: text('invite_code').notNull().unique(),
  /** Messenger room or chat id once groups come from a messenger (Matrix, ...). */
  externalRef: text('external_ref'),
  createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
  createdAt: createdAt(),
});

export const memberships = pgTable(
  'memberships',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    nickname: text('nickname').notNull(),
    role: text('role', { enum: ['game_master', 'player'] }).notNull(),
    notifyPrefs: jsonb('notify_prefs').$type<NotifyPrefs>().notNull(),
    joinedAt: ts('joined_at').notNull().defaultNow(),
  },
  (t) => [uniqueIndex('memberships_group_user').on(t.groupId, t.userId), index('memberships_user').on(t.userId)],
);

export const matches = pgTable(
  'matches',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    groupId: uuid('group_id')
      .notNull()
      .references(() => groups.id, { onDelete: 'cascade' }),
    name: text('name').notNull(),
    language: text('language', { enum: ['de', 'en', 'fr'] }).notNull(),
    rhythm: text('rhythm', { enum: ['weekly', 'daily', 'once'] }).notNull(),
    weekday: integer('weekday'),
    time: text('time').notNull(),
    endDate: text('end_date'),
    timeZone: text('time_zone').notNull(),
    themePack: text('theme_pack'),
    inspirationMode: text('inspiration_mode', { enum: ['random', 'predefined'] }).notNull(),
    status: text('status', { enum: ['active', 'finished'] })
      .notNull()
      .default('active'),
    /** Set when the game master ends the match early: the current round is the last (D-38). */
    endRequestedAt: ts('end_requested_at'),
    createdBy: uuid('created_by').references(() => users.id, { onDelete: 'set null' }),
    createdAt: createdAt(),
  },
  (t) => [index('matches_group').on(t.groupId)],
);

export const predefinedInspirations = pgTable(
  'predefined_inspirations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    text: text('text').notNull(),
  },
  (t) => [index('predefined_inspirations_match').on(t.matchId)],
);

export const rounds = pgTable(
  'rounds',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    number: integer('number').notNull(),
    startsAt: ts('starts_at').notNull(),
    revealAt: ts('reveal_at').notNull(),
    graceUntil: ts('grace_until'),
    status: text('status', { enum: ['open', 'grace', 'revealed'] })
      .notNull()
      .default('open'),
    revealedAt: ts('revealed_at'),
    /** Unused since D-40 (the 24-hour reminder was removed); kept to avoid a migration. */
    revealSoonSentAt: ts('reveal_soon_sent_at'),
  },
  (t) => [uniqueIndex('rounds_match_number').on(t.matchId, t.number), index('rounds_status_reveal').on(t.status, t.revealAt)],
);

// ---------------------------------------------------------------- stories

export const stories = pgTable(
  'stories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    /** The round in which the story is revealed. Carried-over stories move to the next round. */
    roundId: uuid('round_id')
      .notNull()
      .references(() => rounds.id, { onDelete: 'cascade' }),
    starterId: uuid('starter_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    inspirationId: text('inspiration_id'),
    inspirationText: text('inspiration_text').notNull(),
    /** Companion creature (D-44), picked at the start; null for older stories (derived from the id). */
    creature: text('creature'),
    /** True when the story ended because a paused reservation was released at the reveal. */
    endedEarly: boolean('ended_early').notNull().default(false),
    carriedOver: boolean('carried_over').notNull().default(false),
    shareToken: text('share_token').unique(),
    createdAt: createdAt(),
  },
  (t) => [index('stories_round').on(t.roundId), index('stories_starter').on(t.starterId)],
);

export const contributions = pgTable(
  'contributions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storyId: uuid('story_id')
      .notNull()
      .references(() => stories.id, { onDelete: 'cascade' }),
    seq: integer('seq').notNull(),
    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    /** The sentence passed on to the next writer, frozen when sending. */
    fold: text('fold').notNull(),
    status: text('status', { enum: ['undo_window', 'final'] }).notNull(),
    automatic: boolean('automatic').notNull().default(false),
    createdAt: createdAt(),
    finalAt: ts('final_at').notNull(),
  },
  (t) => [
    uniqueIndex('contributions_story_seq').on(t.storyId, t.seq),
    index('contributions_status_final').on(t.status, t.finalAt),
    index('contributions_author').on(t.authorId),
  ],
);

export const reservations = pgTable(
  'reservations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storyId: uuid('story_id')
      .notNull()
      .references(() => stories.id, { onDelete: 'cascade' }),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    state: text('state', { enum: ['running', 'paused', 'submitted', 'ended'] }).notNull(),
    expiresAt: ts('expires_at'),
    pausedRemainingMs: integer('paused_remaining_ms'),
    lastSeenAt: ts('last_seen_at').notNull().defaultNow(),
    warnedAt: ts('warned_at'),
    pausedReminderOn: text('paused_reminder_on'),
    pushCapable: boolean('push_capable').notNull().default(false),
    pendingContributionId: uuid('pending_contribution_id'),
    endReason: text('end_reason', { enum: ['sent', 'returned', 'auto_sent', 'auto_returned', 'released'] }),
    endedAt: ts('ended_at'),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex('reservations_one_active_per_story').on(t.storyId).where(sql`ended_at is null`),
    uniqueIndex('reservations_one_active_per_user_match').on(t.userId, t.matchId).where(sql`ended_at is null`),
    index('reservations_state_expires').on(t.state, t.expiresAt),
  ],
);

export const drafts = pgTable(
  'drafts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    /**
     * own_story: the first contribution of my story in a round (one per round).
     * continuation: bound to a reservation.
     * saved: kept in "My drafts" after returning or releasing a story.
     */
    kind: text('kind', { enum: ['own_story', 'continuation', 'saved'] }).notNull(),
    roundId: uuid('round_id').references(() => rounds.id, { onDelete: 'set null' }),
    reservationId: uuid('reservation_id').references(() => reservations.id, { onDelete: 'set null' }),
    storyId: uuid('story_id').references(() => stories.id, { onDelete: 'set null' }),
    inspirationId: text('inspiration_id'),
    inspirationText: text('inspiration_text'),
    body: text('body').notNull().default(''),
    revision: integer('revision').notNull().default(0),
    updatedAt: ts('updated_at').notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    index('drafts_user_match').on(t.userId, t.matchId),
    uniqueIndex('drafts_one_own_story_per_round')
      .on(t.userId, t.roundId)
      .where(sql`kind = 'own_story'`),
    uniqueIndex('drafts_one_per_reservation').on(t.reservationId).where(sql`kind = 'continuation'`),
  ],
);

// ---------------------------------------------------------------- feed and reactions

export const activity = pgTable(
  'activity',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    matchId: uuid('match_id')
      .notNull()
      .references(() => matches.id, { onDelete: 'cascade' }),
    roundId: uuid('round_id'),
    type: text('type').notNull(),
    actorId: uuid('actor_id'),
    storyId: uuid('story_id'),
    data: jsonb('data').$type<Record<string, unknown>>(),
    createdAt: createdAt(),
  },
  (t) => [index('activity_match_created').on(t.matchId, t.createdAt)],
);

export const comments = pgTable(
  'comments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storyId: uuid('story_id')
      .notNull()
      .references(() => stories.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    body: text('body').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('comments_story').on(t.storyId)],
);

export const reactions = pgTable(
  'reactions',
  {
    storyId: uuid('story_id')
      .notNull()
      .references(() => stories.id, { onDelete: 'cascade' }),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    emoji: text('emoji').notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.storyId, t.userId, t.emoji] })],
);

// ---------------------------------------------------------------- notifications

export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull().unique(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: createdAt(),
  },
  (t) => [index('push_subscriptions_user').on(t.userId)],
);

export const notificationLog = pgTable(
  'notification_log',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    ref: text('ref').notNull(),
    createdAt: createdAt(),
  },
  (t) => [uniqueIndex('notification_log_dedupe').on(t.userId, t.type, t.ref)],
);

/** Emails written while no SMTP server is configured (development). */
export const devOutbox = pgTable('dev_outbox', {
  id: uuid('id').primaryKey().defaultRandom(),
  to: text('to').notNull(),
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  createdAt: createdAt(),
});

/** Small key/value store, e.g. for generated VAPID keys. */
export const appKv = pgTable('app_kv', {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
