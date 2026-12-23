/**
 * Unsubscribe links in notification emails.
 *
 * Two scopes: one kind of notification in one group, or everything (the
 * account-wide email switch plus every kind in every group).
 *
 * A link carries a signed token (HMAC with the server secret), so it works
 * without a session: on another device, or from the mail client's own
 * "unsubscribe" button (List-Unsubscribe, RFC 8058 one-click POST).
 * Opening a link only shows what would be switched off; the change happens
 * on POST, so link scanners in mail systems cannot unsubscribe anyone.
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import type { FastifyInstance } from 'fastify';
import { type NotifyPrefs, type UnsubscribeInfo, notifyPrefsSchema } from '@cadavre/contract';
import type { AppContext } from '../context.js';
import { groups, memberships, users } from '../db/schema.js';
import { badRequest } from '../http/errors.js';

type Payload = { u: string; s: 'all' } | { u: string; s: 'pref'; g: string; m: string; p: keyof NotifyPrefs };

const PREF_KEYS = Object.keys(notifyPrefsSchema.shape) as (keyof NotifyPrefs)[];

function sign(secret: string, data: string): string {
  return createHmac('sha256', secret).update(`unsubscribe:${data}`).digest('base64url');
}

export function createUnsubscribeToken(secret: string, payload: Payload): string {
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  return `${data}.${sign(secret, data)}`;
}

export function readUnsubscribeToken(secret: string, token: unknown): Payload | null {
  if (typeof token !== 'string' || token.length > 600) return null;
  const [data, sig] = token.split('.');
  if (!data || !sig) return null;
  const expected = Buffer.from(sign(secret, data));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const p = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as Payload;
    if (typeof p.u !== 'string') return null;
    if (p.s === 'all') return { u: p.u, s: 'all' };
    if (p.s === 'pref' && typeof p.g === 'string' && typeof p.m === 'string' && PREF_KEYS.includes(p.p)) return p;
    return null;
  } catch {
    return null;
  }
}

/** The three links in the footer of a notification email. */
export function unsubscribeLinks(
  ctx: AppContext,
  input: { userId: string; groupId: string; matchId: string; pref: keyof NotifyPrefs },
) {
  const all = createUnsubscribeToken(ctx.secret, { u: input.userId, s: 'all' });
  const pref = createUnsubscribeToken(ctx.secret, {
    u: input.userId,
    s: 'pref',
    g: input.groupId,
    m: input.matchId,
    p: input.pref,
  });
  const base = ctx.config.publicUrl;
  return {
    all: `${base}/unsubscribe?t=${all}`,
    pref: `${base}/unsubscribe?t=${pref}`,
    settings: `${base}/m/${input.matchId}/settings`,
    /** Target of the List-Unsubscribe header: one-click POST switches off all email notifications. */
    oneClick: `${base}/api/unsubscribe?t=${all}`,
  };
}

export function registerUnsubscribeRoutes(app: FastifyInstance, ctx: AppContext): void {
  const parse = (query: unknown): Payload => {
    const t = (query as { t?: unknown } | null)?.t;
    const payload = readUnsubscribeToken(ctx.secret, t);
    if (!payload) throw badRequest('invalid_link');
    return payload;
  };

  /** What the link would switch off, for the confirmation page. */
  app.get('/api/unsubscribe', async (req): Promise<UnsubscribeInfo> => {
    const p = parse(req.query);
    if (p.s === 'all') return { scope: 'all', pref: null, groupName: null, matchId: null, allToken: null };
    const group = (await ctx.db.select({ name: groups.name }).from(groups).where(eq(groups.id, p.g)))[0];
    return {
      scope: 'pref',
      pref: p.p,
      groupName: group?.name ?? null,
      matchId: p.m,
      allToken: createUnsubscribeToken(ctx.secret, { u: p.u, s: 'all' }),
    };
  });

  /** Switches off what the link names. Idempotent. */
  app.post('/api/unsubscribe', async (req) => {
    const p = parse(req.query);
    // A link is only ever answered with "done": it reveals nothing about accounts.
    if (p.s === 'all') {
      // "Unsubscribe from all" means every notification: the email switch and every
      // kind in every group (push included), so the settings show everything off.
      const allOff = Object.fromEntries(PREF_KEYS.map((k) => [k, false])) as NotifyPrefs;
      await ctx.db.transaction(async (tx) => {
        await tx.update(users).set({ emailNotifications: false }).where(eq(users.id, p.u));
        await tx.update(memberships).set({ notifyPrefs: allOff }).where(eq(memberships.userId, p.u));
      });
    } else {
      const row = (
        await ctx.db
          .select({ prefs: memberships.notifyPrefs })
          .from(memberships)
          .where(and(eq(memberships.userId, p.u), eq(memberships.groupId, p.g)))
      )[0];
      if (row) {
        // Keep only the current kinds (older rows may still carry removed ones).
        const current = Object.fromEntries(PREF_KEYS.map((k) => [k, row.prefs[k] !== false])) as NotifyPrefs;
        await ctx.db
          .update(memberships)
          .set({ notifyPrefs: { ...current, [p.p]: false } })
          .where(and(eq(memberships.userId, p.u), eq(memberships.groupId, p.g)));
      }
    }
    ctx.log.info({ scope: p.s }, 'Unsubscribed via email link');
    return { ok: true };
  });
}
