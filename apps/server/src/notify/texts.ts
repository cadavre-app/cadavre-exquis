/**
 * Localized texts for push notifications and emails (ADR 0011).
 * German texts use correct umlauts and typographic quotes.
 */
import { type NotifyPrefs, toLocale } from '@cadavre/contract';

export type ServerLocale = 'de' | 'en' | 'fr';

export interface NotificationParams {
  matchName?: string;
  starterNickname?: string;
  storyCount?: number;
  link?: string;
  roundNumber?: number;
}

interface Text {
  title: (p: NotificationParams) => string;
  body: (p: NotificationParams) => string;
}

export type NotificationType =
  | 'new_round'
  | 'stories_waiting'
  | 'reveal'
  | 'reservation_warning'
  | 'paused_reminder'
  | 'auto_sent';

const de: Record<NotificationType, Text> = {
  new_round: {
    title: () => 'Neue Runde – starte deine Geschichte',
    body: (p) => `In „${p.matchName}“ hat Runde ${p.roundNumber ?? ''} begonnen.`,
  },
  stories_waiting: {
    title: () => 'Eine Geschichte wartet auf dich',
    body: (p) => `In „${p.matchName}“ kannst du weiterschreiben.`,
  },
  reveal: {
    title: () => 'Die Geschichten sind da',
    body: (p) => `${p.storyCount} ${p.storyCount === 1 ? 'Geschichte' : 'Geschichten'} aus „${p.matchName}“ warten aufs Aufklappen.`,
  },
  reservation_warning: {
    title: () => 'Noch 5 Minuten',
    body: (p) => `Dein Beitrag zur Geschichte von ${p.starterNickname} wird gleich automatisch abgeschickt.`,
  },
  paused_reminder: {
    title: () => 'Deine Geschichte wartet',
    body: (p) => `Du hast die Geschichte von ${p.starterNickname} pausiert. Schreib weiter, wenn du Zeit hast.`,
  },
  auto_sent: {
    title: () => 'Automatisch abgeschickt',
    body: (p) => `Dein Beitrag zur Geschichte von ${p.starterNickname} wurde abgeschickt.`,
  },
};

const en: Record<NotificationType, Text> = {
  new_round: {
    title: () => 'New round – start your story',
    body: (p) => `Round ${p.roundNumber ?? ''} of “${p.matchName}” has begun.`,
  },
  stories_waiting: {
    title: () => 'A story is waiting for you',
    body: (p) => `You can continue writing in “${p.matchName}”.`,
  },
  reveal: {
    title: () => 'The stories are here',
    body: (p) => `${p.storyCount} ${p.storyCount === 1 ? 'story' : 'stories'} from “${p.matchName}” are waiting to be unfolded.`,
  },
  reservation_warning: {
    title: () => '5 minutes left',
    body: (p) => `Your contribution to ${p.starterNickname}’s story will be sent automatically soon.`,
  },
  paused_reminder: {
    title: () => 'Your story is waiting',
    body: (p) => `You paused ${p.starterNickname}’s story. Continue when you have time.`,
  },
  auto_sent: {
    title: () => 'Sent automatically',
    body: (p) => `Your contribution to ${p.starterNickname}’s story has been sent.`,
  },
};

const fr: Record<NotificationType, Text> = {
  new_round: {
    title: () => 'Nouvelle manche – commence ton histoire',
    body: (p) => `La manche ${p.roundNumber ?? ''} de « ${p.matchName} » a commencé.`,
  },
  stories_waiting: {
    title: () => 'Une histoire t’attend',
    body: (p) => `Tu peux continuer à écrire dans « ${p.matchName} ».`,
  },
  reveal: {
    title: () => 'Les histoires sont là',
    body: (p) =>
      `${p.storyCount} ${p.storyCount === 1 ? 'histoire' : 'histoires'} de « ${p.matchName} » ${p.storyCount === 1 ? 'attend' : 'attendent'} d’être dépliée${p.storyCount === 1 ? '' : 's'}.`,
  },
  reservation_warning: {
    title: () => 'Plus que 5 minutes',
    body: (p) => `Ta contribution à l’histoire de ${p.starterNickname} va bientôt être envoyée automatiquement.`,
  },
  paused_reminder: {
    title: () => 'Ton histoire t’attend',
    body: (p) => `Tu as mis en pause l’histoire de ${p.starterNickname}. Reprends quand tu as le temps.`,
  },
  auto_sent: {
    title: () => 'Envoyé automatiquement',
    body: (p) => `Ta contribution à l’histoire de ${p.starterNickname} a été envoyée.`,
  },
};

const TEXTS: Record<ServerLocale, Record<NotificationType, Text>> = { de, en, fr };

export function notificationText(locale: string, type: NotificationType, params: NotificationParams) {
  const t = TEXTS[toLocale(locale)][type];
  return { title: t.title(params), body: t.body(params) };
}

export const ACTION_LABELS: Record<ServerLocale, { pause: string; send: string }> = {
  de: { pause: 'Pause', send: 'Abschicken' },
  en: { pause: 'Pause', send: 'Send' },
  fr: { pause: 'Pause', send: 'Envoyer' },
};

export function loginEmail(locale: string, link: string) {
  const l = toLocale(locale);
  if (l === 'en') {
    return {
      subject: 'Your sign-in link for Cadavre Exquis',
      text: `Hello,\n\nopen this link to sign in to Cadavre Exquis:\n\n${link}\n\nThe link is valid for 12 hours and can be used once. If you did not request it, you can ignore this email.\n\nCadavre Exquis – to be continued …`,
    };
  }
  if (l === 'fr') {
    return {
      subject: 'Ton lien de connexion à Cadavre Exquis',
      text: `Bonjour,\n\nouvre ce lien pour te connecter à Cadavre Exquis :\n\n${link}\n\nLe lien est valable 12 heures et ne fonctionne qu’une seule fois. Si tu ne l’as pas demandé, tu peux ignorer cet e-mail.\n\nCadavre Exquis – à suivre…`,
    };
  }
  return {
    subject: 'Dein Anmeldelink für Cadavre Exquis',
    text: `Hallo,\n\nmit diesem Link meldest du dich bei Cadavre Exquis an:\n\n${link}\n\nDer Link ist 12 Stunden gültig und funktioniert einmal. Wenn du ihn nicht angefordert hast, kannst du diese E-Mail ignorieren.\n\nCadavre Exquis – Fortsetzung folgt …`,
  };
}

/** Names of the notification kinds, as used in the "unsubscribe from this kind" link. */
const PREF_LABELS: Record<ServerLocale, Record<keyof NotifyPrefs, string>> = {
  de: {
    newRound: 'Neue Runde',
    storiesWaiting: 'Geschichten warten auf dich',
    reveal: 'Die Auflösung ist da',
  },
  en: {
    newRound: 'New round',
    storiesWaiting: 'Stories are waiting for you',
    reveal: 'The reveal is here',
  },
  fr: {
    newRound: 'Nouvelle manche',
    storiesWaiting: 'Des histoires t’attendent',
    reveal: 'La révélation est là',
  },
};

export interface UnsubscribeLinks {
  /** Switches off all email notifications. */
  all: string;
  /** Switches off this kind of notification in this group. */
  pref: string;
  prefKey: keyof NotifyPrefs;
  groupName: string;
  /** Notification settings of the match. */
  settings: string;
}

/** Texts around a notification email; the links themselves are added by notificationEmail. */
const EMAIL_TEXTS: Record<
  ServerLocale,
  {
    why: string;
    open: Partial<Record<NotificationType, string>> & { default: string };
    unsubscribe: string;
    all: string;
    only: (kind: string, group: string) => string;
    settings: string;
    textFooter: string;
  }
> = {
  de: {
    why: 'Du bekommst diese E-Mail, weil auf deinen Geräten keine Push-Nachrichten aktiviert sind.',
    open: { default: 'Zur Partie', new_round: 'Geschichte beginnen', reveal: 'Geschichten aufklappen' },
    unsubscribe: 'Abbestellen',
    all: 'alle Benachrichtigungen',
    only: (kind, group) => `nur „${kind}“ in „${group}“`,
    settings: 'Einstellungen',
    textFooter: 'Abbestellen oder Benachrichtigungen einstellen:',
  },
  en: {
    why: 'You receive this email because push notifications are not enabled on your devices.',
    open: { default: 'Open the match', new_round: 'Start your story', reveal: 'Unfold the stories' },
    unsubscribe: 'Unsubscribe',
    all: 'all notifications',
    only: (kind, group) => `only “${kind}” in “${group}”`,
    settings: 'Settings',
    textFooter: 'Unsubscribe or change your notifications:',
  },
  fr: {
    why: 'Tu reçois cet e-mail parce que les notifications push ne sont pas activées sur tes appareils.',
    open: { default: 'Ouvrir la partie', new_round: 'Commencer ton histoire', reveal: 'Déplier les histoires' },
    unsubscribe: 'Se désabonner',
    all: 'toutes les notifications',
    only: (kind, group) => `seulement « ${kind} » dans « ${group} »`,
    settings: 'Réglages',
    textFooter: 'Se désabonner ou modifier tes notifications :',
  },
};

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/**
 * A notification email as plain text and HTML. The HTML version shows one
 * button and keeps the unsubscribe links small, as words instead of long URLs;
 * the text version has a single link to the unsubscribe page, which offers
 * every option (this kind, all emails, settings).
 */
export function notificationEmail(
  locale: string,
  title: string,
  body: string,
  link: string,
  unsubscribe: UnsubscribeLinks,
  type?: NotificationType,
) {
  const l = toLocale(locale);
  const t = EMAIL_TEXTS[l];
  const kind = PREF_LABELS[l][unsubscribe.prefKey];
  const open = (type && t.open[type]) || t.open.default;
  const text = `${body}\n\n${open}: ${link}\n\n—\n${t.why}\n${t.textFooter} ${unsubscribe.pref}`;
  const a = (href: string, label: string) =>
    `<a href="${escapeHtml(href)}" style="color:#6b6b6b;text-decoration:underline">${escapeHtml(label)}</a>`;
  const html = `<!DOCTYPE html>
<html lang="${l}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${escapeHtml(title)}</title></head>
<body style="margin:0;padding:0;background:#f4f2f7">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f2f7"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:14px">
<tr><td style="padding:28px 28px 8px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#1d1b20">
<p style="margin:0 0 4px;font-size:13px;color:#6d28d9;font-weight:600">Cadavre Exquis</p>
<h1 style="margin:0 0 12px;font-size:20px;line-height:1.3">${escapeHtml(title)}</h1>
<p style="margin:0 0 22px;font-size:16px;line-height:1.5">${escapeHtml(body)}</p>
<p style="margin:0 0 26px"><a href="${escapeHtml(link)}" style="display:inline-block;background:#6d28d9;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:12px 22px;border-radius:10px">${escapeHtml(open)}</a></p>
</td></tr>
<tr><td style="padding:14px 28px 24px;border-top:1px solid #ece9f1;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#6b6b6b">
${escapeHtml(t.why)}<br>
${escapeHtml(t.unsubscribe)}: ${a(unsubscribe.pref, t.only(kind, unsubscribe.groupName))} · ${a(unsubscribe.all, t.all)} · ${a(unsubscribe.settings, t.settings)}
</td></tr>
</table></td></tr></table>
</body></html>`;
  return { subject: title, text, html };
}
