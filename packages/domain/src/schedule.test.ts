import { describe, expect, it } from 'vitest';
import { localDateAndHour, nextDailyReveal, nextWeeklyReveal, oneOffReveal } from './schedule.js';

describe('nextWeeklyReveal', () => {
  it('finds the next Sunday 19:00 in Berlin', () => {
    // Friday 2026-12-18 10:00 UTC
    const next = nextWeeklyReveal(7, '19:00', 'Europe/Berlin', new Date('2026-12-18T10:00:00Z'));
    expect(next.toISOString()).toBe('2026-12-20T18:00:00.000Z');
  });

  it('respects the minimum lead time', () => {
    const next = nextWeeklyReveal(7, '19:00', 'Europe/Berlin', new Date('2026-12-20T10:00:00Z'), 24 * 3600_000);
    expect(next.toISOString()).toBe('2026-12-27T18:00:00.000Z');
  });

  it('keeps local time across daylight saving changes', () => {
    // Sunday 2027-03-28 is the DST switch in Europe.
    const next = nextWeeklyReveal(7, '19:00', 'Europe/Berlin', new Date('2027-03-22T00:00:00Z'));
    expect(next.toISOString()).toBe('2027-03-28T17:00:00.000Z');
  });

  it('skips the current day once the time has passed', () => {
    const next = nextWeeklyReveal(5, '15:00', 'Europe/Berlin', new Date('2026-12-18T15:00:00Z'));
    expect(next.toISOString()).toBe('2026-12-25T14:00:00.000Z');
  });
});

describe('nextDailyReveal', () => {
  it('finds today at 19:00 if it is still ahead', () => {
    const next = nextDailyReveal('19:00', 'Europe/Berlin', new Date('2026-12-18T10:00:00Z'));
    expect(next.toISOString()).toBe('2026-12-18T18:00:00.000Z');
  });

  it('moves to tomorrow once the time has passed or is too close', () => {
    expect(nextDailyReveal('19:00', 'Europe/Berlin', new Date('2026-12-18T18:00:00Z')).toISOString()).toBe('2026-12-19T18:00:00.000Z');
    expect(nextDailyReveal('19:00', 'Europe/Berlin', new Date('2026-12-18T15:00:00Z'), 6 * 3600_000).toISOString()).toBe(
      '2026-12-19T18:00:00.000Z',
    );
  });

  it('keeps local time across daylight saving changes', () => {
    const next = nextDailyReveal('19:00', 'Europe/Berlin', new Date('2027-03-27T19:00:00Z'));
    expect(next.toISOString()).toBe('2027-03-28T17:00:00.000Z');
  });
});

describe('oneOffReveal', () => {
  it('converts a local date and time', () => {
    expect(oneOffReveal('2026-12-24', '18:00', 'Europe/Berlin').toISOString()).toBe('2026-12-24T17:00:00.000Z');
  });
});

describe('localDateAndHour', () => {
  it('returns the local calendar date', () => {
    expect(localDateAndHour(new Date('2026-12-18T23:30:00Z'), 'Europe/Berlin')).toEqual({ date: '2026-12-19', hour: 0 });
  });
});
