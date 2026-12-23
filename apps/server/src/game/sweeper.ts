/**
 * The sweeper processes everything that is due (ADR 0006): undo windows,
 * reservation warnings and expiry, the reveal
 * with grace period, round rollover and reminders. Every step is idempotent.
 */
import { and, eq, inArray, isNotNull, isNull, lte, ne, sql } from 'drizzle-orm';
import {
  RESERVATION_WARNING_MS,
  REVEAL_GRACE_MS,
  computeFold,
  normalizeBody,
  validateBody,
} from '@cadavre/domain';
import { type IsoWeekday, localDateAndHour, nextDailyReveal, nextWeeklyReveal } from '@cadavre/domain/schedule';
import type { AppContext } from '../context.js';
import type { DbOrTx } from '../db/client.js';
import { contributions, drafts, matches, memberships, reservations, rounds, stories } from '../db/schema.js';
import type { NotificationIntent } from '../notify/hub.js';
import {
  type Reservation,
  type Round,
  addActivity,
  formerMember,
  memberUserIds,
  publishOverview,
} from './common.js';
import {
  rankedFor,
  completeReservation,
  createContributionForReservation,
  endReservation,
  maySendAutomatically,
} from './writing.js';

interface SweepResult {
  notifications: NotificationIntent[];
  touchedMatches: Set<string>;
  revealedRounds: { matchId: string; roundId: string }[];
}

function newResult(): SweepResult {
  return { notifications: [], touchedMatches: new Set(), revealedRounds: [] };
}

async function storyRound(db: DbOrTx, storyId: string) {
  return (await db.select({ roundId: stories.roundId, starterId: stories.starterId }).from(stories).where(eq(stories.id, storyId)))[0];
}

/**
 * Sends the draft of a reservation automatically, or returns the story when the
 * draft is empty or the writer could neither see the countdown nor be warned
 * (the text is then kept in "My drafts").
 */
async function autoSendOrReturn(db: DbOrTx, r: Reservation, now: Date): Promise<'auto_sent' | 'auto_returned' | null> {
  const draft = (
    await db
      .select()
      .from(drafts)
      .where(and(eq(drafts.reservationId, r.id), eq(drafts.kind, 'continuation')))
      .limit(1)
  )[0];
  const body = normalizeBody(draft?.body ?? '');
  if (!body || validateBody(body) || !maySendAutomatically(r, now)) {
    return (await endReservation(db, r, 'auto_returned', now)) ? 'auto_returned' : null;
  }
  // Claim the reservation first so a concurrent request cannot send twice.
  const claimed = await db
    .update(reservations)
    .set({ state: 'submitted' })
    .where(and(eq(reservations.id, r.id), eq(reservations.state, r.state), isNull(reservations.endedAt)))
    .returning();
  if (!claimed.length) return null;
  await createContributionForReservation(db, r, body, computeFold(body).text, now, true);
  const sr = await storyRound(db, r.storyId);
  await completeReservation(db, r, 'auto_sent', now, sr?.roundId ?? null);
  return 'auto_sent';
}

/**
 * Finalizes contributions whose undo window has passed. New contributions are
 * final at once (D-33); this only finishes rows written before that change.
 */
async function finalizeContributions(ctx: AppContext, now: Date, out: SweepResult) {
  const due = await ctx.db
    .select()
    .from(contributions)
    .where(and(eq(contributions.status, 'undo_window'), lte(contributions.finalAt, now)));
  for (const c of due) {
    await ctx.db.transaction(async (tx) => {
      const updated = await tx
        .update(contributions)
        .set({ status: 'final', finalAt: now })
        .where(and(eq(contributions.id, c.id), eq(contributions.status, 'undo_window')))
        .returning();
      if (!updated.length) return;
      const story = (await tx.select().from(stories).where(eq(stories.id, c.storyId)))[0]!;
      out.touchedMatches.add(story.matchId);
      if (c.seq === 1 && c.authorId === story.starterId) {
        await addActivity(tx, {
          matchId: story.matchId,
          roundId: story.roundId,
          type: 'story_started',
          actorId: c.authorId,
          storyId: story.id,
          at: now,
        });
        return;
      }
      const r = (
        await tx
          .select()
          .from(reservations)
          .where(and(eq(reservations.pendingContributionId, c.id), isNull(reservations.endedAt)))
      )[0];
      if (r) await completeReservation(tx, r, 'sent', now, story.roundId);
    });
  }
}

async function processReservations(ctx: AppContext, now: Date, out: SweepResult) {
  // Warning 5 minutes before expiry (only if push can reach the writer).
  const warn = await ctx.db
    .select()
    .from(reservations)
    .where(
      and(
        eq(reservations.state, 'running'),
        eq(reservations.pushCapable, true),
        isNull(reservations.warnedAt),
        lte(reservations.expiresAt, new Date(now.getTime() + RESERVATION_WARNING_MS)),
      ),
    );
  for (const r of warn) {
    const updated = await ctx.db
      .update(reservations)
      .set({ warnedAt: now })
      .where(and(eq(reservations.id, r.id), isNull(reservations.warnedAt)))
      .returning();
    if (!updated.length) continue;
    const info = await starterNickname(ctx.db, r);
    out.notifications.push({
      type: 'reservation_warning',
      userIds: [r.userId],
      matchId: r.matchId,
      ref: `${r.id}:${r.expiresAt?.getTime()}`,
      path: `/m/${r.matchId}/write/${r.id}`,
      params: { starterNickname: info },
      reservationId: r.id,
    });
  }

  // Expiry: send the draft, or return the story (empty draft or writer away without warning).
  const expired = await ctx.db
    .select()
    .from(reservations)
    .where(and(eq(reservations.state, 'running'), lte(reservations.expiresAt, now)));
  for (const r of expired) {
    const outcome = await ctx.db.transaction((tx) => autoSendOrReturn(tx, r, now));
    if (!outcome) continue;
    out.touchedMatches.add(r.matchId);
    if (outcome === 'auto_sent' && r.pushCapable) {
      out.notifications.push({
        type: 'auto_sent',
        userIds: [r.userId],
        matchId: r.matchId,
        ref: r.id,
        path: `/m/${r.matchId}`,
        params: { starterNickname: await starterNickname(ctx.db, r) },
      });
    }
  }

  // Paused reminder, at most once a day.
  const paused = await ctx.db
    .select({ r: reservations, tz: matches.timeZone })
    .from(reservations)
    .innerJoin(matches, eq(matches.id, reservations.matchId))
    .where(
      and(
        eq(reservations.state, 'paused'),
        lte(reservations.lastSeenAt, new Date(now.getTime() - 3 * 3600_000)),
      ),
    );
  for (const { r, tz } of paused) {
    const { date, hour } = localDateAndHour(now, tz);
    if (hour < 10 || hour >= 20 || r.pausedReminderOn === date) continue;
    await ctx.db.update(reservations).set({ pausedReminderOn: date }).where(eq(reservations.id, r.id));
    out.notifications.push({
      type: 'paused_reminder',
      userIds: [r.userId],
      matchId: r.matchId,
      ref: `${r.id}:${date}`,
      path: `/m/${r.matchId}/write/${r.id}`,
      params: { starterNickname: await starterNickname(ctx.db, r) },
    });
  }
}

async function starterNickname(db: DbOrTx, r: Reservation): Promise<string> {
  const row = (
    await db
      .select({ nickname: memberships.nickname, language: matches.language })
      .from(stories)
      .innerJoin(matches, eq(matches.id, stories.matchId))
      .leftJoin(memberships, and(eq(memberships.groupId, matches.groupId), eq(memberships.userId, stories.starterId)))
      .where(eq(stories.id, r.storyId))
  )[0];
  return row?.nickname ?? formerMember(row?.language ?? 'de');
}

// ---------------------------------------------------------------- reveal

async function processRounds(ctx: AppContext, now: Date, out: SweepResult) {
  const due = await ctx.db
    .select()
    .from(rounds)
    .where(and(eq(rounds.status, 'open'), lte(rounds.revealAt, now)));
  for (const round of due) {
    const storyIds = (await ctx.db.select({ id: stories.id }).from(stories).where(eq(stories.roundId, round.id))).map((s) => s.id);
    const writing = storyIds.length
      ? await ctx.db
          .select({ id: reservations.id })
          .from(reservations)
          .where(
            and(
              inArray(reservations.storyId, storyIds),
              isNull(reservations.endedAt),
              inArray(reservations.state, ['running']),
            ),
          )
      : [];
    if (writing.length > 0) {
      const updated = await ctx.db
        .update(rounds)
        .set({ status: 'grace', graceUntil: new Date(round.revealAt.getTime() + REVEAL_GRACE_MS) })
        .where(and(eq(rounds.id, round.id), eq(rounds.status, 'open')))
        .returning();
      if (updated.length) out.touchedMatches.add(round.matchId);
    } else {
      await revealRound(ctx, round, now, out);
    }
  }

  const graceOver = await ctx.db
    .select()
    .from(rounds)
    .where(and(eq(rounds.status, 'grace'), lte(rounds.graceUntil, now)));
  for (const round of graceOver) await revealRound(ctx, round, now, out);

  // While in grace: reveal early once nobody is writing anymore.
  const inGrace = await ctx.db.select().from(rounds).where(eq(rounds.status, 'grace'));
  for (const round of inGrace) {
    const storyIds = (await ctx.db.select({ id: stories.id }).from(stories).where(eq(stories.roundId, round.id))).map((s) => s.id);
    const active = storyIds.length
      ? await ctx.db
          .select({ id: reservations.id })
          .from(reservations)
          .where(
            and(
              inArray(reservations.storyId, storyIds),
              isNull(reservations.endedAt),
              inArray(reservations.state, ['running', 'submitted']),
            ),
          )
      : [];
    if (active.length === 0) await revealRound(ctx, round, now, out);
  }
}

export async function revealRound(ctx: AppContext, round: Round, now: Date, out: SweepResult): Promise<void> {
  const match = (await ctx.db.select().from(matches).where(eq(matches.id, round.matchId)))[0];
  if (!match) return;

  const result = await ctx.db.transaction(async (tx) => {
    const claimed = await tx
      .update(rounds)
      .set({ status: 'revealed', revealedAt: now })
      .where(and(eq(rounds.id, round.id), ne(rounds.status, 'revealed')))
      .returning();
    if (!claimed.length) return null;

    const roundStories = await tx.select().from(stories).where(eq(stories.roundId, round.id));
    const storyIds = roundStories.map((s) => s.id);

    // 1. Active reservations: send running drafts, release paused ones.
    const active = storyIds.length
      ? await tx
          .select()
          .from(reservations)
          .where(and(inArray(reservations.storyId, storyIds), isNull(reservations.endedAt)))
      : [];
    for (const r of active) {
      if (r.state === 'submitted' && r.pendingContributionId) {
        await tx
          .update(contributions)
          .set({ status: 'final', finalAt: now })
          .where(eq(contributions.id, r.pendingContributionId));
        await completeReservation(tx, r, 'sent', now, round.id);
      } else if (r.state === 'running') {
        await autoSendOrReturn(tx, r, now);
      } else {
        await endReservation(tx, r, 'released', now);
        await tx.update(stories).set({ endedEarly: true }).where(eq(stories.id, r.storyId));
      }
    }

    // 2. Own stories still in their undo window become final.
    if (storyIds.length) {
      await tx
        .update(contributions)
        .set({ status: 'final', finalAt: now })
        .where(and(inArray(contributions.storyId, storyIds), eq(contributions.status, 'undo_window')));
    }

    // 3. Next round (weekly or daily) or end of the match (one-off, or ended early by the game master).
    let nextRound: Round | null = null;
    const after = new Date(Math.max(now.getTime(), round.revealAt.getTime()));
    const revealAt = match.endRequestedAt
      ? null
      : match.rhythm === 'weekly' && match.weekday
        ? nextWeeklyReveal(match.weekday as IsoWeekday, match.time, match.timeZone, after, 60 * 60_000)
        : match.rhythm === 'daily'
          ? nextDailyReveal(match.time, match.timeZone, after, 60 * 60_000)
          : null;
    if (revealAt) {
      nextRound = (
        await tx
          .insert(rounds)
          .values({ matchId: match.id, number: round.number + 1, startsAt: now, revealAt })
          .onConflictDoNothing()
          .returning()
      )[0] ?? null;
    } else {
      await tx.update(matches).set({ status: 'finished' }).where(eq(matches.id, match.id));
    }

    // 4. Carry over stories that only have their beginning (recurring matches only).
    let carried = 0;
    if (nextRound) {
      const counts = storyIds.length
        ? await tx
            .select({ storyId: contributions.storyId, n: sql<number>`count(*)` })
            .from(contributions)
            .where(inArray(contributions.storyId, storyIds))
            .groupBy(contributions.storyId)
        : [];
      const single = counts.filter((c) => Number(c.n) === 1).map((c) => c.storyId);
      if (single.length) {
        await tx
          .update(stories)
          .set({ roundId: nextRound.id, carriedOver: true, endedEarly: false })
          .where(inArray(stories.id, single));
        carried = single.length;
      }
      await tx
        .update(drafts)
        .set({ roundId: nextRound.id })
        .where(and(eq(drafts.roundId, round.id), eq(drafts.kind, 'own_story')));
    } else {
      await tx
        .update(drafts)
        .set({ kind: 'saved', roundId: null })
        .where(and(eq(drafts.roundId, round.id), eq(drafts.kind, 'own_story'), sql`length(trim(${drafts.body})) > 0`));
      await tx.delete(drafts).where(and(eq(drafts.roundId, round.id), eq(drafts.kind, 'own_story')));
    }

    const revealedCount = roundStories.length - carried;
    await addActivity(tx, {
      matchId: match.id,
      roundId: round.id,
      type: 'round_revealed',
      data: { number: round.number, count: revealedCount },
      at: now,
    });
    if (carried) {
      await addActivity(tx, {
        matchId: match.id,
        roundId: nextRound!.id,
        type: 'stories_carried_over',
        data: { count: carried },
        at: new Date(now.getTime() + 1),
      });
    }
    if (nextRound) {
      await addActivity(tx, {
        matchId: match.id,
        roundId: nextRound.id,
        type: 'round_started',
        data: { number: nextRound.number },
        at: new Date(now.getTime() + 2),
      });
    }
    return { revealedCount, nextRound };
  });
  if (!result) return;

  out.touchedMatches.add(match.id);
  out.revealedRounds.push({ matchId: match.id, roundId: round.id });
  const members = await memberUserIds(ctx.db, match.groupId);
  if (result.revealedCount > 0) {
    out.notifications.push({
      type: 'reveal',
      userIds: members,
      matchId: match.id,
      ref: round.id,
      path: `/m/${match.id}/r/${round.id}`,
      params: { matchName: match.name, storyCount: result.revealedCount },
    });
  } else if (result.nextRound) {
    out.notifications.push({
      type: 'new_round',
      userIds: members,
      matchId: match.id,
      ref: result.nextRound.id,
      path: `/m/${match.id}`,
      params: { matchName: match.name, roundNumber: result.nextRound.number },
    });
  }
}

// ---------------------------------------------------------------- reminders

async function processReminders(ctx: AppContext, now: Date, out: SweepResult) {
  // "Stories are waiting for you", at most once a day, during the day.
  const open = await ctx.db
    .select({ round: rounds, match: matches })
    .from(rounds)
    .innerJoin(matches, eq(matches.id, rounds.matchId))
    .where(eq(rounds.status, 'open'));
  for (const { round, match } of open) {
    const { date, hour } = localDateAndHour(now, match.timeZone);
    if (hour < 10 || hour >= 20) continue;
    const starters = await ctx.db
      .select({ starterId: stories.starterId })
      .from(stories)
      .where(eq(stories.roundId, round.id));
    const busy = await ctx.db
      .select({ userId: reservations.userId })
      .from(reservations)
      .where(and(eq(reservations.matchId, match.id), isNull(reservations.endedAt)));
    const recent = await ctx.db
      .select({ authorId: contributions.authorId })
      .from(contributions)
      .innerJoin(stories, eq(stories.id, contributions.storyId))
      .where(and(eq(stories.matchId, match.id), isNotNull(contributions.createdAt), sql`${contributions.createdAt} > ${new Date(now.getTime() - 6 * 3600_000)}`));
    for (const { starterId } of starters) {
      if (busy.some((b) => b.userId === starterId)) continue;
      if (recent.some((r) => r.authorId === starterId)) continue;
      const ranked = await rankedFor(ctx.db, round.id, starterId);
      if (!ranked.ranked.length) continue;
      out.notifications.push({
        type: 'stories_waiting',
        userIds: [starterId],
        matchId: match.id,
        ref: `${match.id}:${date}`,
        path: `/m/${match.id}`,
        params: { matchName: match.name },
      });
    }
  }
}

// ---------------------------------------------------------------- entry point

let lastReminderRun = 0;

export async function sweep(ctx: AppContext): Promise<SweepResult> {
  const now = ctx.clock.now();
  const out = newResult();
  await finalizeContributions(ctx, now, out);
  await processReservations(ctx, now, out);
  await processRounds(ctx, now, out);
  if (now.getTime() - lastReminderRun >= 60_000 || now.getTime() < lastReminderRun) {
    lastReminderRun = now.getTime();
    await processReminders(ctx, now, out);
  }
  for (const n of out.notifications) {
    try {
      await ctx.notifier.notify(n);
    } catch (err) {
      ctx.log.warn({ err, type: n.type }, 'Notification failed');
    }
  }
  for (const matchId of out.touchedMatches) publishOverview(ctx, matchId);
  for (const r of out.revealedRounds) ctx.bus.publish({ type: 'reveal', matchId: r.matchId, roundId: r.roundId });
  return out;
}

/** Runs the sweeper periodically. Returns a stop function. */
export function startSweeper(ctx: AppContext): () => void {
  let running = false;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await sweep(ctx);
    } catch (err) {
      ctx.log.error({ err }, 'Sweeper failed');
    } finally {
      running = false;
    }
  };
  const timer = setInterval(tick, ctx.config.sweepIntervalMs);
  void tick();
  return () => clearInterval(timer);
}

/** Reset for tests. */
export function resetSweeperState(): void {
  lastReminderRun = 0;
}

