/**
 * Development-only routes (enabled with DEV_LOGIN): fast-forward the reveal,
 * let demo players take a turn, shorten a timer, read the email outbox.
 */
import { and, desc, eq, isNull } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { requireUser } from '../auth/sessions.js';
import type { AppContext } from '../context.js';
import { devOutbox, reservations, rounds } from '../db/schema.js';
import { conflict } from '../http/errors.js';
import { currentRound, matchForMember } from '../game/common.js';
import { sweep } from '../game/sweeper.js';
import { demoTurn } from './seed.js';

type IdParams = { id: string };

export function registerDevRoutes(app: FastifyInstance, ctx: AppContext): void {
  app.get('/api/dev/outbox', async () =>
    ctx.db.select().from(devOutbox).orderBy(desc(devOutbox.createdAt)).limit(20),
  );

  app.post('/api/dev/sweep', async () => {
    const out = await sweep(ctx);
    return { notifications: out.notifications.length, revealed: out.revealedRounds.length };
  });

  /** Moves the reveal of the current round to now (the grace period still applies). */
  app.post<{ Params: IdParams }>('/api/dev/matches/:id/reveal-now', async (req) => {
    const user = await requireUser(ctx, req);
    await matchForMember(ctx.db, req.params.id, user.id);
    const round = await currentRound(ctx.db, req.params.id);
    if (!round) throw conflict('round_closed');
    const now = ctx.clock.now();
    if (round.status === 'grace') {
      await ctx.db.update(rounds).set({ graceUntil: new Date(now.getTime() - 1000) }).where(eq(rounds.id, round.id));
    } else {
      await ctx.db.update(rounds).set({ revealAt: new Date(now.getTime() - 1000) }).where(eq(rounds.id, round.id));
    }
    const out = await sweep(ctx);
    return { revealed: out.revealedRounds.map((r) => r.roundId) };
  });

  app.post<{ Params: IdParams }>('/api/dev/matches/:id/demo-turn', async (req) => {
    const user = await requireUser(ctx, req);
    await matchForMember(ctx.db, req.params.id, user.id);
    return demoTurn(ctx, req.params.id);
  });

  /** Sets my running timer to 70 seconds, to try warning and expiry quickly. */
  app.post<{ Params: IdParams }>('/api/dev/reservations/:id/expire-soon', async (req) => {
    const user = await requireUser(ctx, req);
    const now = ctx.clock.now();
    const updated = await ctx.db
      .update(reservations)
      .set({ expiresAt: new Date(now.getTime() + 70_000), warnedAt: null })
      .where(
        and(
          eq(reservations.id, req.params.id),
          eq(reservations.userId, user.id),
          eq(reservations.state, 'running'),
          isNull(reservations.endedAt),
        ),
      )
      .returning();
    if (!updated.length) throw conflict('not_running');
    ctx.bus.publish({ type: 'overview', matchId: updated[0]!.matchId });
    return { expiresAt: updated[0]!.expiresAt!.toISOString() };
  });
}
