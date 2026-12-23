/**
 * Reveal schedule. Reveal times are defined in the match's local time zone
 * ("every Sunday at 19:00 Europe/Berlin") and stored as UTC instants.
 * Uses the Temporal API so daylight saving changes keep the local time.
 */
import { Temporal } from '@js-temporal/polyfill';

/** ISO weekday: 1 = Monday … 7 = Sunday. */
export type IsoWeekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

export function parseTime(hhmm: string): { hour: number; minute: number } {
  const m = /^(\d{1,2}):(\d{2})$/.exec(hhmm);
  if (!m) throw new Error(`Invalid time: ${hhmm}`);
  const hour = Number(m[1]);
  const minute = Number(m[2]);
  if (hour > 23 || minute > 59) throw new Error(`Invalid time: ${hhmm}`);
  return { hour, minute };
}

export function isValidTimeZone(tz: string): boolean {
  try {
    Temporal.Now.zonedDateTimeISO(tz);
    return true;
  } catch {
    return false;
  }
}

/**
 * Next weekly reveal strictly after `after + minLeadMs`, on the given weekday
 * and local time in `timeZone`.
 */
export function nextWeeklyReveal(
  weekday: IsoWeekday,
  time: string,
  timeZone: string,
  after: Date,
  minLeadMs = 0,
): Date {
  const { hour, minute } = parseTime(time);
  const threshold = after.getTime() + minLeadMs;
  const start = Temporal.Instant.fromEpochMilliseconds(after.getTime()).toZonedDateTimeISO(timeZone);
  let date = start.toPlainDate();
  const diff = (weekday - date.dayOfWeek + 7) % 7;
  date = date.add({ days: diff });
  for (let i = 0; i < 60; i++) {
    const zdt = date.toZonedDateTime({ timeZone, plainTime: Temporal.PlainTime.from({ hour, minute }) });
    if (zdt.epochMilliseconds > threshold) return new Date(zdt.epochMilliseconds);
    date = date.add({ days: 7 });
  }
  throw new Error('Could not compute next reveal');
}

/**
 * Next daily reveal strictly after `after + minLeadMs`, at the given local time
 * in `timeZone` (D-36).
 */
export function nextDailyReveal(time: string, timeZone: string, after: Date, minLeadMs = 0): Date {
  const { hour, minute } = parseTime(time);
  const threshold = after.getTime() + minLeadMs;
  let date = Temporal.Instant.fromEpochMilliseconds(after.getTime()).toZonedDateTimeISO(timeZone).toPlainDate();
  for (let i = 0; i < 10; i++) {
    const zdt = date.toZonedDateTime({ timeZone, plainTime: Temporal.PlainTime.from({ hour, minute }) });
    if (zdt.epochMilliseconds > threshold) return new Date(zdt.epochMilliseconds);
    date = date.add({ days: 1 });
  }
  throw new Error('Could not compute next reveal');
}

/** Reveal instant for a one-off match ending on `date` (YYYY-MM-DD) at `time`. */
export function oneOffReveal(date: string, time: string, timeZone: string): Date {
  const { hour, minute } = parseTime(time);
  const plain = Temporal.PlainDate.from(date);
  const zdt = plain.toZonedDateTime({ timeZone, plainTime: Temporal.PlainTime.from({ hour, minute }) });
  return new Date(zdt.epochMilliseconds);
}

/** Local calendar date (YYYY-MM-DD) and hour of an instant in a time zone. */
export function localDateAndHour(at: Date, timeZone: string): { date: string; hour: number } {
  const zdt = Temporal.Instant.fromEpochMilliseconds(at.getTime()).toZonedDateTimeISO(timeZone);
  return { date: zdt.toPlainDate().toString(), hour: zdt.hour };
}
