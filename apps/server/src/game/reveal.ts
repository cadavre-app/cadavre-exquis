/**
 * After the reveal (screens D1–D3): stories of a round, the full story,
 * comments, reactions and share links. Visibility rules: ADR 0010.
 */
import { and, asc, desc, eq, inArray } from 'drizzle-orm';
import type { CreatureStories, FullStory, RevealedRound, RoundsOverview, SharedStory, StoryReaction } from '@cadavre/contract';
import { REACTIONS, creatureOf, isCreature, teaser } from '@cadavre/domain';
import { randomToken } from '../auth/tokens.js';
import type { User } from '../auth/sessions.js';
import type { AppContext } from '../context.js';
import { comments, contributions, matches, memberships, reactions, rounds, stories } from '../db/schema.js';
import { badRequest, forbidden, notFound } from '../http/errors.js';
import { contributionsOf, isUuid, matchForMember, nicknames } from './common.js';
import { settingsOf } from './matches.js';

export async function revealedRound(ctx: AppContext, user: User, matchId: string, roundId: string): Promise<RevealedRound> {
  const { match, group } = await matchForMember(ctx.db, matchId, user.id);
  if (!isUuid(roundId)) throw notFound('round_not_found');
  const round = (await ctx.db.select().from(rounds).where(and(eq(rounds.id, roundId), eq(rounds.matchId, match.id))))[0];
  if (!round) throw notFound('round_not_found');
  if (round.status !== 'revealed') throw forbidden('not_revealed');

  const names = await nicknames(ctx.db, group.id, user.locale);
  const roundStories = await ctx.db.select().from(stories).where(eq(stories.roundId, round.id)).orderBy(asc(stories.createdAt));
  const contribs = await contributionsOf(
    ctx.db,
    roundStories.map((s) => s.id),
  );
  const next = (
    await ctx.db
      .select()
      .from(rounds)
      .where(and(eq(rounds.matchId, match.id), eq(rounds.number, round.number + 1)))
  )[0];

  return {
    serverNow: ctx.clock.now().toISOString(),
    matchId: match.id,
    matchName: match.name,
    round: { id: round.id, number: round.number, revealedAt: round.revealedAt?.toISOString() ?? null, status: round.status },
    stories: roundStories.map((s) => {
      const cs = contribs.filter((c) => c.storyId === s.id);
      return {
        id: s.id,
        creature: creatureOf(s),
        starterNickname: names.get(s.starterId),
        teaser: teaser(cs[0]?.body ?? s.inspirationText),
        contributionCount: cs.length,
        endedEarly: s.endedEarly,
      };
    }),
    contributionCount: contribs.length,
    authorCount: new Set(contribs.map((c) => c.authorId)).size,
    nextRound: next ? { id: next.id, number: next.number, revealAt: next.revealAt.toISOString() } : null,
  };
}

/** Loads a story that the user may read in full (member and revealed). */
async function readableStory(ctx: AppContext, user: User, storyId: string) {
  if (!isUuid(storyId)) throw notFound('story_not_found');
  const story = (await ctx.db.select().from(stories).where(eq(stories.id, storyId)))[0];
  if (!story) throw notFound('story_not_found');
  const access = await matchForMember(ctx.db, story.matchId, user.id);
  const round = (await ctx.db.select().from(rounds).where(eq(rounds.id, story.roundId)))[0]!;
  if (round.status !== 'revealed') throw forbidden('not_revealed');
  return { story, round, ...access };
}

export async function fullStory(ctx: AppContext, user: User, storyId: string): Promise<FullStory> {
  const { story, round, match, group } = await readableStory(ctx, user, storyId);
  const names = await nicknames(ctx.db, group.id, user.locale);
  const cs = await ctx.db.select().from(contributions).where(eq(contributions.storyId, story.id)).orderBy(asc(contributions.seq));
  const cm = await ctx.db.select().from(comments).where(eq(comments.storyId, story.id)).orderBy(asc(comments.createdAt));
  const rx = await ctx.db.select().from(reactions).where(eq(reactions.storyId, story.id)).orderBy(asc(reactions.createdAt));

  const grouped: StoryReaction[] = [];
  for (const emoji of REACTIONS) {
    const rows = rx.filter((r) => r.emoji === emoji);
    if (rows.length === 0) continue;
    grouped.push({
      emoji,
      nicknames: rows.map((r) => names.get(r.userId)),
      mine: rows.some((r) => r.userId === user.id),
    });
  }

  return {
    serverNow: ctx.clock.now().toISOString(),
    id: story.id,
    matchId: match.id,
    matchName: match.name,
    roundId: round.id,
    roundNumber: round.number,
    language: match.language,
    creature: creatureOf(story),
    starterNickname: names.get(story.starterId),
    inspirationText: story.inspirationText,
    endedEarly: story.endedEarly,
    contributions: cs.map((c) => ({
      id: c.id,
      seq: c.seq,
      body: c.body,
      authorNickname: names.get(c.authorId),
      authorIsMe: c.authorId === user.id,
    })),
    comments: cm.map((c) => ({
      id: c.id,
      body: c.body,
      authorNickname: names.get(c.userId),
      authorIsMe: c.userId === user.id,
      createdAt: c.createdAt.toISOString(),
    })),
    reactions: grouped,
    shareToken: story.shareToken,
  };
}

export async function addComment(ctx: AppContext, user: User, storyId: string, body: string) {
  const { story } = await readableStory(ctx, user, storyId);
  await ctx.db.insert(comments).values({ storyId: story.id, userId: user.id, body, createdAt: ctx.clock.now() });
  ctx.bus.publish({ type: 'story', matchId: story.matchId, storyId: story.id });
  return { ok: true };
}

export async function deleteComment(ctx: AppContext, user: User, commentId: string) {
  if (!isUuid(commentId)) throw notFound();
  const c = (await ctx.db.select().from(comments).where(eq(comments.id, commentId)))[0];
  if (!c) throw notFound();
  if (c.userId !== user.id) throw forbidden();
  const story = (await ctx.db.select().from(stories).where(eq(stories.id, c.storyId)))[0];
  await ctx.db.delete(comments).where(eq(comments.id, c.id));
  if (story) ctx.bus.publish({ type: 'story', matchId: story.matchId, storyId: story.id });
  return { ok: true };
}

export async function toggleReaction(ctx: AppContext, user: User, storyId: string, emoji: string) {
  if (!(REACTIONS as readonly string[]).includes(emoji)) throw badRequest('unknown_reaction');
  const { story } = await readableStory(ctx, user, storyId);
  const existing = await ctx.db
    .select()
    .from(reactions)
    .where(and(eq(reactions.storyId, story.id), eq(reactions.userId, user.id), eq(reactions.emoji, emoji)));
  if (existing.length) {
    await ctx.db
      .delete(reactions)
      .where(and(eq(reactions.storyId, story.id), eq(reactions.userId, user.id), eq(reactions.emoji, emoji)));
  } else {
    await ctx.db.insert(reactions).values({ storyId: story.id, userId: user.id, emoji, createdAt: ctx.clock.now() });
  }
  ctx.bus.publish({ type: 'story', matchId: story.matchId, storyId: story.id });
  return { active: existing.length === 0 };
}

export async function createShareLink(ctx: AppContext, user: User, storyId: string) {
  const { story } = await readableStory(ctx, user, storyId);
  let token = story.shareToken;
  if (!token) {
    token = randomToken(18);
    await ctx.db.update(stories).set({ shareToken: token }).where(eq(stories.id, story.id));
  }
  return { token, url: `${ctx.config.publicUrl}/share/${token}` };
}

export async function revokeShareLink(ctx: AppContext, user: User, storyId: string) {
  const { story } = await readableStory(ctx, user, storyId);
  if (story.starterId !== user.id) throw forbidden('only_starter');
  await ctx.db.update(stories).set({ shareToken: null }).where(eq(stories.id, story.id));
  return { ok: true };
}

export async function sharedStory(ctx: AppContext, token: string): Promise<SharedStory> {
  if (!/^[A-Za-z0-9_-]{10,64}$/.test(token)) throw notFound();
  const story = (await ctx.db.select().from(stories).where(eq(stories.shareToken, token)))[0];
  if (!story) throw notFound();
  const round = (await ctx.db.select().from(rounds).where(eq(rounds.id, story.roundId)))[0];
  if (!round || round.status !== 'revealed') throw notFound();
  const match = (await ctx.db.select().from(matches).where(eq(matches.id, story.matchId)))[0]!;
  const names = await nicknames(ctx.db, match.groupId, match.language);
  const cs = await ctx.db.select().from(contributions).where(eq(contributions.storyId, story.id)).orderBy(asc(contributions.seq));
  return {
    matchName: match.name,
    roundNumber: round.number,
    language: match.language,
    creature: creatureOf(story),
    starterNickname: names.get(story.starterId),
    contributions: cs.map((c) => ({ seq: c.seq, body: c.body, authorNickname: names.get(c.authorId) })),
  };
}

/** My own contributions of the current round, so authors can re-read what they wrote. */
export async function myContributions(ctx: AppContext, user: User, matchId: string) {
  const { group } = await matchForMember(ctx.db, matchId, user.id);
  const names = await nicknames(ctx.db, group.id, user.locale);
  const rows = await ctx.db
    .select({ c: contributions, starterId: stories.starterId, roundId: stories.roundId })
    .from(contributions)
    .innerJoin(stories, eq(stories.id, contributions.storyId))
    .innerJoin(rounds, eq(rounds.id, stories.roundId))
    .where(and(eq(contributions.authorId, user.id), eq(stories.matchId, matchId), inArray(rounds.status, ['open', 'grace'])))
    .orderBy(desc(contributions.createdAt));
  return rows.map(({ c, starterId }) => ({
    id: c.id,
    body: c.body,
    fold: c.fold,
    storyStarterNickname: names.get(starterId),
    createdAt: c.createdAt.toISOString(),
  }));
}

/** All rounds of a match with numbers only, newest first (D-45). Bodies stay hidden before the reveal. */
export async function roundsOverview(ctx: AppContext, user: User, matchId: string): Promise<RoundsOverview> {
  const { match, group } = await matchForMember(ctx.db, matchId, user.id);
  const allRounds = await ctx.db.select().from(rounds).where(eq(rounds.matchId, match.id)).orderBy(desc(rounds.number));
  const matchStories = await ctx.db.select().from(stories).where(eq(stories.matchId, match.id));
  const contribs = (await contributionsOf(
    ctx.db,
    matchStories.map((s) => s.id),
  )).filter((c) => c.status === 'final');
  const members = await ctx.db.select({ id: memberships.id }).from(memberships).where(eq(memberships.groupId, group.id));

  const list = allRounds.map((r) => {
    const rs = matchStories.filter((s) => s.roundId === r.id).sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
    const cs = contribs.filter((c) => rs.some((s) => s.id === c.storyId));
    const perStory = rs.map((s) => cs.filter((c) => c.storyId === s.id).length);
    return {
      id: r.id,
      number: r.number,
      status: r.status,
      startsAt: r.startsAt.toISOString(),
      revealAt: r.revealAt.toISOString(),
      revealedAt: r.revealedAt?.toISOString() ?? null,
      storyCount: rs.length,
      contributionCount: cs.length,
      authorCount: new Set(cs.map((c) => c.authorId)).size,
      longestStory: perStory.length ? Math.max(...perStory) : 0,
      creatures: rs.map((s) => creatureOf(s)),
    };
  });

  return {
    serverNow: ctx.clock.now().toISOString(),
    matchId: match.id,
    matchName: match.name,
    status: match.status,
    createdAt: match.createdAt.toISOString(),
    settings: settingsOf(match),
    totals: {
      rounds: allRounds.length,
      stories: matchStories.length,
      contributions: contribs.length,
      authors: new Set(contribs.map((c) => c.authorId)).size,
      members: members.length,
    },
    rounds: list,
  };
}

/** Revealed stories in my groups that the given creature accompanied (gallery detail, D-44). */
export async function creatureStories(ctx: AppContext, user: User, kind: string): Promise<CreatureStories> {
  if (!isCreature(kind)) throw notFound('creature_not_found');
  const rows = await ctx.db
    .select({ story: stories, match: matches, round: rounds })
    .from(memberships)
    .innerJoin(matches, eq(matches.groupId, memberships.groupId))
    .innerJoin(stories, eq(stories.matchId, matches.id))
    .innerJoin(rounds, eq(rounds.id, stories.roundId))
    .where(and(eq(memberships.userId, user.id), eq(rounds.status, 'revealed')))
    .orderBy(desc(rounds.revealedAt));
  const mine = rows.filter((r) => creatureOf(r.story) === kind).slice(0, 50);
  const firsts = await contributionsOf(
    ctx.db,
    mine.map((r) => r.story.id),
  );
  const nameCache = new Map<string, Awaited<ReturnType<typeof nicknames>>>();
  const out: CreatureStories['stories'] = [];
  for (const { story, match, round } of mine) {
    let names = nameCache.get(match.groupId);
    if (!names) nameCache.set(match.groupId, (names = await nicknames(ctx.db, match.groupId, user.locale)));
    const first = firsts.find((c) => c.storyId === story.id && c.seq === 1);
    out.push({
      id: story.id,
      matchId: match.id,
      matchName: match.name,
      roundNumber: round.number,
      revealedAt: round.revealedAt?.toISOString() ?? null,
      starterNickname: names.get(story.starterId),
      teaser: teaser(first?.body ?? story.inspirationText),
    });
  }
  return { kind, stories: out };
}
