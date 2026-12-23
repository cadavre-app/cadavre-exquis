/**
 * Notification hub (ADR 0008): checks preferences and deduplication, then
 * hands notifications to channel adapters (web push, email; Matrix later).
 */
import { and, eq, inArray } from 'drizzle-orm';
import { type NotifyPrefs, toLocale } from '@cadavre/contract';
import type { AppContext } from '../context.js';
import { groups, matches, memberships, notificationLog, users } from '../db/schema.js';
import { sendEmail } from './email.js';
import { pushToUser } from './push.js';
import { unsubscribeLinks } from './unsubscribe.js';
import {
  ACTION_LABELS,
  type NotificationParams,
  type NotificationType,
  notificationEmail,
  notificationText,
} from './texts.js';

export interface NotificationIntent {
  type: NotificationType;
  userIds: string[];
  matchId: string;
  /** Deduplication key: the same (user, type, ref) is sent only once. */
  ref: string;
  /** Path inside the app, e.g. /m/123. */
  path: string;
  params: NotificationParams;
  reservationId?: string;
}

/** Records of sent notifications, mainly for tests. */
export interface SentNotification {
  userId: string;
  type: NotificationType;
  channel: 'push' | 'email' | 'none';
  title: string;
}

export interface Notifier {
  notify(intent: NotificationIntent): Promise<void>;
  sent: SentNotification[];
}

const PREF_FOR_TYPE: Partial<Record<NotificationType, keyof NotifyPrefs>> = {
  new_round: 'newRound',
  stories_waiting: 'storiesWaiting',
  reveal: 'reveal',
};

/** Types that fall back to email when the user has no working push subscription. */
const EMAIL_FALLBACK: NotificationType[] = ['new_round', 'reveal'];

export function createNotifier(getCtx: () => AppContext): Notifier {
  const sent: SentNotification[] = [];
  return {
    sent,
    async notify(intent) {
      const ctx = getCtx();
      if (intent.userIds.length === 0) return;
      const rows = await ctx.db
        .select({ user: users, prefs: memberships.notifyPrefs, groupId: memberships.groupId, groupName: groups.name })
        .from(users)
        .innerJoin(memberships, eq(memberships.userId, users.id))
        .innerJoin(matches, and(eq(matches.groupId, memberships.groupId), eq(matches.id, intent.matchId)))
        .innerJoin(groups, eq(groups.id, memberships.groupId))
        .where(inArray(users.id, intent.userIds));

      for (const { user, prefs, groupId, groupName } of rows) {
        const pref = PREF_FOR_TYPE[intent.type];
        if (pref && prefs && prefs[pref] === false) continue;
        if (user.isDemo) continue;

        const inserted = await ctx.db
          .insert(notificationLog)
          .values({ userId: user.id, type: intent.type, ref: intent.ref })
          .onConflictDoNothing()
          .returning({ id: notificationLog.id });
        if (inserted.length === 0) continue;

        const { title, body } = notificationText(user.locale, intent.type, intent.params);
        const url = `${ctx.config.publicUrl}${intent.path}`;
        const labels = ACTION_LABELS[toLocale(user.locale)];
        const delivered = await pushToUser(ctx, user.id, {
          title,
          body,
          url: intent.path,
          tag: `${intent.type}:${intent.ref}`,
          actions:
            intent.type === 'reservation_warning'
              ? [
                  { action: 'pause', title: labels.pause },
                  { action: 'send', title: labels.send },
                ]
              : undefined,
          data: intent.reservationId ? { reservationId: intent.reservationId } : undefined,
        });
        if (delivered > 0) {
          sent.push({ userId: user.id, type: intent.type, channel: 'push', title });
          continue;
        }
        if (EMAIL_FALLBACK.includes(intent.type) && user.email && user.emailNotifications && pref) {
          const links = unsubscribeLinks(ctx, { userId: user.id, groupId, matchId: intent.matchId, pref });
          const mail = notificationEmail(user.locale, title, body, url, { ...links, prefKey: pref, groupName }, intent.type);
          await sendEmail(
            ctx,
            user.email,
            mail.subject,
            mail.text,
            { 'List-Unsubscribe': `<${links.oneClick}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' },
            mail.html,
          );
          sent.push({ userId: user.id, type: intent.type, channel: 'email', title });
        } else {
          sent.push({ userId: user.id, type: intent.type, channel: 'none', title });
        }
      }
    },
  };
}
