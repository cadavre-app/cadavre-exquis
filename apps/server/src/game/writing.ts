/**
 * Writing: own story (C2), suggestions and reservations (C3–C5) and drafts.
 * Sent contributions are final at once; there is no undo (D-33).
 * Timer rules: ADR 0009. Fold rules: ADR 0010.
 */
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import type {
  OwnStoryEditor,
  ReservationView,
  SaveDraftResponse,
  SavedDraft,
  SubmitResponse,
  SuggestionResponse,
} from '@cadavre/contract';
import { findThemePack, inspirationPool } from '@cadavre/content';
import {
  HEARTBEAT_TIMEOUT_MS,
  RESERVATION_IDLE_MS,
  computeFold,
  normalizeBody,
  pickSuggestion,
  rankSuggestions,
  validateBody,
  creatureOf,
  pickCreature,
} from '@cadavre/domain';
import type { User } from '../auth/sessions.js';
import type { AppContext } from '../context.js';
import type { DbOrTx } from '../db/client.js';
import { contributions, drafts, predefinedInspirations, reservations, rounds, stories } from '../db/schema.js';
import { HttpError, badRequest, conflict, forbidden, isUniqueViolation, notFound } from '../http/errors.js';
import {
  type Match,
  type Reservation,
  type Round,
  activeReservationsOf,
  addActivity,
  contributionsOf,
  currentRound,
  isUuid,
  lastFinalContribution,
  matchForMember,
  nextSeq,
  nicknames,
  publishOverview,
} from './common.js';

type Draft = typeof drafts.$inferSelect;

function checkBody(body: string): string {
  const problem = validateBody(body);
  if (problem) throw badRequest(problem === 'empty' ? 'body_empty' : 'body_too_long');
  return normalizeBody(body);
}

function checkFold(body: string, clientFold: string): string {
  const fold = computeFold(body).text;
  if (fold !== clientFold.trim()) {
    throw new HttpError(409, 'fold_mismatch', 'fold_mismatch', { fold });
  }
  return fold;
}

async function requirePlayableRound(db: DbOrTx, matchId: string, allowGrace = false): Promise<Round> {
  const round = await currentRound(db, matchId);
  if (!round || (round.status !== 'open' && !(allowGrace && round.status === 'grace'))) {
    throw conflict('round_closed');
  }
  return round;
}

// ---------------------------------------------------------------- inspirations

async function assignInspiration(
  db: DbOrTx,
  match: Match,
  round: Round,
): Promise<{ id: string | null; text: string }> {
  const usedRows = await db
    .select({ id: drafts.inspirationId, text: drafts.inspirationText })
    .from(drafts)
    .where(and(eq(drafts.roundId, round.id), eq(drafts.kind, 'own_story')));
  const usedStories = await db
    .select({ id: stories.inspirationId, text: stories.inspirationText })
    .from(stories)
    .where(eq(stories.roundId, round.id));
  const used = [...usedRows, ...usedStories];

  if (match.inspirationMode === 'predefined') {
    const list = await db
      .select()
      .from(predefinedInspirations)
      .where(eq(predefinedInspirations.matchId, match.id))
      .orderBy(asc(predefinedInspirations.position));
    if (list.length > 0) {
      // Least used first, in the order the game master defined.
      const counts = list.map((p) => used.filter((u) => u.text === p.text).length);
      const min = Math.min(...counts);
      const pick = list[counts.indexOf(min)]!;
      return { id: null, text: pick.text };
    }
  }
  const pool = inspirationPool(match.themePack);
  const counts = pool.map((i) => used.filter((u) => u.id === i.id).length);
  const min = Math.min(...counts);
  const candidates = pool.filter((_, idx) => counts[idx] === min);
  const pick = candidates[Math.floor(Math.random() * candidates.length)]!;
  return { id: pick.id, text: pick.text[match.language] };
}

// ---------------------------------------------------------------- own story

async function ownStoryOf(db: DbOrTx, userId: string, roundId: string) {
  return (
    await db
      .select()
      .from(stories)
      .where(and(eq(stories.roundId, roundId), eq(stories.starterId, userId)))
      .limit(1)
  )[0];
}

async function ownDraftOf(db: DbOrTx, userId: string, roundId: string): Promise<Draft | undefined> {
  return (
    await db
      .select()
      .from(drafts)
      .where(and(eq(drafts.userId, userId), eq(drafts.roundId, roundId), eq(drafts.kind, 'own_story')))
      .limit(1)
  )[0];
}

export async function ownStoryEditor(ctx: AppContext, user: User, matchId: string): Promise<OwnStoryEditor> {
  const { match } = await matchForMember(ctx.db, matchId, user.id);
  const round = await currentRound(ctx.db, match.id);
  if (!round) throw conflict('round_closed');
  const now = ctx.clock.now();

  const story = await ownStoryOf(ctx.db, user.id, round.id);

  let draft = await ownDraftOf(ctx.db, user.id, round.id);
  if (!story && !draft) {
    if (round.status !== 'open') throw conflict('round_closed');
    const insp = await assignInspiration(ctx.db, match, round);
    try {
      draft = (
        await ctx.db
          .insert(drafts)
          .values({
            userId: user.id,
            matchId: match.id,
            roundId: round.id,
            kind: 'own_story',
            inspirationId: insp.id,
            inspirationText: insp.text,
            body: '',
          })
          .returning()
      )[0];
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      draft = await ownDraftOf(ctx.db, user.id, round.id);
    }
  }

  const inspirationId = story?.inspirationId ?? draft?.inspirationId ?? null;
  const inspirationText = story?.inspirationText ?? draft?.inspirationText ?? '';
  const pack = findThemePack(match.themePack);
  return {
    serverNow: now.toISOString(),
    matchId: match.id,
    roundId: round.id,
    inspiration: {
      id: inspirationId,
      text: inspirationText,
      source: match.inspirationMode === 'predefined' ? 'predefined' : pack ? 'theme' : 'base',
      packName: pack ? pack.name[match.language] : null,
    },
    draft: draft ? { body: draft.body, revision: draft.revision, updatedAt: draft.updatedAt.toISOString() } : null,
    alreadyStarted: !!story,
    roundStatus: round.status,
  };
}

export async function saveOwnDraft(
  ctx: AppContext,
  user: User,
  matchId: string,
  body: string,
): Promise<SaveDraftResponse> {
  await matchForMember(ctx.db, matchId, user.id);
  const round = await currentRound(ctx.db, matchId);
  if (!round) throw conflict('round_closed');
  const draft = await ownDraftOf(ctx.db, user.id, round.id);
  if (!draft) throw notFound('draft_not_found');
  const now = ctx.clock.now();
  const updated = (
    await ctx.db
      .update(drafts)
      .set({ body, revision: sql`${drafts.revision} + 1`, updatedAt: now })
      .where(eq(drafts.id, draft.id))
      .returning()
  )[0]!;
  return { revision: updated.revision, updatedAt: updated.updatedAt.toISOString(), serverNow: now.toISOString() };
}

export async function submitOwnStory(
  ctx: AppContext,
  user: User,
  matchId: string,
  input: { body: string; fold: string },
): Promise<SubmitResponse> {
  const { match } = await matchForMember(ctx.db, matchId, user.id);
  const body = checkBody(input.body);
  const fold = checkFold(body, input.fold);
  const now = ctx.clock.now();

  const contributionId = await ctx.db.transaction(async (tx) => {
    const round = await requirePlayableRound(tx, match.id);
    if (await ownStoryOf(tx, user.id, round.id)) throw conflict('own_story_exists');
    const draft = await ownDraftOf(tx, user.id, round.id);
    if (!draft) throw conflict('draft_missing');
    const taken = await tx.select({ creature: stories.creature }).from(stories).where(eq(stories.roundId, round.id));
    const story = (
      await tx
        .insert(stories)
        .values({
          matchId: match.id,
          roundId: round.id,
          starterId: user.id,
          inspirationId: draft.inspirationId,
          inspirationText: draft.inspirationText ?? '',
          creature: pickCreature(taken.map((t) => t.creature ?? '')),
          createdAt: now,
        })
        .returning()
    )[0]!;
    const c = (
      await tx
        .insert(contributions)
        .values({ storyId: story.id, seq: 1, authorId: user.id, body, fold, status: 'final', createdAt: now, finalAt: now })
        .returning()
    )[0]!;
    await tx.delete(drafts).where(eq(drafts.id, draft.id));
    await addActivity(tx, {
      matchId: match.id,
      roundId: round.id,
      type: 'story_started',
      actorId: user.id,
      storyId: story.id,
      at: now,
    });
    return c.id;
  });
  publishOverview(ctx, match.id);
  return { contributionId, fold, serverNow: now.toISOString() };
}

// ---------------------------------------------------------------- suggestions

export async function suggestion(
  ctx: AppContext,
  user: User,
  matchId: string,
  skipIds: string[],
): Promise<SuggestionResponse> {
  const { group } = await matchForMember(ctx.db, matchId, user.id);
  const round = await currentRound(ctx.db, matchId);
  if (!round || round.status !== 'open') return { suggestion: null, reason: 'round_closed' };
  const own = await ownStoryOf(ctx.db, user.id, round.id);
  if (!own) return { suggestion: null, reason: 'own_story_missing' };
  const mine = await ctx.db
    .select({ id: reservations.id })
    .from(reservations)
    .where(and(eq(reservations.userId, user.id), eq(reservations.matchId, matchId), isNull(reservations.endedAt)));
  if (mine.length) return { suggestion: null, reason: 'has_reservation' };

  const ranked = await rankedFor(ctx.db, round.id, user.id);
  const pick = pickSuggestion(ranked.ranked, skipIds);
  if (!pick) return { suggestion: null, reason: 'none_available' };
  const names = await nicknames(ctx.db, group.id, user.locale);
  const story = ranked.stories.find((s) => s.id === pick.id)!;
  return {
    reason: 'ok',
    suggestion: {
      storyId: pick.id,
      creature: creatureOf(story),
      starterNickname: names.get(story.starterId),
      contributionCount: pick.contributionCount,
      neverWritten: pick.neverWritten,
      othersSinceMine: pick.othersSinceMine,
      total: ranked.ranked.length,
    },
  };
}

/** Stories of a round that the user could continue, in suggestion order. */
export async function rankedFor(db: DbOrTx, roundId: string, userId: string) {
  const roundStories = await db.select().from(stories).where(eq(stories.roundId, roundId));
  const ids = roundStories.map((s) => s.id);
  const contribs = await contributionsOf(db, ids);
  const active = await activeReservationsOf(db, ids);
  const candidates = roundStories
    .filter((s) => !active.some((r) => r.storyId === s.id))
    .filter((s) => !contribs.some((c) => c.storyId === s.id && c.status === 'undo_window'))
    .map((s) => {
      const cs = contribs.filter((c) => c.storyId === s.id && c.status === 'final');
      return {
        id: s.id,
        authorIds: cs.map((c) => c.authorId),
        waitingSince: cs.length ? cs[cs.length - 1]!.finalAt.getTime() : s.createdAt.getTime(),
      };
    })
    .filter((c) => c.authorIds.length > 0);
  return { ranked: rankSuggestions(candidates, userId), stories: roundStories };
}

// ---------------------------------------------------------------- reservations

async function loadOwnReservation(db: DbOrTx, reservationId: string, userId: string): Promise<Reservation> {
  if (!isUuid(reservationId)) throw notFound('reservation_not_found');
  const r = (await db.select().from(reservations).where(eq(reservations.id, reservationId)).limit(1))[0];
  if (!r) throw notFound('reservation_not_found');
  if (r.userId !== userId) throw forbidden();
  return r;
}

async function continuationDraft(db: DbOrTx, reservationId: string): Promise<Draft | undefined> {
  return (
    await db
      .select()
      .from(drafts)
      .where(and(eq(drafts.reservationId, reservationId), eq(drafts.kind, 'continuation')))
      .limit(1)
  )[0];
}

export async function reserve(
  ctx: AppContext,
  user: User,
  storyId: string,
  fromDraftId?: string,
): Promise<{ reservationId: string }> {
  if (!isUuid(storyId)) throw notFound('story_not_found');
  const story = (await ctx.db.select().from(stories).where(eq(stories.id, storyId)).limit(1))[0];
  if (!story) throw notFound('story_not_found');
  const { match } = await matchForMember(ctx.db, story.matchId, user.id);
  const now = ctx.clock.now();

  try {
    const id = await ctx.db.transaction(async (tx) => {
      const round = await requirePlayableRound(tx, match.id);
      if (story.roundId !== round.id) throw conflict('round_closed');
      if (!(await ownStoryOf(tx, user.id, round.id))) throw conflict('own_story_missing');
      const existing = (
        await tx
          .select()
          .from(reservations)
          .where(and(eq(reservations.userId, user.id), eq(reservations.matchId, match.id), isNull(reservations.endedAt)))
      )[0];
      if (existing) throw conflict('has_reservation', { reservationId: existing.id });
      const pending = await tx
        .select({ id: contributions.id })
        .from(contributions)
        .where(and(eq(contributions.storyId, story.id), eq(contributions.status, 'undo_window')));
      if (pending.length) throw conflict('story_taken');
      const last = await lastFinalContribution(tx, story.id);
      if (!last) throw conflict('story_taken');
      if (last.authorId === user.id) throw conflict('last_contribution_is_mine');
      // Picking up a kept draft: its text becomes the new draft.
      let body = '';
      if (fromDraftId) {
        const saved = (
          await tx
            .delete(drafts)
            .where(and(eq(drafts.id, fromDraftId), eq(drafts.userId, user.id), eq(drafts.kind, 'saved')))
            .returning()
        )[0];
        body = saved?.body ?? '';
      }
      const r = (
        await tx
          .insert(reservations)
          .values({
            storyId: story.id,
            matchId: match.id,
            userId: user.id,
            state: 'running',
            expiresAt: new Date(now.getTime() + RESERVATION_IDLE_MS),
            lastSeenAt: now,
            createdAt: now,
          })
          .returning()
      )[0]!;
      await tx.insert(drafts).values({
        userId: user.id,
        matchId: match.id,
        roundId: round.id,
        kind: 'continuation',
        reservationId: r.id,
        storyId: story.id,
        body,
        updatedAt: now,
      });
      return r.id;
    });
    publishOverview(ctx, match.id);
    return { reservationId: id };
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict('story_taken');
    throw err;
  }
}

export async function reservationView(ctx: AppContext, user: User, reservationId: string): Promise<ReservationView> {
  const r = await loadOwnReservation(ctx.db, reservationId, user.id);
  const story = (await ctx.db.select().from(stories).where(eq(stories.id, r.storyId)).limit(1))[0];
  if (!story) throw notFound('story_not_found');
  const { group } = await matchForMember(ctx.db, r.matchId, user.id);
  const names = await nicknames(ctx.db, group.id, user.locale);
  const round = (await ctx.db.select().from(rounds).where(eq(rounds.id, story.roundId)).limit(1))[0]!;

  const contribs = await ctx.db
    .select()
    .from(contributions)
    .where(eq(contributions.storyId, story.id))
    .orderBy(asc(contributions.seq));
  const pendingC = r.pendingContributionId ? contribs.find((c) => c.id === r.pendingContributionId) : undefined;
  // The story is locked while I hold the reservation, so the fold is simply the
  // last final contribution that is not my own pending one.
  const finals = contribs.filter((c) => c.status === 'final' && c.id !== r.pendingContributionId && c.createdAt <= r.createdAt);
  const foldSource = finals[finals.length - 1];
  const finalBefore = finals.length;
  const draft = await continuationDraft(ctx.db, r.id);
  const now = ctx.clock.now();

  // After an ending without sending: the kept text, and whether the story is free again.
  let keptDraft: ReservationView['keptDraft'] = null;
  let canContinue = false;
  if (r.state === 'ended' && r.endReason !== 'sent' && r.endReason !== 'auto_sent') {
    const kept = (
      await ctx.db
        .select()
        .from(drafts)
        .where(and(eq(drafts.reservationId, r.id), eq(drafts.kind, 'saved'), eq(drafts.userId, user.id)))
        .limit(1)
    )[0];
    if (kept) keptDraft = { id: kept.id, body: kept.body };
    canContinue = await couldReserve(ctx.db, story, user.id);
  }

  return {
    serverNow: now.toISOString(),
    id: r.id,
    matchId: r.matchId,
    storyId: r.storyId,
    creature: creatureOf(story),
    starterNickname: names.get(story.starterId),
    contributionNumber: finalBefore + 1,
    fold: foldSource?.fold ?? '',
    state: r.state,
    expiresAt: r.expiresAt?.toISOString() ?? null,
    pausedRemainingMs: r.pausedRemainingMs,
    endReason: r.endReason,
    draft: draft
      ? { body: draft.body, revision: draft.revision, updatedAt: draft.updatedAt.toISOString() }
      : { body: pendingC?.body ?? '', revision: 0, updatedAt: r.createdAt.toISOString() },
    roundStatus: round.status,
    graceUntil: round.graceUntil?.toISOString() ?? null,
    keptDraft,
    canContinue,
  };
}

/** Whether the user could reserve the story right now (same checks as reserve()). */
async function couldReserve(db: DbOrTx, story: typeof stories.$inferSelect, userId: string): Promise<boolean> {
  const round = await currentRound(db, story.matchId);
  if (!round || round.status !== 'open' || story.roundId !== round.id) return false;
  const active = await db
    .select({ id: reservations.id, storyId: reservations.storyId })
    .from(reservations)
    .where(and(eq(reservations.matchId, story.matchId), isNull(reservations.endedAt)));
  if (active.some((a) => a.storyId === story.id)) return false;
  const pending = await db
    .select({ id: contributions.id })
    .from(contributions)
    .where(and(eq(contributions.storyId, story.id), eq(contributions.status, 'undo_window')));
  if (pending.length) return false;
  const mine = await db
    .select({ id: reservations.id })
    .from(reservations)
    .where(and(eq(reservations.userId, userId), eq(reservations.matchId, story.matchId), isNull(reservations.endedAt)));
  if (mine.length) return false;
  const last = await lastFinalContribution(db, story.id);
  return !!last && last.authorId !== userId;
}

function isEditable(r: Reservation): boolean {
  return r.state === 'running' || r.state === 'paused';
}

/**
 * Whether an expired timer may send the draft (ADR 0009): only if the writer
 * was warned by push or could see the countdown in the open editor. Otherwise
 * the story is returned and the text kept in "My drafts".
 */
export function maySendAutomatically(r: Reservation, now: Date): boolean {
  if (r.warnedAt) return true;
  return now.getTime() - r.lastSeenAt.getTime() <= HEARTBEAT_TIMEOUT_MS;
}

export async function saveReservationDraft(
  ctx: AppContext,
  user: User,
  reservationId: string,
  input: { body: string; pushCapable?: boolean },
): Promise<SaveDraftResponse> {
  const now = ctx.clock.now();
  const result = await ctx.db.transaction(async (tx) => {
    const r = await loadOwnReservation(tx, reservationId, user.id);
    if (!isEditable(r)) throw conflict('reservation_ended', { state: r.state, endReason: r.endReason });
    const draft = await continuationDraft(tx, r.id);
    if (!draft) throw conflict('reservation_ended');
    const changed = draft.body !== input.body;
    const updatedDraft = (
      await tx
        .update(drafts)
        .set({ body: input.body, revision: sql`${drafts.revision} + 1`, updatedAt: now })
        .where(eq(drafts.id, draft.id))
        .returning()
    )[0]!;
    // Every input restarts the timer; input while paused resumes it.
    const resume = r.state === 'running' || changed;
    const updated = (
      await tx
        .update(reservations)
        .set({
          lastSeenAt: now,
          ...(input.pushCapable !== undefined ? { pushCapable: input.pushCapable } : {}),
          ...(resume
            ? {
                state: 'running' as const,
                expiresAt: new Date(now.getTime() + RESERVATION_IDLE_MS),
                pausedRemainingMs: null,
                warnedAt: null,
              }
            : {}),
        })
        .where(eq(reservations.id, r.id))
        .returning()
    )[0]!;
    return { draft: updatedDraft, r: updated, stateChanged: updated.state !== r.state };
  });
  if (result.stateChanged) publishOverview(ctx, result.r.matchId);
  return {
    revision: result.draft.revision,
    updatedAt: result.draft.updatedAt.toISOString(),
    serverNow: now.toISOString(),
    state: result.r.state,
    expiresAt: result.r.expiresAt?.toISOString() ?? null,
  };
}

/**
 * The open editor reports that it is visible (every 20 s) or that it is being
 * hidden. The timer keeps running either way; this only decides whether an
 * expiry may send the draft (see maySendAutomatically).
 */
export async function heartbeat(
  ctx: AppContext,
  user: User,
  reservationId: string,
  pushCapable: boolean,
  visible: boolean,
) {
  const r = await loadOwnReservation(ctx.db, reservationId, user.id);
  const now = ctx.clock.now();
  // Hidden: mark the editor as unseen at once instead of waiting for the timeout.
  const lastSeenAt = visible ? now : new Date(now.getTime() - HEARTBEAT_TIMEOUT_MS - 1);
  await ctx.db.update(reservations).set({ lastSeenAt, pushCapable }).where(eq(reservations.id, r.id));
  return { state: r.state, serverNow: now.toISOString() };
}

export async function pauseReservation(ctx: AppContext, user: User, reservationId: string) {
  const now = ctx.clock.now();
  const r = await loadOwnReservation(ctx.db, reservationId, user.id);
  if (r.state !== 'running') return { state: r.state };
  const remaining = Math.max(0, (r.expiresAt?.getTime() ?? now.getTime()) - now.getTime());
  const updated = await ctx.db
    .update(reservations)
    .set({ state: 'paused', expiresAt: null, pausedRemainingMs: remaining, lastSeenAt: now })
    .where(and(eq(reservations.id, r.id), eq(reservations.state, 'running')))
    .returning();
  if (updated.length) {
    const story = (await ctx.db.select().from(stories).where(eq(stories.id, r.storyId)))[0];
    await addActivity(ctx.db, {
      matchId: r.matchId,
      roundId: story?.roundId,
      type: 'story_paused',
      actorId: user.id,
      storyId: r.storyId,
      at: now,
    });
  }
  publishOverview(ctx, r.matchId);
  return { state: updated[0]?.state ?? r.state };
}

export async function resumeReservation(ctx: AppContext, user: User, reservationId: string) {
  const now = ctx.clock.now();
  const r = await loadOwnReservation(ctx.db, reservationId, user.id);
  if (r.state !== 'paused') return { state: r.state };
  const remaining = Math.max(60_000, r.pausedRemainingMs ?? RESERVATION_IDLE_MS);
  await ctx.db
    .update(reservations)
    .set({
      state: 'running',
      expiresAt: new Date(now.getTime() + remaining),
      pausedRemainingMs: null,
      warnedAt: null,
      lastSeenAt: now,
    })
    .where(eq(reservations.id, r.id));
  publishOverview(ctx, r.matchId);
  return { state: 'running' as const };
}

/**
 * Ends a reservation and keeps a non-empty draft in "My drafts". The kept draft
 * stays linked to the reservation so the ended view can offer to pick it up.
 */
export async function endReservation(
  db: DbOrTx,
  r: Reservation,
  reason: 'returned' | 'auto_returned' | 'released',
  now: Date,
): Promise<boolean> {
  const ended = await db
    .update(reservations)
    .set({ state: 'ended', endReason: reason, endedAt: now, expiresAt: null })
    .where(and(eq(reservations.id, r.id), isNull(reservations.endedAt)))
    .returning();
  if (!ended.length) return false;
  const draft = await continuationDraft(db, r.id);
  if (draft) {
    if (draft.body.trim()) {
      await db.update(drafts).set({ kind: 'saved', updatedAt: now }).where(eq(drafts.id, draft.id));
    } else {
      await db.delete(drafts).where(eq(drafts.id, draft.id));
    }
  }
  return true;
}

export async function returnStory(ctx: AppContext, user: User, reservationId: string) {
  const r = await loadOwnReservation(ctx.db, reservationId, user.id);
  if (!isEditable(r)) throw conflict('reservation_ended');
  await ctx.db.transaction((tx) => endReservation(tx, r, 'returned', ctx.clock.now()));
  publishOverview(ctx, r.matchId);
  return { ok: true };
}

/**
 * Creates the contribution for a reservation.
 * Contributions are final at once.
 * @param automatic true for timer expiry, end of grace and the push action (stored for display).
 */
export async function createContributionForReservation(
  db: DbOrTx,
  r: Reservation,
  body: string,
  fold: string,
  now: Date,
  automatic: boolean,
) {
  const seq = await nextSeq(db, r.storyId);
  const c = (
    await db
      .insert(contributions)
      .values({
        storyId: r.storyId,
        seq,
        authorId: r.userId,
        body,
        fold,
        status: 'final',
        automatic,
        createdAt: now,
        finalAt: now,
      })
      .returning()
  )[0]!;
  return c;
}

/** Final steps once a contribution of a reservation is final. */
export async function completeReservation(
  db: DbOrTx,
  r: Reservation,
  reason: 'sent' | 'auto_sent',
  now: Date,
  storyRoundId: string | null,
) {
  await db
    .update(reservations)
    .set({ state: 'ended', endReason: reason, endedAt: now, expiresAt: null })
    .where(and(eq(reservations.id, r.id), isNull(reservations.endedAt)));
  await db.delete(drafts).where(and(eq(drafts.reservationId, r.id), eq(drafts.kind, 'continuation')));
  await addActivity(db, {
    matchId: r.matchId,
    roundId: storyRoundId,
    type: 'contribution_added',
    actorId: r.userId,
    storyId: r.storyId,
    at: now,
  });
}

export async function submitContribution(
  ctx: AppContext,
  user: User,
  reservationId: string,
  input: { body: string; fold: string },
): Promise<SubmitResponse> {
  const body = checkBody(input.body);
  const fold = checkFold(body, input.fold);
  const now = ctx.clock.now();
  const result = await ctx.db.transaction(async (tx) => {
    const r = await loadOwnReservation(tx, reservationId, user.id);
    if (!isEditable(r)) throw conflict('reservation_ended', { state: r.state, endReason: r.endReason });
    await requirePlayableRound(tx, r.matchId, true);
    const c = await createContributionForReservation(tx, r, body, fold, now, false);
    const story = (await tx.select().from(stories).where(eq(stories.id, r.storyId)))[0];
    await completeReservation(tx, r, 'sent', now, story?.roundId ?? null);
    return { c, r };
  });
  publishOverview(ctx, result.r.matchId);
  return { contributionId: result.c.id, fold, serverNow: now.toISOString() };
}

/** Push action "Send": sends the saved draft at once (or returns the story if it is empty). */
export async function sendSavedDraft(ctx: AppContext, user: User, reservationId: string) {
  const now = ctx.clock.now();
  const outcome = await ctx.db.transaction(async (tx) => {
    const r = await loadOwnReservation(tx, reservationId, user.id);
    if (!isEditable(r)) return 'ended' as const;
    const draft = await continuationDraft(tx, r.id);
    const body = normalizeBody(draft?.body ?? '');
    if (!body || validateBody(body)) {
      await endReservation(tx, r, 'returned', now);
      return 'returned' as const;
    }
    await createContributionForReservation(tx, r, body, computeFold(body).text, now, true);
    const story = (await tx.select().from(stories).where(eq(stories.id, r.storyId)))[0];
    await completeReservation(tx, r, 'sent', now, story?.roundId ?? null);
    return 'sent' as const;
  });
  const r = await loadOwnReservation(ctx.db, reservationId, user.id);
  publishOverview(ctx, r.matchId);
  return { outcome };
}

// ---------------------------------------------------------------- saved drafts ("Meine Entwürfe")

export async function savedDrafts(ctx: AppContext, user: User, matchId: string): Promise<SavedDraft[]> {
  const { group } = await matchForMember(ctx.db, matchId, user.id);
  const names = await nicknames(ctx.db, group.id, user.locale);
  const rows = await ctx.db
    .select({ draft: drafts, starterId: stories.starterId, storyId: stories.id, creature: stories.creature })
    .from(drafts)
    .leftJoin(stories, eq(stories.id, drafts.storyId))
    .where(and(eq(drafts.userId, user.id), eq(drafts.matchId, matchId), eq(drafts.kind, 'saved')))
    .orderBy(desc(drafts.updatedAt));
  return rows.map(({ draft, starterId, storyId, creature }) => ({
    id: draft.id,
    creature: storyId ? creatureOf({ id: storyId, creature }) : null,
    body: draft.body,
    updatedAt: draft.updatedAt.toISOString(),
    storyStarterNickname: starterId ? names.get(starterId) : null,
  }));
}

export async function deleteSavedDraft(ctx: AppContext, user: User, draftId: string) {
  if (!isUuid(draftId)) throw notFound();
  await ctx.db.delete(drafts).where(and(eq(drafts.id, draftId), eq(drafts.userId, user.id), eq(drafts.kind, 'saved')));
  return { ok: true };
}

/** Stores text that only existed on a device (e.g. typed offline) as a saved draft. */
export async function createSavedDraft(ctx: AppContext, user: User, matchId: string, body: string) {
  await matchForMember(ctx.db, matchId, user.id);
  const text = body.trim();
  if (!text) return { ok: true };
  await ctx.db.insert(drafts).values({ userId: user.id, matchId, kind: 'saved', body: text, updatedAt: ctx.clock.now() });
  return { ok: true };
}

/** Helper for tests and the sweeper. */
export async function storiesInRound(db: DbOrTx, roundId: string) {
  return db.select().from(stories).where(eq(stories.roundId, roundId));
}

