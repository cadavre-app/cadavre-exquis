/**
 * Matches, invites and the overview (screens A3–A5, B1–B2, C1/C3).
 */
import { and, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import {
  type ActivityItem,
  type CreateMatchRequest,
  DEFAULT_NOTIFY_PREFS,
  type InviteInfo,
  type MatchSettings,
  type MatchSummary,
  type NotifyPrefs,
  type Overview,
  type OverviewStory,
  type Rhythm,
  type StoryStatus,
} from '@cadavre/contract';
import { findThemePack } from '@cadavre/content';
import { MIN_FIRST_DAILY_LEAD_MS, MIN_FIRST_ROUND_LEAD_MS, creatureOf } from '@cadavre/domain';
import { type IsoWeekday, isValidTimeZone, nextDailyReveal, nextWeeklyReveal, oneOffReveal } from '@cadavre/domain/schedule';
import { inviteCode } from '../auth/tokens.js';
import type { User } from '../auth/sessions.js';
import type { AppContext } from '../context.js';
import type { DbOrTx } from '../db/client.js';
import {
  activity,
  contributions,
  drafts,
  groups,
  matches,
  memberships,
  predefinedInspirations,
  reservations,
  rounds,
  stories,
} from '../db/schema.js';
import { badRequest, conflict, forbidden, isUniqueViolation, notFound } from '../http/errors.js';
import {
  type Match,
  activeReservationsOf,
  addActivity,
  contributionsOf,
  currentRound,
  iso,
  matchForMember,
  nicknames,
  publishOverview,
} from './common.js';

export function settingsOf(match: Match): MatchSettings {
  return {
    rhythm: match.rhythm,
    weekday: match.weekday,
    time: match.time,
    endDate: match.endDate,
    timeZone: match.timeZone,
    language: match.language,
    themePack: match.themePack,
    inspirationMode: match.inspirationMode,
  };
}

/** Reveal instant of the first round for the given settings. */
export function firstRevealAt(
  input: { rhythm: Rhythm; weekday?: number; time: string; endDate?: string; timeZone: string },
  now: Date,
): Date {
  if (!isValidTimeZone(input.timeZone)) throw badRequest('invalid_time_zone');
  if (input.rhythm === 'weekly') {
    return nextWeeklyReveal(input.weekday as IsoWeekday, input.time, input.timeZone, now, MIN_FIRST_ROUND_LEAD_MS);
  }
  if (input.rhythm === 'daily') {
    return nextDailyReveal(input.time, input.timeZone, now, MIN_FIRST_DAILY_LEAD_MS);
  }
  const at = oneOffReveal(input.endDate!, input.time, input.timeZone);
  if (at.getTime() <= now.getTime() + 60 * 60_000) throw badRequest('end_too_soon');
  return at;
}

export async function createMatch(ctx: AppContext, user: User, input: CreateMatchRequest) {
  const now = ctx.clock.now();
  if (input.themePack && !findThemePack(input.themePack)) throw badRequest('unknown_theme_pack');
  const revealAt = firstRevealAt(input, now);

  const result = await ctx.db.transaction(async (tx) => {
    let group: typeof groups.$inferSelect | undefined;
    for (let attempt = 0; attempt < 5 && !group; attempt++) {
      const code = inviteCode();
      const existing = await tx.select({ id: groups.id }).from(groups).where(eq(groups.inviteCode, code));
      if (existing.length) continue;
      group = (await tx.insert(groups).values({ name: input.name, inviteCode: code, createdBy: user.id }).returning())[0];
    }
    if (!group) throw new Error('Could not allocate invite code');
    await tx.insert(memberships).values({
      groupId: group.id,
      userId: user.id,
      nickname: input.nickname,
      role: 'game_master',
      notifyPrefs: input.notifyPrefs ?? DEFAULT_NOTIFY_PREFS,
    });
    const match = (
      await tx
        .insert(matches)
        .values({
          groupId: group.id,
          name: input.name,
          language: input.language,
          rhythm: input.rhythm,
          weekday: input.rhythm === 'weekly' ? input.weekday! : null,
          time: input.time,
          endDate: input.rhythm === 'once' ? input.endDate! : null,
          timeZone: input.timeZone,
          themePack: input.themePack,
          inspirationMode: input.inspirationMode,
          createdBy: user.id,
        })
        .returning()
    )[0]!;
    if (input.inspirationMode === 'predefined' && input.inspirations?.length) {
      await tx
        .insert(predefinedInspirations)
        .values(input.inspirations.map((text, position) => ({ matchId: match.id, position, text })));
    }
    const round = (
      await tx.insert(rounds).values({ matchId: match.id, number: 1, startsAt: now, revealAt }).returning()
    )[0]!;
    await addActivity(tx, { matchId: match.id, roundId: round.id, type: 'round_started', data: { number: 1 }, at: now });
    return { match, group, round };
  });
  return {
    matchId: result.match.id,
    groupId: result.group.id,
    inviteCode: result.group.inviteCode,
    inviteUrl: `${ctx.config.inviteBaseUrl}/i/${result.group.inviteCode}`,
    firstRevealAt: result.round.revealAt.toISOString(),
  };
}

export async function myMatches(ctx: AppContext, user: User): Promise<MatchSummary[]> {
  const rows = await ctx.db
    .select({ match: matches, group: groups, membership: memberships })
    .from(memberships)
    .innerJoin(groups, eq(groups.id, memberships.groupId))
    .innerJoin(matches, eq(matches.groupId, groups.id))
    .where(eq(memberships.userId, user.id))
    .orderBy(desc(matches.createdAt));
  const out: MatchSummary[] = [];
  for (const { match, group, membership } of rows) {
    const round = await currentRound(ctx.db, match.id);
    const lastRevealed = (
      await ctx.db
        .select({ id: rounds.id })
        .from(rounds)
        .where(and(eq(rounds.matchId, match.id), eq(rounds.status, 'revealed')))
        .orderBy(desc(rounds.number))
        .limit(1)
    )[0];
    out.push({
      id: match.id,
      name: match.name,
      groupId: group.id,
      inviteCode: group.inviteCode,
      role: membership.role,
      rhythm: match.rhythm,
      status: match.status,
      currentRound: round
        ? { id: round.id, number: round.number, status: round.status, revealAt: round.revealAt.toISOString() }
        : null,
      lastRevealedRoundId: lastRevealed?.id ?? null,
    });
  }
  return out;
}

// ---------------------------------------------------------------- invites

async function groupByCode(db: DbOrTx, code: string) {
  const group = (await db.select().from(groups).where(eq(groups.inviteCode, code.toLowerCase())).limit(1))[0];
  if (!group) throw notFound('invite_not_found');
  const match = (
    await db.select().from(matches).where(eq(matches.groupId, group.id)).orderBy(desc(matches.createdAt)).limit(1)
  )[0];
  return { group, match: match ?? null };
}

export async function inviteInfo(ctx: AppContext, code: string, user: User | null): Promise<InviteInfo> {
  const { group, match } = await groupByCode(ctx.db, code);
  const members = await ctx.db
    .select({ userId: memberships.userId, nickname: memberships.nickname, role: memberships.role })
    .from(memberships)
    .where(eq(memberships.groupId, group.id))
    .orderBy(memberships.joinedAt);
  const gm = members.find((m) => m.role === 'game_master');
  const round = match ? await currentRound(ctx.db, match.id) : null;
  return {
    code: group.inviteCode,
    groupName: group.name,
    matchId: match?.id ?? null,
    matchName: match?.name ?? null,
    inviterNickname: gm?.nickname ?? null,
    memberNicknames: members.map((m) => m.nickname),
    settings: match ? settingsOf(match) : null,
    nextRevealAt: iso(round?.revealAt),
    alreadyMember: !!user && members.some((m) => m.userId === user.id),
  };
}

export async function joinGroup(
  ctx: AppContext,
  user: User,
  code: string,
  input: { nickname: string; notifyPrefs?: NotifyPrefs },
) {
  const now = ctx.clock.now();
  const { group, match } = await groupByCode(ctx.db, code);
  const existing = (
    await ctx.db
      .select()
      .from(memberships)
      .where(and(eq(memberships.groupId, group.id), eq(memberships.userId, user.id)))
  )[0];
  if (existing) return { matchId: match?.id ?? null, alreadyMember: true };
  const taken = await ctx.db
    .select({ id: memberships.id })
    .from(memberships)
    .where(and(eq(memberships.groupId, group.id), sql`lower(${memberships.nickname}) = lower(${input.nickname})`));
  if (taken.length) throw conflict('nickname_taken');
  try {
    await ctx.db.transaction(async (tx) => {
      await tx.insert(memberships).values({
        groupId: group.id,
        userId: user.id,
        nickname: input.nickname,
        role: 'player',
        notifyPrefs: input.notifyPrefs ?? DEFAULT_NOTIFY_PREFS,
        joinedAt: now,
      });
      if (match) {
        const round = await currentRound(tx, match.id);
        await addActivity(tx, { matchId: match.id, roundId: round?.id, type: 'member_joined', actorId: user.id, at: now });
      }
    });
  } catch (err) {
    if (isUniqueViolation(err)) return { matchId: match?.id ?? null, alreadyMember: true };
    throw err;
  }
  if (match) publishOverview(ctx, match.id);
  return { matchId: match?.id ?? null, alreadyMember: false };
}

export async function updateMembership(
  ctx: AppContext,
  user: User,
  matchId: string,
  input: { nickname?: string; notifyPrefs?: NotifyPrefs },
) {
  const { membership, group } = await matchForMember(ctx.db, matchId, user.id);
  if (input.nickname && input.nickname.toLowerCase() !== membership.nickname.toLowerCase()) {
    const taken = await ctx.db
      .select({ id: memberships.id })
      .from(memberships)
      .where(
        and(
          eq(memberships.groupId, group.id),
          ne(memberships.id, membership.id),
          sql`lower(${memberships.nickname}) = lower(${input.nickname})`,
        ),
      );
    if (taken.length) throw conflict('nickname_taken');
  }
  await ctx.db
    .update(memberships)
    .set({
      ...(input.nickname ? { nickname: input.nickname } : {}),
      ...(input.notifyPrefs ? { notifyPrefs: input.notifyPrefs } : {}),
    })
    .where(eq(memberships.id, membership.id));
  publishOverview(ctx, matchId);
}

// ---------------------------------------------------------------- overview

function storyStatus(
  reservation: typeof reservations.$inferSelect | undefined,
  hasPending: boolean,
): StoryStatus {
  if (hasPending || reservation?.state === 'submitted') return 'sending';
  if (!reservation) return 'free';
  if (reservation.state === 'paused') return 'paused';
  return 'writing';
}

export async function overview(ctx: AppContext, user: User, matchId: string): Promise<Overview> {
  const { match, group, membership } = await matchForMember(ctx.db, matchId, user.id);
  const names = await nicknames(ctx.db, group.id, user.locale);
  const round = await currentRound(ctx.db, match.id);
  const now = ctx.clock.now();

  const roundStories = round ? await ctx.db.select().from(stories).where(eq(stories.roundId, round.id)) : [];
  const storyIds = roundStories.map((s) => s.id);
  const contribs = await contributionsOf(ctx.db, storyIds);
  const active = await activeReservationsOf(ctx.db, storyIds);

  const list: OverviewStory[] = roundStories
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
    .map((s) => {
      const cs = contribs.filter((c) => c.storyId === s.id);
      const res = active.find((r) => r.storyId === s.id);
      return {
        id: s.id,
        creature: creatureOf(s),
        starterNickname: names.get(s.starterId),
        isMine: s.starterId === user.id,
        contributionCount: cs.filter((c) => c.status === 'final').length,
        status: storyStatus(res, cs.some((c) => c.status === 'undo_window')),
        holderNickname: res ? names.get(res.userId) : null,
        holderIsMe: res?.userId === user.id,
      };
    });

  const ownStory = roundStories.find((s) => s.starterId === user.id);
  const ownPending = ownStory ? contribs.some((c) => c.storyId === ownStory.id && c.status === 'undo_window') : false;
  if (round && !ownStory) {
    list.push({
      id: null,
      creature: null,
      starterNickname: membership.nickname,
      isMine: true,
      contributionCount: 0,
      status: 'not_started',
      holderNickname: null,
      holderIsMe: false,
    });
  }

  const ownDraft = round
    ? (
        await ctx.db
          .select()
          .from(drafts)
          .where(and(eq(drafts.userId, user.id), eq(drafts.roundId, round.id), eq(drafts.kind, 'own_story')))
          .limit(1)
      )[0]
    : undefined;

  const myRes = (
    await ctx.db
      .select()
      .from(reservations)
      .where(and(eq(reservations.userId, user.id), eq(reservations.matchId, match.id), isNull(reservations.endedAt)))
      .limit(1)
  )[0];
  const myResStory = myRes ? roundStories.find((s) => s.id === myRes.storyId) : undefined;

  const savedCount = (
    await ctx.db
      .select({ n: sql<number>`count(*)` })
      .from(drafts)
      .where(and(eq(drafts.userId, user.id), eq(drafts.matchId, match.id), eq(drafts.kind, 'saved')))
  )[0]?.n;

  const feedRows = await ctx.db
    .select()
    .from(activity)
    .where(eq(activity.matchId, match.id))
    .orderBy(desc(activity.createdAt))
    .limit(25);
  const feedStoryIds = feedRows.map((a) => a.storyId).filter((x): x is string => !!x);
  const feedStories = feedStoryIds.length
    ? await ctx.db.select({ id: stories.id, starterId: stories.starterId }).from(stories).where(inArray(stories.id, feedStoryIds))
    : [];
  const feed: ActivityItem[] = feedRows.map((a) => {
    const st = feedStories.find((s) => s.id === a.storyId);
    const data = (a.data ?? {}) as { number?: number; count?: number };
    return {
      id: a.id,
      type: a.type as ActivityItem['type'],
      actorNickname: a.actorId ? names.get(a.actorId) : null,
      actorIsMe: a.actorId === user.id,
      storyStarterNickname: st ? names.get(st.starterId) : null,
      roundNumber: data.number ?? null,
      count: data.count ?? null,
      at: a.createdAt.toISOString(),
    };
  });

  const memberRows = await ctx.db
    .select({ userId: memberships.userId, nickname: memberships.nickname, role: memberships.role })
    .from(memberships)
    .where(eq(memberships.groupId, group.id))
    .orderBy(memberships.joinedAt);

  const revealedRows = await ctx.db
    .select({ id: rounds.id, number: rounds.number, revealedAt: rounds.revealedAt })
    .from(rounds)
    .where(and(eq(rounds.matchId, match.id), eq(rounds.status, 'revealed')))
    .orderBy(desc(rounds.number));
  const storyCounts = revealedRows.length
    ? await ctx.db
        .select({ roundId: stories.roundId, n: sql<number>`count(*)` })
        .from(stories)
        .where(inArray(stories.roundId, revealedRows.map((r) => r.id)))
        .groupBy(stories.roundId)
    : [];
  const revealed = revealedRows.map((r) => ({
    ...r,
    storyCount: Number(storyCounts.find((c) => c.roundId === r.id)?.n ?? 0),
  }));

  let inspirationLabel: string | null = null;
  if (match.inspirationMode === 'predefined') inspirationLabel = 'predefined';
  else inspirationLabel = match.themePack ? (findThemePack(match.themePack)?.name[match.language] ?? null) : null;

  return {
    serverNow: now.toISOString(),
    match: {
      id: match.id,
      name: match.name,
      groupId: group.id,
      inviteCode: group.inviteCode,
      inviteUrl: `${ctx.config.inviteBaseUrl}/i/${group.inviteCode}`,
      status: match.status,
      endRequested: match.endRequestedAt !== null,
      settings: settingsOf(match),
    },
    me: {
      membershipId: membership.id,
      nickname: membership.nickname,
      role: membership.role,
      notifyPrefs: membership.notifyPrefs,
    },
    round: round
      ? {
          id: round.id,
          number: round.number,
          status: round.status,
          revealAt: round.revealAt.toISOString(),
          graceUntil: iso(round.graceUntil),
        }
      : null,
    ownStory: {
      started: !!ownStory,
      pending: ownPending,
      hasDraft: !!ownDraft && ownDraft.body.trim().length > 0,
      inspirationLabel,
    },
    activeReservation: myRes
      ? {
          id: myRes.id,
          storyId: myRes.storyId,
          creature: myResStory ? creatureOf(myResStory) : null,
          starterNickname: myResStory ? names.get(myResStory.starterId) : '?',
          state: myRes.state,
          expiresAt: iso(myRes.expiresAt),
        }
      : null,
    stories: list,
    activity: feed,
    savedDraftCount: Number(savedCount ?? 0),
    members: memberRows.map((m) => ({ nickname: m.nickname, role: m.role, isMe: m.userId === user.id })),
    revealedRounds: revealed.map((r) => ({
      id: r.id,
      number: r.number,
      revealedAt: (r.revealedAt ?? new Date(0)).toISOString(),
      storyCount: Number(r.storyCount),
    })),
  };
}

/** Number of final contributions per story id. */
export async function finalCounts(db: DbOrTx, storyIds: string[]): Promise<Map<string, number>> {
  if (storyIds.length === 0) return new Map();
  const rows = await db
    .select({ storyId: contributions.storyId, n: sql<number>`count(*)` })
    .from(contributions)
    .where(and(inArray(contributions.storyId, storyIds), eq(contributions.status, 'final')))
    .groupBy(contributions.storyId);
  return new Map(rows.map((r) => [r.storyId, Number(r.n)]));
}

/**
 * The game master ends the match early (D-38): the current round is revealed now,
 * like a regular reveal (people writing get the usual grace period), and no new
 * round starts afterwards.
 */
export async function endMatchEarly(ctx: AppContext, user: User, matchId: string) {
  const { match, membership } = await matchForMember(ctx.db, matchId, user.id);
  if (membership.role !== 'game_master') throw forbidden();
  if (match.status !== 'active') throw conflict('match_finished');
  const now = ctx.clock.now();
  await ctx.db.transaction(async (tx) => {
    await tx.update(matches).set({ endRequestedAt: now }).where(eq(matches.id, match.id));
    const round = await currentRound(tx, match.id);
    if (round && round.status === 'open' && round.revealAt.getTime() > now.getTime()) {
      await tx.update(rounds).set({ revealAt: now }).where(eq(rounds.id, round.id));
    }
  });
  publishOverview(ctx, match.id);
  return { ok: true };
}
