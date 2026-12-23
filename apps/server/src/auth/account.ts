/**
 * Account deletion and data export (ADR 0015).
 *
 * Deleting an account anonymizes it: contributions in stories stay, because
 * others built on them, and are shown as written by a "former member".
 * Everything else that belongs to the person is removed.
 */
import { and, eq, inArray, isNull, ne } from 'drizzle-orm';
import type { AppContext } from '../context.js';
import {
  comments,
  contributions,
  drafts,
  groups,
  identities,
  loginTokens,
  matches,
  memberships,
  notificationLog,
  pushSubscriptions,
  reactions,
  reservations,
  sessions,
  stories,
  users,
} from '../db/schema.js';
import { publishOverview } from '../game/common.js';
import { completeReservation, endReservation } from '../game/writing.js';

export async function deleteAccount(ctx: AppContext, userId: string): Promise<void> {
  const now = ctx.clock.now();
  const touched = await ctx.db.transaction(async (tx) => {
    const user = (await tx.select().from(users).where(eq(users.id, userId)))[0];
    if (!user || user.deletedAt) return [];
    const touchedMatches = new Set<string>();

    // 1. Open reservations: a sent text in its undo window counts as sent,
    //    everything else is returned so the story is free again.
    const open = await tx
      .select()
      .from(reservations)
      .where(and(eq(reservations.userId, userId), isNull(reservations.endedAt)));
    for (const r of open) {
      touchedMatches.add(r.matchId);
      if (r.state === 'submitted' && r.pendingContributionId) {
        await tx
          .update(contributions)
          .set({ status: 'final', finalAt: now })
          .where(eq(contributions.id, r.pendingContributionId));
        const story = (await tx.select({ roundId: stories.roundId }).from(stories).where(eq(stories.id, r.storyId)))[0];
        await completeReservation(tx, r, 'sent', now, story?.roundId ?? null);
      } else {
        await endReservation(tx, r, 'returned', now);
      }
    }

    // 2. Own story beginnings still in their undo window become final.
    await tx
      .update(contributions)
      .set({ status: 'final', finalAt: now })
      .where(and(eq(contributions.authorId, userId), eq(contributions.status, 'undo_window')));

    // 3. Groups: leave every group. A group without other members is removed
    //    completely; otherwise the game master role passes on if needed.
    const mine = await tx.select().from(memberships).where(eq(memberships.userId, userId));
    for (const m of mine) {
      const others = await tx
        .select()
        .from(memberships)
        .where(and(eq(memberships.groupId, m.groupId), ne(memberships.userId, userId)))
        .orderBy(memberships.joinedAt);
      if (others.length === 0) {
        await tx.delete(groups).where(eq(groups.id, m.groupId));
        continue;
      }
      const groupMatches = await tx.select({ id: matches.id }).from(matches).where(eq(matches.groupId, m.groupId));
      for (const gm of groupMatches) touchedMatches.add(gm.id);
      if (m.role === 'game_master' && !others.some((o) => o.role === 'game_master')) {
        await tx.update(memberships).set({ role: 'game_master' }).where(eq(memberships.id, others[0]!.id));
      }
      await tx.delete(memberships).where(eq(memberships.id, m.id));
    }

    // 4. Personal data that is not part of a story.
    await tx.delete(comments).where(eq(comments.userId, userId));
    await tx.delete(reactions).where(eq(reactions.userId, userId));
    await tx.delete(drafts).where(eq(drafts.userId, userId));
    await tx.delete(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
    await tx.delete(notificationLog).where(eq(notificationLog.userId, userId));
    const identityEmails = await tx.select({ email: identities.email }).from(identities).where(eq(identities.userId, userId));
    const emails = [user.email, ...identityEmails.map((i) => i.email)].filter((e): e is string => !!e);
    if (emails.length) await tx.delete(loginTokens).where(inArray(loginTokens.email, emails));
    await tx.delete(identities).where(eq(identities.userId, userId));
    await tx.delete(sessions).where(eq(sessions.userId, userId));

    // 5. Keep an anonymous placeholder row for the authorship of contributions.
    await tx.update(users).set({ displayName: '', email: null, deletedAt: now }).where(eq(users.id, userId));
    return [...touchedMatches];
  });
  // Matches of removed groups are gone; publishing to them is a no-op.
  for (const matchId of touched) publishOverview(ctx, matchId);
  ctx.log.info('Account deleted');
}

/** Everything stored about a person, as JSON (GDPR Art. 15 and 20). */
export async function exportAccount(ctx: AppContext, userId: string) {
  const user = (await ctx.db.select().from(users).where(eq(users.id, userId)))[0]!;
  const logins = await ctx.db
    .select({ provider: identities.provider, email: identities.email, createdAt: identities.createdAt })
    .from(identities)
    .where(eq(identities.userId, userId));
  const groupRows = await ctx.db
    .select({
      group: groups.name,
      nickname: memberships.nickname,
      role: memberships.role,
      joinedAt: memberships.joinedAt,
      notifyPrefs: memberships.notifyPrefs,
    })
    .from(memberships)
    .innerJoin(groups, eq(groups.id, memberships.groupId))
    .where(eq(memberships.userId, userId));
  // Only the person's own texts; other people's contributions are not theirs to export.
  const own = await ctx.db
    .select({
      match: matches.name,
      storyId: stories.id,
      seq: contributions.seq,
      body: contributions.body,
      automatic: contributions.automatic,
      createdAt: contributions.createdAt,
    })
    .from(contributions)
    .innerJoin(stories, eq(stories.id, contributions.storyId))
    .innerJoin(matches, eq(matches.id, stories.matchId))
    .where(eq(contributions.authorId, userId))
    .orderBy(contributions.createdAt);
  const commentRows = await ctx.db
    .select({ storyId: comments.storyId, body: comments.body, createdAt: comments.createdAt })
    .from(comments)
    .where(eq(comments.userId, userId));
  const reactionRows = await ctx.db
    .select({ storyId: reactions.storyId, emoji: reactions.emoji, createdAt: reactions.createdAt })
    .from(reactions)
    .where(eq(reactions.userId, userId));
  const draftRows = await ctx.db
    .select({ kind: drafts.kind, body: drafts.body, updatedAt: drafts.updatedAt })
    .from(drafts)
    .where(eq(drafts.userId, userId));
  const devices = await ctx.db
    .select({ createdAt: pushSubscriptions.createdAt })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId));
  return {
    exportedAt: ctx.clock.now().toISOString(),
    account: { displayName: user.displayName, email: user.email, locale: user.locale, createdAt: user.createdAt },
    logins,
    groups: groupRows,
    contributions: own,
    comments: commentRows,
    reactions: reactionRows,
    drafts: draftRows,
    pushDevices: devices,
  };
}
