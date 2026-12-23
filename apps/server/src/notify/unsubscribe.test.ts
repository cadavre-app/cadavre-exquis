/**
 * Unsubscribe links in notification emails: signed tokens, confirmation on
 * POST only, one-click POST without the CSRF header, and the effect on the
 * notification hub.
 */
import { desc, eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp, type BuiltApp } from '../app.js';
import { loadConfig } from '../config.js';
import { ManualClock } from '../context.js';
import { devOutbox, memberships, users } from '../db/schema.js';
import { notificationEmail } from './texts.js';
import { createUnsubscribeToken } from './unsubscribe.js';

let built: BuiltApp;
let cookie: string;
let userId: string;
let matchId: string;
let secondMatchId: string;
let otherCookie: string;
let otherUserId: string;

async function call(method: 'GET' | 'POST' | 'PATCH', url: string, opts: { body?: object; csrf?: boolean; auth?: boolean } = {}) {
  const headers: Record<string, string> = {};
  if (opts.csrf !== false) headers['x-ce'] = '1';
  if (opts.auth) headers.cookie = cookie;
  const r = await built.app.inject({ method, url, headers, ...(opts.body ? { payload: opts.body } : {}) });
  return { status: r.statusCode, body: r.body ? r.json() : null };
}

/** Notification mails to Uma (the login mail is excluded by its subject). */
async function notificationMails() {
  const rows = await built.ctx.db.select().from(devOutbox).where(eq(devOutbox.to, 'uma@example.org')).orderBy(desc(devOutbox.createdAt));
  return rows.filter((r) => !r.subject.includes('connexion'));
}

beforeAll(async () => {
  built = await buildApp({
    config: loadConfig({ devLogin: true, devSeed: false, smtp: null, publicUrl: 'http://localhost:5173', emailLoginLimit: 1000 }),
    clock: new ManualClock('2026-12-18T10:00:00Z'),
    pgliteDir: 'memory',
    logger: false,
  });
  const res = await call('POST', '/api/auth/email', { body: { email: 'uma@example.org', locale: 'fr' } });
  const token = new URL(res.body.devLink).searchParams.get('token')!;
  const verify = await built.app.inject({ method: 'POST', url: '/api/auth/email/verify', headers: { 'x-ce': '1' }, payload: { token } });
  const setCookie = verify.headers['set-cookie'];
  cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie)!.split(';')[0]!;
  userId = verify.json().id;
  const match = await call('POST', '/api/matches', {
    auth: true,
    body: {
      name: 'Les lundis',
      nickname: 'Uma',
      language: 'fr',
      rhythm: 'weekly',
      weekday: 1,
      time: '19:00',
      timeZone: 'Europe/Paris',
      themePack: 'winter',
      inspirationMode: 'random',
    },
  });
  expect(match.status).toBe(201);
  matchId = match.body.matchId;
  const second = await call('POST', '/api/matches', {
    auth: true,
    body: {
      name: 'Famille',
      nickname: 'Uma',
      language: 'fr',
      rhythm: 'daily',
      time: '20:00',
      timeZone: 'Europe/Paris',
      themePack: 'winter',
      inspirationMode: 'random',
    },
  });
  expect(second.status).toBe(201);
  secondMatchId = second.body.matchId;

  // A second person in the first group, to make sure links never touch others.
  const res2 = await call('POST', '/api/auth/email', { body: { email: 'vic@example.org', locale: 'de' } });
  const token2 = new URL(res2.body.devLink).searchParams.get('token')!;
  const verify2 = await built.app.inject({ method: 'POST', url: '/api/auth/email/verify', headers: { 'x-ce': '1' }, payload: { token: token2 } });
  const setCookie2 = verify2.headers['set-cookie'];
  otherCookie = (Array.isArray(setCookie2) ? setCookie2[0] : setCookie2)!.split(';')[0]!;
  otherUserId = verify2.json().id;
  const ov = await call('GET', `/api/matches/${matchId}`, { auth: true });
  const join = await built.app.inject({
    method: 'POST',
    url: `/api/invites/${ov.body.match.inviteCode}/join`,
    headers: { 'x-ce': '1', cookie: otherCookie },
    payload: { nickname: 'Vic' },
  });
  expect(join.statusCode).toBeLessThan(300);
});

afterAll(async () => {
  await built.app.close();
});

describe('notification emails', () => {
  it('carry one unsubscribe link in the user’s language', async () => {
    await built.ctx.notifier.notify({
      type: 'new_round',
      userIds: [userId],
      matchId,
      ref: 'r1',
      path: `/m/${matchId}`,
      params: { matchName: 'Les lundis', roundNumber: 2 },
    });
    const mails = await notificationMails();
    expect(mails).toHaveLength(1);
    const mail = mails[0]!;
    expect(mail.subject).toBe('Nouvelle manche – commence ton histoire');
    expect(mail.body).toContain('Se désabonner ou modifier tes notifications');
    expect(mail.body).toContain('Commencer ton histoire');
    // The text version has a single unsubscribe link; the page offers every option.
    expect(mail.body.match(/\/unsubscribe\?t=/g)).toHaveLength(1);
  });
});

describe('the HTML version', () => {
  it('shows one button and hides the unsubscribe URLs behind short words', () => {
    const mail = notificationEmail(
      'de',
      'Die Geschichten sind da',
      '6 Geschichten aus „<Dezember>“ warten aufs Aufklappen.',
      'https://example.org/m/1',
      { all: 'https://example.org/u?t=ALL', pref: 'https://example.org/u?t=PREF', settings: 'https://example.org/m/1/settings', prefKey: 'reveal', groupName: 'Dezember' },
      'reveal',
    );
    expect(mail.html).toContain('>Geschichten aufklappen</a>');
    expect(mail.html).toContain('href="https://example.org/u?t=ALL"');
    expect(mail.html).toContain('>alle Benachrichtigungen</a>');
    expect(mail.html).toContain('&lt;Dezember&gt;');
    // URLs appear only inside href attributes, never as visible text.
    expect(mail.html.replace(/href="[^"]*"/g, '')).not.toContain('https://example.org/u');
  });
});

async function prefsOf(user: string) {
  const rows = await built.ctx.db.select().from(memberships).where(eq(memberships.userId, user));
  return Object.fromEntries(rows.map((r) => [r.groupId, r.notifyPrefs]));
}

async function groupOf(match: string) {
  const ov = await call('GET', `/api/matches/${match}`, { auth: true });
  return ov.body.match.groupId as string;
}

async function resetAll() {
  await call('PATCH', '/api/me', { auth: true, body: { emailNotifications: true } });
  const on = { newRound: true, storiesWaiting: true, reveal: true };
  for (const m of [matchId, secondMatchId]) {
    await call('PATCH', `/api/matches/${m}/membership`, { auth: true, body: { nickname: 'Uma', notifyPrefs: on } });
  }
}

describe('unsubscribe links', () => {
  it('reject tampered, foreign and missing tokens', async () => {
    const good = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'all' });
    const forged = createUnsubscribeToken('other-secret', { u: userId, s: 'all' });
    expect((await call('GET', `/api/unsubscribe?t=${good}`)).status).toBe(200);
    expect((await call('GET', `/api/unsubscribe?t=${forged}`)).status).toBe(400);
    expect((await call('POST', `/api/unsubscribe?t=${good.slice(0, -2)}xx`)).status).toBe(400);
    expect((await call('GET', '/api/unsubscribe')).status).toBe(400);
    expect((await call('POST', '/api/unsubscribe?t=not-a-token')).status).toBe(400);
  });

  it('change nothing when the link is only opened (mail scanners)', async () => {
    await resetAll();
    const before = await prefsOf(userId);
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'all' });
    await built.app.inject({ method: 'HEAD', url: `/unsubscribe?t=${t}` });
    await call('GET', `/api/unsubscribe?t=${t}`);
    expect(await prefsOf(userId)).toEqual(before);
    expect((await call('GET', '/api/me', { auth: true })).body.emailNotifications).toBe(true);
  });

  it('"all" switches off email and every kind in every group, and the API shows it', async () => {
    await resetAll();
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'all' });
    expect((await call('POST', `/api/unsubscribe?t=${t}`)).status).toBe(200);

    expect((await call('GET', '/api/me', { auth: true })).body.emailNotifications).toBe(false);
    for (const m of [matchId, secondMatchId]) {
      const ov = await call('GET', `/api/matches/${m}`, { auth: true });
      expect(ov.body.me.notifyPrefs).toEqual({ newRound: false, storiesWaiting: false, reveal: false });
    }
  });

  it('"all" is idempotent', async () => {
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'all' });
    expect((await call('POST', `/api/unsubscribe?t=${t}`)).status).toBe(200);
    expect((await call('POST', `/api/unsubscribe?t=${t}`)).status).toBe(200);
    const all = await prefsOf(userId);
    for (const p of Object.values(all)) expect(Object.values(p).every((v) => v === false)).toBe(true);
  });

  it('"all" leaves other people alone', async () => {
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'all' });
    await call('POST', `/api/unsubscribe?t=${t}`);
    const other = (await built.ctx.db.select().from(users).where(eq(users.id, otherUserId)))[0]!;
    expect(other.emailNotifications).toBe(true);
    for (const p of Object.values(await prefsOf(otherUserId))) expect(p.reveal).toBe(true);
  });

  it('after "all" no notification is sent, neither email nor push', async () => {
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'all' });
    await call('POST', `/api/unsubscribe?t=${t}`);
    const mailsBefore = (await notificationMails()).length;
    const sentBefore = built.ctx.notifier.sent.length;
    for (const type of ['new_round', 'reveal', 'stories_waiting'] as const) {
      await built.ctx.notifier.notify({
        type,
        userIds: [userId],
        matchId,
        ref: `after-all-${type}`,
        path: `/m/${matchId}`,
        params: { matchName: 'Les lundis', roundNumber: 9, storyCount: 2 },
      });
    }
    expect((await notificationMails()).length).toBe(mailsBefore);
    expect(built.ctx.notifier.sent.length).toBe(sentBefore);
  });

  it('a one-click POST from the mail client (no CSRF header) works', async () => {
    await resetAll();
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'all' });
    const res = await built.app.inject({
      method: 'POST',
      url: `/api/unsubscribe?t=${t}`,
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      payload: 'List-Unsubscribe=One-Click',
    });
    expect(res.statusCode).toBe(200);
    expect((await call('GET', '/api/me', { auth: true })).body.emailNotifications).toBe(false);
  });

  it('"pref" switches off one kind in one group only', async () => {
    await resetAll();
    const g1 = await groupOf(matchId);
    const g2 = await groupOf(secondMatchId);
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'pref', g: g1, m: matchId, p: 'reveal' });
    const info = await call('GET', `/api/unsubscribe?t=${t}`);
    expect(info.body).toMatchObject({ scope: 'pref', pref: 'reveal', groupName: 'Les lundis', matchId });
    expect(typeof info.body.allToken).toBe('string');

    expect((await call('POST', `/api/unsubscribe?t=${t}`)).status).toBe(200);
    const prefs = await prefsOf(userId);
    expect(prefs[g1]).toEqual({ newRound: true, storiesWaiting: true, reveal: false });
    expect(prefs[g2]).toEqual({ newRound: true, storiesWaiting: true, reveal: true });
    expect((await call('GET', '/api/me', { auth: true })).body.emailNotifications).toBe(true);
  });

  it('"pref" drops kinds that no longer exist', async () => {
    const g1 = await groupOf(matchId);
    await built.ctx.db
      .update(memberships)
      .set({ notifyPrefs: { newRound: true, storiesWaiting: true, reveal: true, revealSoon: true } as never })
      .where(eq(memberships.groupId, g1));
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'pref', g: g1, m: matchId, p: 'newRound' });
    await call('POST', `/api/unsubscribe?t=${t}`);
    expect((await prefsOf(userId))[g1]).toEqual({ newRound: false, storiesWaiting: true, reveal: true });
  });

  it('the "all instead" token from a pref link switches off everything', async () => {
    await resetAll();
    const g1 = await groupOf(matchId);
    const t = createUnsubscribeToken(built.ctx.secret, { u: userId, s: 'pref', g: g1, m: matchId, p: 'reveal' });
    const { allToken } = (await call('GET', `/api/unsubscribe?t=${t}`)).body;
    expect((await call('GET', `/api/unsubscribe?t=${allToken}`)).body.scope).toBe('all');
    await call('POST', `/api/unsubscribe?t=${allToken}`);
    expect((await call('GET', '/api/me', { auth: true })).body.emailNotifications).toBe(false);
    for (const p of Object.values(await prefsOf(userId))) expect(p).toEqual({ newRound: false, storiesWaiting: false, reveal: false });
  });

  it('can be undone in the settings, and emails flow again', async () => {
    await resetAll();
    expect((await call('GET', '/api/me', { auth: true })).body.emailNotifications).toBe(true);
    const before = (await notificationMails()).length;
    await built.ctx.notifier.notify({
      type: 'new_round',
      userIds: [userId],
      matchId,
      ref: 'after-undo',
      path: `/m/${matchId}`,
      params: { matchName: 'Les lundis', roundNumber: 10 },
    });
    expect((await notificationMails()).length).toBe(before + 1);
  });
});
