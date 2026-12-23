/**
 * Shared helpers for the game services: access checks, lookups, activity.
 */
import { and, asc, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { toLocale } from '@cadavre/contract';
import type { AppContext } from '../context.js';
import type { DbOrTx } from '../db/client.js';
import {
  activity,
  contributions,
  groups,
  matches,
  memberships,
  reservations,
  rounds,
  stories,
} from '../db/schema.js';
import { forbidden, notFound } from '../http/errors.js';

export type Match = typeof matches.$inferSelect;
export type Group = typeof groups.$inferSelect;
export type Membership = typeof memberships.$inferSelect;
export type Round = typeof rounds.$inferSelect;
export type Story = typeof stories.$inferSelect;
export type Contribution = typeof contributions.$inferSelect;
export type Reservation = typeof reservations.$inferSelect;

export interface MatchAccess {
  match: Match;
  group: Group;
  membership: Membership;
}

/** Loads a match and the user's membership; 404 if missing, 403 if not a member. */
export async function matchForMember(db: DbOrTx, matchId: string, userId: string): Promise<MatchAccess> {
  if (!isUuid(matchId)) throw notFound('match_not_found');
  const rows = await db
    .select({ match: matches, group: groups })
    .from(matches)
    .innerJoin(groups, eq(groups.id, matches.groupId))
    .where(eq(matches.id, matchId))
    .limit(1);
  const row = rows[0];
  if (!row) throw notFound('match_not_found');
  const membership = (
    await db
      .select()
      .from(memberships)
      .where(and(eq(memberships.groupId, row.group.id), eq(memberships.userId, userId)))
      .limit(1)
  )[0];
  if (!membership) throw forbidden('not_a_member');
  return { ...row, membership };
}

export async function isMemberOfMatch(db: DbOrTx, matchId: string, userId: string): Promise<boolean> {
  try {
    await matchForMember(db, matchId, userId);
    return true;
  } catch {
    return false;
  }
}

/** The round that is currently being played (open or in grace), if any. */
export async function currentRound(db: DbOrTx, matchId: string): Promise<Round | null> {
  const rows = await db
    .select()
    .from(rounds)
    .where(and(eq(rounds.matchId, matchId), ne(rounds.status, 'revealed')))
    .orderBy(desc(rounds.number))
    .limit(1);
  return rows[0] ?? null;
}

/** userId → nickname for everyone in the group. */
/** Shown instead of the nickname of someone who deleted their account (ADR 0015). */
export const FORMER_MEMBER: Record<'de' | 'en' | 'fr', string> = {
  de: 'ehemaliges Mitglied',
  en: 'former member',
  fr: 'ancien membre',
};

export function formerMember(locale: string): string {
  return FORMER_MEMBER[toLocale(locale)];
}

export interface NameLookup {
  /** The nickname in the group, or "former member" for people no longer in it. */
  get(userId: string): string;
}

export async function nicknames(db: DbOrTx, groupId: string, locale: string): Promise<NameLookup> {
  const rows = await db
    .select({ userId: memberships.userId, nickname: memberships.nickname })
    .from(memberships)
    .where(eq(memberships.groupId, groupId));
  const map = new Map(rows.map((r) => [r.userId, r.nickname]));
  const fallback = formerMember(locale);
  return { get: (userId) => map.get(userId) ?? fallback };
}

export async function memberUserIds(db: DbOrTx, groupId: string): Promise<string[]> {
  const rows = await db.select({ userId: memberships.userId }).from(memberships).where(eq(memberships.groupId, groupId));
  return rows.map((r) => r.userId);
}

/** Contributions of a set of stories, ordered by sequence. */
export async function contributionsOf(db: DbOrTx, storyIds: string[]): Promise<Contribution[]> {
  if (storyIds.length === 0) return [];
  return db
    .select()
    .from(contributions)
    .where(inArray(contributions.storyId, storyIds))
    .orderBy(asc(contributions.storyId), asc(contributions.seq));
}

export async function activeReservationsOf(db: DbOrTx, storyIds: string[]): Promise<Reservation[]> {
  if (storyIds.length === 0) return [];
  return db
    .select()
    .from(reservations)
    .where(and(inArray(reservations.storyId, storyIds), isNull(reservations.endedAt)));
}

export async function nextSeq(db: DbOrTx, storyId: string): Promise<number> {
  const rows = await db
    .select({ max: sql<number | null>`max(${contributions.seq})` })
    .from(contributions)
    .where(eq(contributions.storyId, storyId));
  return Number(rows[0]?.max ?? 0) + 1;
}

export async function lastFinalContribution(db: DbOrTx, storyId: string): Promise<Contribution | null> {
  const rows = await db
    .select()
    .from(contributions)
    .where(and(eq(contributions.storyId, storyId), eq(contributions.status, 'final')))
    .orderBy(desc(contributions.seq))
    .limit(1);
  return rows[0] ?? null;
}

export interface ActivityInput {
  matchId: string;
  roundId?: string | null;
  type: string;
  actorId?: string | null;
  storyId?: string | null;
  data?: Record<string, unknown>;
  at: Date;
}

export async function addActivity(db: DbOrTx, input: ActivityInput): Promise<void> {
  await db.insert(activity).values({
    matchId: input.matchId,
    roundId: input.roundId ?? null,
    type: input.type,
    actorId: input.actorId ?? null,
    storyId: input.storyId ?? null,
    data: input.data ?? null,
    createdAt: input.at,
  });
}

export function publishOverview(ctx: AppContext, matchId: string): void {
  ctx.bus.publish({ type: 'overview', matchId });
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function isUuid(value: string): boolean {
  return UUID_RE.test(value);
}

export function iso(date: Date | null | undefined): string | null {
  return date ? date.toISOString() : null;
}
