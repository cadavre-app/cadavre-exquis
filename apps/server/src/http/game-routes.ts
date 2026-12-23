/**
 * Game API routes. Handlers are thin: validate input, check the session,
 * call the game services.
 */
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import {
  commentRequest,
  createMatchRequest,
  heartbeatRequest,
  joinRequest,
  pushSubscribeRequest,
  pushUnsubscribeRequest,
  reactionRequest,
  reserveRequest,
  saveDraftRequest,
  schedulePreviewRequest,
  submitRequest,
  updateMembershipRequest,
} from '@cadavre/contract';
import { z } from 'zod';
import { requireUser, userFromRequest } from '../auth/sessions.js';
import type { AppContext } from '../context.js';
import { pushSubscriptions } from '../db/schema.js';
import { matchForMember } from '../game/common.js';
import {
  createMatch,
  endMatchEarly,
  firstRevealAt,
  inviteInfo,
  joinGroup,
  myMatches,
  overview,
  updateMembership,
} from '../game/matches.js';
import {
  addComment,
  createShareLink,
  creatureStories,
  deleteComment,
  fullStory,
  myContributions,
  revealedRound,
  revokeShareLink,
  roundsOverview,
  sharedStory,
  toggleReaction,
} from '../game/reveal.js';
import {
  createSavedDraft,
  deleteSavedDraft,
  heartbeat,
  ownStoryEditor,
  pauseReservation,
  reservationView,
  reserve,
  resumeReservation,
  returnStory,
  saveOwnDraft,
  saveReservationDraft,
  savedDrafts,
  sendSavedDraft,
  submitContribution,
  submitOwnStory,
  suggestion,
} from '../game/writing.js';
import { vapidPublicKey } from '../notify/push.js';

type IdParams = { id: string };

export function registerGameRoutes(app: FastifyInstance, ctx: AppContext): void {
  // ------------------------------------------------------------ matches

  app.get('/api/matches', async (req) => myMatches(ctx, await requireUser(ctx, req)));

  app.post('/api/matches', async (req, reply) => {
    const user = await requireUser(ctx, req);
    const result = await createMatch(ctx, user, createMatchRequest.parse(req.body));
    return reply.code(201).send(result);
  });

  app.get('/api/schedule-preview', async (req) => {
    const q = schedulePreviewRequest.parse(req.query);
    return { revealAt: firstRevealAt(q, ctx.clock.now()).toISOString() };
  });

  app.get<{ Params: IdParams }>('/api/matches/:id', async (req) =>
    overview(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.post<{ Params: IdParams }>('/api/matches/:id/end', async (req) =>
    endMatchEarly(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.patch<{ Params: IdParams }>('/api/matches/:id/membership', async (req) => {
    const user = await requireUser(ctx, req);
    await updateMembership(ctx, user, req.params.id, updateMembershipRequest.parse(req.body));
    return { ok: true };
  });

  app.get<{ Params: IdParams }>('/api/matches/:id/events', async (req, reply) => {
    const user = await requireUser(ctx, req);
    await matchForMember(ctx.db, req.params.id, user.id);
    reply.hijack();
    reply.raw.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    reply.raw.write(`retry: 3000\n: connected\n\n`);
    const unsubscribe = ctx.bus.subscribe(req.params.id, (event) => {
      reply.raw.write(`data: ${JSON.stringify(event)}\n\n`);
    });
    const ping = setInterval(() => reply.raw.write(': ping\n\n'), 25_000);
    req.raw.on('close', () => {
      clearInterval(ping);
      unsubscribe();
    });
  });

  // ------------------------------------------------------------ invites

  app.get<{ Params: { code: string } }>('/api/invites/:code', async (req) =>
    inviteInfo(ctx, req.params.code, await userFromRequest(ctx, req)),
  );

  app.post<{ Params: { code: string } }>('/api/invites/:code/join', async (req) => {
    const user = await requireUser(ctx, req);
    return joinGroup(ctx, user, req.params.code, joinRequest.parse(req.body));
  });

  // ------------------------------------------------------------ own story

  app.get<{ Params: IdParams }>('/api/matches/:id/own-story', async (req) =>
    ownStoryEditor(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.put<{ Params: IdParams }>('/api/matches/:id/own-story/draft', async (req) => {
    const user = await requireUser(ctx, req);
    const input = saveDraftRequest.parse(req.body);
    return saveOwnDraft(ctx, user, req.params.id, input.body);
  });

  app.post<{ Params: IdParams }>('/api/matches/:id/own-story/submit', async (req) => {
    const user = await requireUser(ctx, req);
    return submitOwnStory(ctx, user, req.params.id, submitRequest.parse(req.body));
  });

  // ------------------------------------------------------------ suggestions and reservations

  app.get<{ Params: IdParams; Querystring: { skip?: string } }>('/api/matches/:id/suggestion', async (req) => {
    const user = await requireUser(ctx, req);
    const skip = (req.query.skip ?? '').split(',').filter(Boolean).slice(0, 100);
    return suggestion(ctx, user, req.params.id, skip);
  });

  app.post<{ Params: IdParams }>('/api/stories/:id/reserve', async (req) => {
    const user = await requireUser(ctx, req);
    const input = reserveRequest.parse(req.body ?? {});
    return reserve(ctx, user, req.params.id, input.fromDraftId);
  });

  app.get<{ Params: IdParams }>('/api/reservations/:id', async (req) =>
    reservationView(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.put<{ Params: IdParams }>('/api/reservations/:id/draft', async (req) => {
    const user = await requireUser(ctx, req);
    const input = saveDraftRequest.parse(req.body);
    return saveReservationDraft(ctx, user, req.params.id, input);
  });

  app.post<{ Params: IdParams }>('/api/reservations/:id/heartbeat', async (req) => {
    const user = await requireUser(ctx, req);
    const input = heartbeatRequest.parse(req.body);
    return heartbeat(ctx, user, req.params.id, input.pushCapable, input.visible ?? true);
  });

  app.post<{ Params: IdParams }>('/api/reservations/:id/pause', async (req) =>
    pauseReservation(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.post<{ Params: IdParams }>('/api/reservations/:id/resume', async (req) =>
    resumeReservation(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.post<{ Params: IdParams }>('/api/reservations/:id/return', async (req) =>
    returnStory(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.post<{ Params: IdParams }>('/api/reservations/:id/submit', async (req) => {
    const user = await requireUser(ctx, req);
    return submitContribution(ctx, user, req.params.id, submitRequest.parse(req.body));
  });

  app.post<{ Params: IdParams }>('/api/reservations/:id/send-draft', async (req) =>
    sendSavedDraft(ctx, await requireUser(ctx, req), req.params.id),
  );

  // ------------------------------------------------------------ drafts

  app.get<{ Params: IdParams }>('/api/matches/:id/drafts', async (req) =>
    savedDrafts(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.post<{ Params: IdParams }>('/api/matches/:id/drafts', async (req) => {
    const user = await requireUser(ctx, req);
    const { body } = z.object({ body: z.string().max(4000) }).parse(req.body);
    return createSavedDraft(ctx, user, req.params.id, body);
  });

  app.delete<{ Params: IdParams }>('/api/drafts/:id', async (req) =>
    deleteSavedDraft(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.get<{ Params: IdParams }>('/api/matches/:id/my-contributions', async (req) =>
    myContributions(ctx, await requireUser(ctx, req), req.params.id),
  );

  // ------------------------------------------------------------ reveal

  app.get<{ Params: IdParams }>('/api/matches/:id/rounds', async (req) =>
    roundsOverview(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.get<{ Params: { kind: string } }>('/api/creatures/:kind/stories', async (req) =>
    creatureStories(ctx, await requireUser(ctx, req), req.params.kind),
  );

  app.get<{ Params: { id: string; roundId: string } }>('/api/matches/:id/rounds/:roundId', async (req) =>
    revealedRound(ctx, await requireUser(ctx, req), req.params.id, req.params.roundId),
  );

  app.get<{ Params: IdParams }>('/api/stories/:id', async (req) =>
    fullStory(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.post<{ Params: IdParams }>('/api/stories/:id/comments', async (req) => {
    const user = await requireUser(ctx, req);
    return addComment(ctx, user, req.params.id, commentRequest.parse(req.body).body);
  });

  app.delete<{ Params: IdParams }>('/api/comments/:id', async (req) =>
    deleteComment(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.post<{ Params: IdParams }>('/api/stories/:id/reactions', async (req) => {
    const user = await requireUser(ctx, req);
    return toggleReaction(ctx, user, req.params.id, reactionRequest.parse(req.body).emoji);
  });

  app.post<{ Params: IdParams }>('/api/stories/:id/share', async (req) =>
    createShareLink(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.delete<{ Params: IdParams }>('/api/stories/:id/share', async (req) =>
    revokeShareLink(ctx, await requireUser(ctx, req), req.params.id),
  );

  app.get<{ Params: { token: string } }>('/api/share/:token', async (req) => sharedStory(ctx, req.params.token));

  // ------------------------------------------------------------ push

  app.get('/api/push/vapid-public-key', async () => ({ publicKey: vapidPublicKey() }));

  app.post('/api/push/subscribe', async (req) => {
    const user = await requireUser(ctx, req);
    const sub = pushSubscribeRequest.parse(req.body);
    await ctx.db.delete(pushSubscriptions).where(eq(pushSubscriptions.endpoint, sub.endpoint));
    await ctx.db.insert(pushSubscriptions).values({
      userId: user.id,
      endpoint: sub.endpoint,
      p256dh: sub.keys.p256dh,
      auth: sub.keys.auth,
    });
    return { ok: true };
  });

  app.post('/api/push/unsubscribe', async (req) => {
    const user = await requireUser(ctx, req);
    const { endpoint } = pushUnsubscribeRequest.parse(req.body);
    await ctx.db
      .delete(pushSubscriptions)
      .where(and(eq(pushSubscriptions.endpoint, endpoint), eq(pushSubscriptions.userId, user.id)));
    return { ok: true };
  });
}
