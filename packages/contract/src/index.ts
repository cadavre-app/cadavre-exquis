/**
 * API contract shared by the server and the web app.
 * Requests are zod schemas (validated on the server); responses are types.
 * All timestamps are ISO 8601 strings in UTC.
 */
import type { CreatureKind } from '@cadavre/domain';
import { z } from 'zod';

export type { CreatureKind };

const MAX_BODY = 1000;
const MAX_COMMENT = 500;

export const localeSchema = z.enum(['de', 'en', 'fr']);
export type Locale = z.infer<typeof localeSchema>;
/** Maps any stored or requested language to a supported locale (German by default). */
export function toLocale(value: string | null | undefined): Locale {
  return value === 'en' || value === 'fr' ? value : 'de';
}

export const notifyPrefsSchema = z.object({
  newRound: z.boolean(),
  storiesWaiting: z.boolean(),
  reveal: z.boolean(),
});
export type NotifyPrefs = z.infer<typeof notifyPrefsSchema>;
export const DEFAULT_NOTIFY_PREFS: NotifyPrefs = {
  newRound: true,
  storiesWaiting: true,
  reveal: true,
};

export const nicknameSchema = z.string().trim().min(1).max(40);

// ---------------------------------------------------------------- auth

export const emailLoginRequest = z.object({
  email: z.string().trim().email().max(200),
  redirect: z.string().max(300).optional(),
  locale: localeSchema.optional(),
});
export const verifyEmailRequest = z.object({ token: z.string().min(10).max(200) });
export const devLoginRequest = z.object({ userId: z.string().uuid() });
export const updateMeRequest = z.object({
  locale: localeSchema.optional(),
  displayName: z.string().trim().min(1).max(60).optional(),
  emailNotifications: z.boolean().optional(),
});

/** Deleting the account must be confirmed explicitly. */
export const deleteAccountRequest = z.object({ confirm: z.literal(true) });

export interface Me {
  id: string;
  displayName: string;
  email: string | null;
  locale: Locale;
  providers: string[];
  /** Email notifications (new round, reveal) for all groups. */
  emailNotifications: boolean;
  /** May open admin tools (ADMIN_EMAILS, or a development server). */
  isAdmin: boolean;
}

/** What an unsubscribe link in a notification email would switch off. */
export interface UnsubscribeInfo {
  /** all: every email notification; pref: one kind of notification in one group. */
  scope: 'all' | 'pref';
  pref: keyof NotifyPrefs | null;
  groupName: string | null;
  matchId: string | null;
  /** For a "pref" link: a link token that switches off all email notifications instead. */
  allToken: string | null;
}

export interface AuthProviders {
  oauth: { id: string; name: string }[];
  email: boolean;
  devLogin: boolean;
  /** Link to the source code of the running version (AGPL-3.0), if configured. */
  sourceUrl: string | null;
  /** Operator of this instance, shown in the privacy policy (OPERATOR_* env vars). */
  operator: { name: string; address: string; email: string } | null;
}

export interface EmailLoginResponse {
  ok: true;
  /** Only when no SMTP server is configured (development). */
  devLink?: string;
}

export interface DevUser {
  id: string;
  displayName: string;
  isDemo: boolean;
  memberships: string[];
}

// ---------------------------------------------------------------- matches

/** How rounds repeat: every week, every day (D-36) or once with an end date. */
export type Rhythm = 'weekly' | 'daily' | 'once';

export const createMatchRequest = z
  .object({
    name: z.string().trim().min(1).max(80),
    nickname: nicknameSchema,
    language: localeSchema,
    rhythm: z.enum(['weekly', 'daily', 'once']),
    weekday: z.number().int().min(1).max(7).optional(),
    time: z.string().regex(/^\d{1,2}:\d{2}$/),
    endDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .optional(),
    timeZone: z.string().min(1).max(64),
    themePack: z.string().max(40).nullable(),
    inspirationMode: z.enum(['random', 'predefined']),
    inspirations: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
    notifyPrefs: notifyPrefsSchema.optional(),
  })
  .refine((v) => (v.rhythm === 'weekly' ? v.weekday !== undefined : v.rhythm === 'once' ? v.endDate !== undefined : true), {
    message: 'weekday or endDate missing',
  })
  .refine((v) => v.inspirationMode === 'random' || (v.inspirations?.length ?? 0) > 0, {
    message: 'inspirations missing',
  });
export type CreateMatchRequest = z.infer<typeof createMatchRequest>;

export const schedulePreviewRequest = z.object({
  rhythm: z.enum(['weekly', 'daily', 'once']),
  weekday: z.coerce.number().int().min(1).max(7).optional(),
  time: z.string().regex(/^\d{1,2}:\d{2}$/),
  endDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  timeZone: z.string().min(1).max(64),
});

export interface MatchSummary {
  id: string;
  name: string;
  groupId: string;
  inviteCode: string;
  role: 'game_master' | 'player';
  rhythm: Rhythm;
  status: 'active' | 'finished';
  currentRound: { id: string; number: number; status: RoundStatus; revealAt: string } | null;
  lastRevealedRoundId: string | null;
}

export type RoundStatus = 'open' | 'grace' | 'revealed';

export interface MatchSettings {
  rhythm: Rhythm;
  weekday: number | null;
  time: string;
  endDate: string | null;
  timeZone: string;
  language: Locale;
  themePack: string | null;
  inspirationMode: 'random' | 'predefined';
}

export type StoryStatus = 'free' | 'writing' | 'paused' | 'sending' | 'not_started';

export interface OverviewStory {
  id: string | null;
  /** Companion creature (D-44); null while my own story is not started. */
  creature: CreatureKind | null;
  starterNickname: string;
  isMine: boolean;
  contributionCount: number;
  status: StoryStatus;
  holderNickname: string | null;
  holderIsMe: boolean;
}

export interface ActivityItem {
  id: string;
  type:
    | 'round_started'
    | 'member_joined'
    | 'story_started'
    | 'contribution_added'
    | 'story_paused'
    | 'round_revealed'
    | 'stories_carried_over';
  actorNickname: string | null;
  actorIsMe: boolean;
  storyStarterNickname: string | null;
  roundNumber: number | null;
  count: number | null;
  at: string;
}

export interface MyReservationSummary {
  id: string;
  storyId: string;
  creature: CreatureKind | null;
  starterNickname: string;
  state: ReservationState;
  expiresAt: string | null;
}

export interface Overview {
  serverNow: string;
  match: {
    id: string;
    name: string;
    groupId: string;
    inviteCode: string;
    inviteUrl: string;
    status: 'active' | 'finished';
    /** The game master has ended the match early; the current round is the last (D-38). */
    endRequested: boolean;
    settings: MatchSettings;
  };
  me: {
    membershipId: string;
    nickname: string;
    role: 'game_master' | 'player';
    notifyPrefs: NotifyPrefs;
  };
  round: {
    id: string;
    number: number;
    status: RoundStatus;
    revealAt: string;
    graceUntil: string | null;
  } | null;
  /** My own story in the current round. */
  ownStory: {
    started: boolean;
    pending: boolean;
    hasDraft: boolean;
    inspirationLabel: string | null;
  };
  activeReservation: MyReservationSummary | null;
  stories: OverviewStory[];
  activity: ActivityItem[];
  savedDraftCount: number;
  members: { nickname: string; role: 'game_master' | 'player'; isMe: boolean }[];
  revealedRounds: { id: string; number: number; revealedAt: string; storyCount: number }[];
}

// ---------------------------------------------------------------- invites

export interface InviteInfo {
  code: string;
  groupName: string;
  matchId: string | null;
  matchName: string | null;
  inviterNickname: string | null;
  memberNicknames: string[];
  settings: MatchSettings | null;
  nextRevealAt: string | null;
  alreadyMember: boolean;
}

export const joinRequest = z.object({
  nickname: nicknameSchema,
  notifyPrefs: notifyPrefsSchema.optional(),
});

export const updateMembershipRequest = z.object({
  nickname: nicknameSchema.optional(),
  notifyPrefs: notifyPrefsSchema.optional(),
});

// ---------------------------------------------------------------- own story

export interface OwnStoryEditor {
  serverNow: string;
  matchId: string;
  roundId: string;
  inspiration: { id: string | null; text: string; source: 'theme' | 'base' | 'predefined'; packName: string | null };
  draft: { body: string; revision: number; updatedAt: string } | null;
  alreadyStarted: boolean;
  roundStatus: RoundStatus;
}

export const saveDraftRequest = z.object({
  body: z.string().max(MAX_BODY * 2),
  revision: z.number().int().min(0),
  pushCapable: z.boolean().optional(),
});
export type SaveDraftRequest = z.infer<typeof saveDraftRequest>;

export interface SaveDraftResponse {
  revision: number;
  updatedAt: string;
  serverNow: string;
  /** For reservations: the new timer state. */
  state?: ReservationState;
  expiresAt?: string | null;
}

export const submitRequest = z.object({
  body: z.string().min(1).max(MAX_BODY * 2),
  /** The fold the client showed in the preview; must match the server's. */
  fold: z.string().max(400),
});

export interface SubmitResponse {
  contributionId: string;
  /** The sentence passed on to the next writer. */
  fold: string;
  serverNow: string;
}

export interface FoldMismatch {
  error: 'fold_mismatch';
  fold: string;
}

// ---------------------------------------------------------------- suggestions & reservations

export interface Suggestion {
  storyId: string;
  creature: CreatureKind;
  starterNickname: string;
  contributionCount: number;
  neverWritten: boolean;
  othersSinceMine: number;
  total: number;
}

export interface SuggestionResponse {
  suggestion: Suggestion | null;
  reason: 'ok' | 'own_story_missing' | 'has_reservation' | 'round_closed' | 'none_available';
}

export type ReservationState = 'running' | 'paused' | 'submitted' | 'ended';
export type ReservationEndReason = 'sent' | 'returned' | 'auto_sent' | 'auto_returned' | 'released';

export interface ReservationView {
  serverNow: string;
  id: string;
  matchId: string;
  storyId: string;
  creature: CreatureKind;
  starterNickname: string;
  /** Number the new contribution will get. */
  contributionNumber: number;
  /** The last sentence of the previous contribution. */
  fold: string;
  state: ReservationState;
  expiresAt: string | null;
  pausedRemainingMs: number | null;
  endReason: ReservationEndReason | null;
  draft: { body: string; revision: number; updatedAt: string };
  roundStatus: RoundStatus;
  graceUntil: string | null;
  /**
   * After the reservation ended without sending: the text kept in "My drafts",
   * so the writer can pick it up again.
   */
  keptDraft: { id: string; body: string } | null;
  /** After the reservation ended: whether the writer could reserve the story again right now. */
  canContinue: boolean;
}

export const heartbeatRequest = z.object({
  pushCapable: z.boolean(),
  /** false when the editor is being hidden (app left, tab closed). Default true. */
  visible: z.boolean().optional(),
});

export const reserveRequest = z.object({
  /** Start the new reservation with this saved draft as text; the saved draft is removed. */
  fromDraftId: z.string().uuid().optional(),
});

// ---------------------------------------------------------------- drafts

export interface SavedDraft {
  id: string;
  creature: CreatureKind | null;
  body: string;
  updatedAt: string;
  storyStarterNickname: string | null;
}

// ---------------------------------------------------------------- reveal

export interface RevealedStorySummary {
  id: string;
  creature: CreatureKind;
  starterNickname: string;
  teaser: string;
  contributionCount: number;
  endedEarly: boolean;
}

export interface RevealedRound {
  serverNow: string;
  matchId: string;
  matchName: string;
  round: { id: string; number: number; revealedAt: string | null; status: RoundStatus };
  stories: RevealedStorySummary[];
  contributionCount: number;
  authorCount: number;
  nextRound: { id: string; number: number; revealAt: string } | null;
}

/** All rounds of a match, newest first (D-45). */
export interface RoundsOverview {
  serverNow: string;
  matchId: string;
  matchName: string;
  status: 'active' | 'finished';
  createdAt: string;
  settings: MatchSettings;
  totals: { rounds: number; stories: number; contributions: number; authors: number; members: number };
  rounds: {
    id: string;
    number: number;
    status: RoundStatus;
    startsAt: string;
    revealAt: string;
    revealedAt: string | null;
    storyCount: number;
    contributionCount: number;
    authorCount: number;
    longestStory: number;
    creatures: CreatureKind[];
  }[];
}

/** Revealed stories in my groups that one creature accompanied (gallery detail, D-44). */
export interface CreatureStories {
  kind: CreatureKind;
  stories: {
    id: string;
    matchId: string;
    matchName: string;
    roundNumber: number;
    revealedAt: string | null;
    starterNickname: string;
    teaser: string;
  }[];
}

export interface StoryContribution {
  id: string;
  seq: number;
  body: string;
  authorNickname: string;
  authorIsMe: boolean;
}

export interface StoryComment {
  id: string;
  body: string;
  authorNickname: string;
  authorIsMe: boolean;
  createdAt: string;
}

export interface StoryReaction {
  emoji: string;
  nicknames: string[];
  mine: boolean;
}

export interface FullStory {
  serverNow: string;
  id: string;
  matchId: string;
  matchName: string;
  roundId: string;
  roundNumber: number;
  language: Locale;
  creature: CreatureKind;
  starterNickname: string;
  inspirationText: string;
  endedEarly: boolean;
  contributions: StoryContribution[];
  comments: StoryComment[];
  reactions: StoryReaction[];
  shareToken: string | null;
}

export const commentRequest = z.object({ body: z.string().trim().min(1).max(MAX_COMMENT) });
export const reactionRequest = z.object({ emoji: z.string().min(1).max(16) });

export interface SharedStory {
  matchName: string;
  roundNumber: number;
  language: Locale;
  creature: CreatureKind;
  starterNickname: string;
  contributions: { seq: number; body: string; authorNickname: string }[];
}

// ---------------------------------------------------------------- push

export const pushSubscribeRequest = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({ p256dh: z.string().max(200), auth: z.string().max(100) }),
});
export const pushUnsubscribeRequest = z.object({ endpoint: z.string().url().max(1000) });

// ---------------------------------------------------------------- live events

/** Content-free change notification sent over SSE. */
export interface LiveEvent {
  type: 'overview' | 'reservation' | 'reveal' | 'story';
  matchId: string;
  roundId?: string;
  storyId?: string;
  reservationId?: string;
}

export interface ApiError {
  error: string;
  message?: string;
}
