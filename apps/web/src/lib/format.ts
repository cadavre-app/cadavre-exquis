/**
 * Date and time formatting in the user's language. Times of a match are shown
 * in the match's time zone, so everyone sees the same reveal time.
 */
import i18n from '../i18n';
import type { MatchSettings } from '@cadavre/contract';

function intlLocale(): string {
  if (i18n.language === 'de') return 'de-DE';
  if (i18n.language === 'fr') return 'fr-FR';
  return 'en-GB';
}

export function weekdayName(isoDay: number): string {
  const days = i18n.t('weekdays', { returnObjects: true }) as string[];
  return days[(isoDay - 1 + 7) % 7] ?? '';
}

/** "So, 20.12., 19:00" / "Sun 20 Dec, 19:00" */
export function formatShort(iso: string | Date, timeZone?: string): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  const parts = (opts: Intl.DateTimeFormatOptions) =>
    Object.fromEntries(new Intl.DateTimeFormat(intlLocale(), { ...opts, timeZone }).formatToParts(d).map((p) => [p.type, p.value]));
  const wd = parts({ weekday: 'short' }).weekday?.replace(/\.$/, '') ?? '';
  const time = formatTime(d, timeZone);
  if (i18n.language === 'de') {
    const p = parts({ day: '2-digit', month: '2-digit' });
    return `${wd}, ${p.day}.${p.month}., ${time}`;
  }
  const p = parts({ day: 'numeric', month: 'short' });
  return `${wd} ${p.day} ${p.month}, ${time}`;
}

/** "Mo, 21.12." / "Mon 21 Dec" / "lun. 21 déc." – a date without time, for lists. */
export function formatDate(iso: string | Date, timeZone?: string): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  if (i18n.language === 'de') {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat('de-DE', { weekday: 'short', day: '2-digit', month: '2-digit', timeZone })
        .formatToParts(d)
        .map((x) => [x.type, x.value]),
    );
    return `${(p.weekday ?? '').replace(/\.$/, '')}, ${p.day}.${p.month}.`;
  }
  return new Intl.DateTimeFormat(intlLocale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone }).format(d);
}

/** "So, 20. Dezember" */
export function formatDay(iso: string | Date, timeZone?: string): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat(intlLocale(), { weekday: 'short', day: 'numeric', month: 'long', timeZone }).format(d);
}

export function formatTime(iso: string | Date, timeZone?: string): string {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat(intlLocale(), { hour: '2-digit', minute: '2-digit', timeZone }).format(d);
}

const JUST_NOW: Record<string, string> = { de: 'gerade eben', en: 'just now', fr: 'à l’instant' };

export function formatRelative(iso: string, now: number): string {
  const diff = (new Date(iso).getTime() - now) / 1000;
  const rtf = new Intl.RelativeTimeFormat(intlLocale(), { numeric: 'auto', style: 'short' });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(0, 'second').replace(/^in 0 Sek\.$|^jetzt$|^maintenant$/, JUST_NOW[i18n.language] ?? 'just now');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  return rtf.format(Math.round(diff / 86400), 'day');
}

export function rhythmLabel(s: MatchSettings): string {
  if (s.rhythm === 'weekly' && s.weekday) {
    return i18n.t('rhythm.weekly', { day: weekdayName(s.weekday), time: s.time.padStart(5, '0') });
  }
  if (s.rhythm === 'daily') return i18n.t('rhythm.daily', { time: s.time.padStart(5, '0') });
  const date = s.endDate ? new Intl.DateTimeFormat(intlLocale(), { day: 'numeric', month: 'short' }).format(new Date(`${s.endDate}T12:00:00`)) : '';
  return i18n.t('rhythm.once', { date: `${date}, ${s.time}` });
}

/** Splits a duration into days, hours, minutes (rounded up to the minute). */
export function splitDuration(ms: number): { days: number; hours: number; minutes: number } {
  const totalMin = Math.max(0, Math.ceil(ms / 60_000));
  return { days: Math.floor(totalMin / 1440), hours: Math.floor((totalMin % 1440) / 60), minutes: totalMin % 60 };
}

/** "13:06" */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function errorText(err: unknown): string {
  const code = (err as { code?: string })?.code;
  if (err instanceof TypeError) return i18n.t('errors.network');
  if (code && i18n.exists(`errors.${code}`)) return i18n.t(`errors.${code}`);
  return i18n.t('common.error');
}
