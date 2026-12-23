/**
 * Web Push with VAPID (ADR 0008). Keys come from the environment or are
 * generated once and stored in the database.
 */
import { eq } from 'drizzle-orm';
import * as webpush from 'web-push';
import type { AppContext } from '../context.js';
import { appKv, pushSubscriptions } from '../db/schema.js';

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag?: string;
  actions?: { action: string; title: string }[];
  data?: Record<string, unknown>;
}

export interface VapidKeys {
  publicKey: string;
  privateKey: string;
}

let vapid: VapidKeys | null = null;

export async function initPush(ctx: AppContext): Promise<VapidKeys> {
  if (ctx.config.vapid) {
    vapid = { publicKey: ctx.config.vapid.publicKey, privateKey: ctx.config.vapid.privateKey };
  } else {
    const rows = await ctx.db.select().from(appKv).where(eq(appKv.key, 'vapid'));
    if (rows[0]) {
      vapid = JSON.parse(rows[0].value) as VapidKeys;
    } else {
      vapid = webpush.generateVAPIDKeys();
      await ctx.db.insert(appKv).values({ key: 'vapid', value: JSON.stringify(vapid) }).onConflictDoNothing();
      ctx.log.info('Generated VAPID keys for web push (stored in the database).');
    }
  }
  webpush.setVapidDetails(ctx.config.vapidSubject, vapid.publicKey, vapid.privateKey);
  return vapid;
}

export function vapidPublicKey(): string | null {
  return vapid?.publicKey ?? null;
}

/** Sends to all subscriptions of a user. Returns the number of successful deliveries. */
export async function pushToUser(ctx: AppContext, userId: string, payload: PushPayload): Promise<number> {
  if (!vapid) return 0;
  const subs = await ctx.db.select().from(pushSubscriptions).where(eq(pushSubscriptions.userId, userId));
  let delivered = 0;
  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          JSON.stringify(payload),
          { TTL: 3600, urgency: 'high' },
        );
        delivered++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await ctx.db.delete(pushSubscriptions).where(eq(pushSubscriptions.id, sub.id));
        } else {
          ctx.log.warn({ err, userId }, 'Push delivery failed');
        }
      }
    }),
  );
  return delivered;
}

export async function hasPushSubscription(ctx: AppContext, userId: string): Promise<boolean> {
  const rows = await ctx.db
    .select({ id: pushSubscriptions.id })
    .from(pushSubscriptions)
    .where(eq(pushSubscriptions.userId, userId))
    .limit(1);
  return rows.length > 0;
}
