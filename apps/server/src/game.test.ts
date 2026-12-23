/**
 * Integration tests for the game rules through the HTTP API, with an
 * in-memory PGlite database and a manual clock.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CREATURES, computeFold } from '@cadavre/domain';
import { buildApp, type BuiltApp } from './app.js';
import { loadConfig } from './config.js';
import { ManualClock } from './context.js';
import { sweep } from './game/sweeper.js';

const clock = new ManualClock('2026-12-18T10:00:00Z'); // Friday
let built: BuiltApp;

interface Client {
  cookie: string;
  name: string;
  call: <T = any>(method: string, url: string, body?: unknown) => Promise<{ status: number; body: T }>;
}

async function login(email: string): Promise<Client> {
  const res = await built.app.inject({
    method: 'POST',
    url: '/api/auth/email',
    headers: { 'x-ce': '1' },
    payload: { email, locale: 'de' },
  });
  const link = new URL(res.json().devLink);
  const token = link.searchParams.get('token')!;
  const verify = await built.app.inject({
    method: 'POST',
    url: '/api/auth/email/verify',
    headers: { 'x-ce': '1' },
    payload: { token },
  });
  expect(verify.statusCode).toBe(200);
  const setCookie = verify.headers['set-cookie'];
  const cookie = (Array.isArray(setCookie) ? setCookie[0] : setCookie)!.split(';')[0]!;
  const client: Client = {
    cookie,
    name: email,
    call: async (method, url, body) => {
      const r = await built.app.inject({
        method: method as 'GET',
        url,
        headers: { cookie, 'x-ce': '1' },
        ...(body !== undefined ? { payload: body as object } : {}),
      });
      return { status: r.statusCode, body: (r.body ? r.json() : null) as never };
    },
  };
  return client;
}

async function tick(ms = 0) {
  clock.advance(ms);
  return sweep(built.ctx);
}

async function startOwnStory(c: Client, matchId: string, text: string) {
  const editor = await c.call('GET', `/api/matches/${matchId}/own-story`);
  expect(editor.status).toBe(200);
  const sub = await c.call('POST', `/api/matches/${matchId}/own-story/submit`, { body: text, fold: computeFold(text).text });
  expect(sub.status).toBe(200);
  return sub.body;
}

let anna: Client;
let ben: Client;
let carla: Client;
let matchId: string;
let inviteCode: string;

beforeAll(async () => {
  built = await buildApp({
    config: loadConfig({ devLogin: true, devSeed: false, smtp: null, publicUrl: 'http://localhost:5173', emailLoginLimit: 1000 }),
    clock,
    pgliteDir: 'memory',
    logger: false,
  });
  anna = await login('anna@example.org');
  ben = await login('ben@example.org');
  carla = await login('carla@example.org');
});

afterAll(async () => {
  await built.app.close();
});

describe('security basics', () => {
  it('rejects state-changing calls without the CSRF header', async () => {
    const res = await built.app.inject({ method: 'POST', url: '/api/matches', headers: { cookie: anna.cookie }, payload: {} });
    expect(res.statusCode).toBe(403);
  });

  it('rejects anonymous access', async () => {
    const res = await built.app.inject({ method: 'GET', url: '/api/matches' });
    expect(res.statusCode).toBe(401);
  });

  it('accepts a login link only once', async () => {
    const res = await built.app.inject({
      method: 'POST',
      url: '/api/auth/email',
      headers: { 'x-ce': '1' },
      payload: { email: 'once@example.org' },
    });
    const token = new URL(res.json().devLink).searchParams.get('token');
    const first = await built.app.inject({ method: 'POST', url: '/api/auth/email/verify', headers: { 'x-ce': '1' }, payload: { token } });
    const second = await built.app.inject({ method: 'POST', url: '/api/auth/email/verify', headers: { 'x-ce': '1' }, payload: { token } });
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(400);
  });
});

describe('a weekly match', () => {
  it('creates the match without starting a story (D-27)', async () => {
    const res = await anna.call('POST', '/api/matches', {
      name: 'Die Montagsrunde',
      nickname: 'Anna',
      language: 'de',
      rhythm: 'weekly',
      weekday: 7,
      time: '19:00',
      timeZone: 'Europe/Berlin',
      themePack: 'winter',
      inspirationMode: 'random',
    });
    expect(res.status).toBe(201);
    matchId = res.body.matchId;
    inviteCode = res.body.inviteCode;
    expect(res.body.firstRevealAt).toBe('2026-12-20T18:00:00.000Z');
    const ov = await anna.call('GET', `/api/matches/${matchId}`);
    expect(ov.body.ownStory.started).toBe(false);
    expect(ov.body.stories).toHaveLength(1);
    expect(ov.body.stories[0].status).toBe('not_started');
  });

  it('lets others join by invite link with a nickname', async () => {
    const info = await ben.call('GET', `/api/invites/${inviteCode}`);
    expect(info.body.inviterNickname).toBe('Anna');
    expect((await ben.call('POST', `/api/invites/${inviteCode}/join`, { nickname: 'Ben' })).status).toBe(200);
    expect((await carla.call('POST', `/api/invites/${inviteCode}/join`, { nickname: 'ben' })).status).toBe(409);
    expect((await carla.call('POST', `/api/invites/${inviteCode}/join`, { nickname: 'Carla' })).status).toBe(200);
  });

  it('assigns a start inspiration from the theme pack', async () => {
    const editor = await anna.call('GET', `/api/matches/${matchId}/own-story`);
    expect(editor.body.inspiration.source).toBe('theme');
    expect(editor.body.inspiration.id).toMatch(/^winter\./);
    const again = await anna.call('GET', `/api/matches/${matchId}/own-story`);
    expect(again.body.inspiration.id).toBe(editor.body.inspiration.id);
  });

  it('requires the own story before suggesting others (entry ticket)', async () => {
    const s = await ben.call('GET', `/api/matches/${matchId}/suggestion`);
    expect(s.body.reason).toBe('own_story_missing');
  });

  it('rejects a submit whose fold differs from the server fold', async () => {
    const res = await anna.call('POST', `/api/matches/${matchId}/own-story/submit`, {
      body: 'Erster Satz. Zweiter Satz.',
      fold: 'Erster Satz.',
    });
    expect(res.status).toBe(409);
    expect(res.body.fold).toBe('Zweiter Satz.');
  });

  it('makes a sent own story final at once, without undo (D-33)', async () => {
    const sub = await startOwnStory(anna, matchId, 'Anna fängt an. Und dann klingelte es an der Tür.');
    expect(sub.fold).toBe('Und dann klingelte es an der Tür.');
    const editor = await anna.call('GET', `/api/matches/${matchId}/own-story`);
    expect(editor.body.alreadyStarted).toBe(true);
    const undo = await anna.call('POST', `/api/contributions/${sub.contributionId}/undo`);
    expect(undo.status).toBe(404);
    const ov = await anna.call('GET', `/api/matches/${matchId}`);
    expect(ov.body.activity.some((a: any) => a.type === 'story_started' && a.actorIsMe)).toBe(true);
  });

  it('starts stories for everyone and offers them right away', async () => {
    await startOwnStory(ben, matchId, 'Ben fängt an. Der Kühlschrank sprach Französisch.');
    await startOwnStory(carla, matchId, 'Carla fängt an. Im Keller brannte Licht.');
    const ov = await anna.call('GET', `/api/matches/${matchId}`);
    expect(ov.body.stories).toHaveLength(3);
    expect(ov.body.stories.every((s: any) => s.contributionCount === 1)).toBe(true);
    // Keep the timeline of the following tests unchanged.
    await tick(31_000);
  });

  it('never exposes texts in the overview before the reveal', async () => {
    const ov = await ben.call('GET', `/api/matches/${matchId}`);
    const json = JSON.stringify(ov.body);
    expect(json).not.toContain('klingelte');
    expect(json).not.toContain('Keller');
  });

  it('suggests other stories, never my own last one, and shows only the fold', async () => {
    const s = await ben.call('GET', `/api/matches/${matchId}/suggestion`);
    expect(s.body.reason).toBe('ok');
    expect(s.body.suggestion.starterNickname).not.toBe('Ben');
    expect(s.body.suggestion.neverWritten).toBe(true);
    const storyId = s.body.suggestion.storyId;

    const res = await ben.call('POST', `/api/stories/${storyId}/reserve`);
    expect(res.status).toBe(200);
    const view = await ben.call('GET', `/api/reservations/${res.body.reservationId}`);
    expect(view.body.state).toBe('running');
    expect(view.body.contributionNumber).toBe(2);
    expect(JSON.stringify(view.body)).not.toContain('fängt an');
    expect(view.body.fold.length).toBeGreaterThan(0);

    // The story is now taken for everyone else.
    const carlaSuggestion = await carla.call('GET', `/api/matches/${matchId}/suggestion?skip=`);
    expect(carlaSuggestion.body.suggestion?.storyId).not.toBe(storyId);
    const taken = await carla.call('POST', `/api/stories/${storyId}/reserve`);
    expect(taken.status).toBe(409);

    // Full story is not readable before the reveal.
    expect((await ben.call('GET', `/api/stories/${storyId}`)).status).toBe(403);

    // Return it again.
    expect((await ben.call('POST', `/api/reservations/${res.body.reservationId}/return`)).status).toBe(200);
  });

  it('returns an empty draft automatically when the timer expires', async () => {
    const s = await ben.call('GET', `/api/matches/${matchId}/suggestion`);
    const { body } = await ben.call('POST', `/api/stories/${s.body.suggestion.storyId}/reserve`);
    await ben.call('POST', `/api/reservations/${body.reservationId}/heartbeat`, { pushCapable: true });
    await tick(15 * 60_000 + 1000);
    const view = await ben.call('GET', `/api/reservations/${body.reservationId}`);
    expect(view.body.state).toBe('ended');
    expect(view.body.endReason).toBe('auto_returned');
  });

  it('restarts the timer on input and sends the draft on expiry', async () => {
    const s = await ben.call('GET', `/api/matches/${matchId}/suggestion`);
    const { body } = await ben.call('POST', `/api/stories/${s.body.suggestion.storyId}/reserve`);
    const id = body.reservationId;
    await tick(10 * 60_000);
    const saved = await ben.call('PUT', `/api/reservations/${id}/draft`, {
      body: 'Ben schreibt weiter. Das Ende ist offen',
      revision: 0,
      pushCapable: true,
    });
    expect(new Date(saved.body.expiresAt).getTime()).toBe(clock.now().getTime() + 15 * 60_000);
    await tick(10 * 60_000);
    expect((await ben.call('GET', `/api/reservations/${id}`)).body.state).toBe('running');
    await tick(5 * 60_000 + 1000);
    const view = await ben.call('GET', `/api/reservations/${id}`);
    expect(view.body.endReason).toBe('auto_sent');
    const notes = built.ctx.notifier.sent.filter((n) => n.type === 'reservation_warning');
    expect(notes.length).toBeGreaterThan(0);
  });

  it('sends the draft without push when the writer watched the countdown', async () => {
    const s = await carla.call('GET', `/api/matches/${matchId}/suggestion`);
    const { body } = await carla.call('POST', `/api/stories/${s.body.suggestion.storyId}/reserve`);
    const id = body.reservationId;
    await carla.call('PUT', `/api/reservations/${id}/draft`, { body: 'Carla sieht zu.', revision: 0, pushCapable: false });
    await tick(14 * 60_000 + 50_000);
    await carla.call('POST', `/api/reservations/${id}/heartbeat`, { pushCapable: false });
    await tick(15_000);
    const view = await carla.call('GET', `/api/reservations/${id}`);
    expect(view.body.endReason).toBe('auto_sent');
  });

  it('keeps the timer running without push when the app is left, returns the story and keeps the text', async () => {
    const s = await carla.call('GET', `/api/matches/${matchId}/suggestion`);
    const storyId = s.body.suggestion.storyId;
    const { body } = await carla.call('POST', `/api/stories/${storyId}/reserve`);
    const id = body.reservationId;
    await carla.call('PUT', `/api/reservations/${id}/draft`, { body: 'Carla tippt etwas.', revision: 0, pushCapable: false });
    // Leaving the app: the timer keeps running.
    await carla.call('POST', `/api/reservations/${id}/heartbeat`, { pushCapable: false, visible: false });
    await tick(70_000);
    expect((await carla.call('GET', `/api/reservations/${id}`)).body.state).toBe('running');
    await tick(15 * 60_000);
    const view = await carla.call('GET', `/api/reservations/${id}`);
    // Nothing was sent: Carla could neither see the countdown nor be warned.
    expect(view.body.state).toBe('ended');
    expect(view.body.endReason).toBe('auto_returned');
    expect(view.body.keptDraft.body).toBe('Carla tippt etwas.');
    expect(view.body.canContinue).toBe(true);
    const drafts = await carla.call('GET', `/api/matches/${matchId}/drafts`);
    expect(drafts.body.some((d: any) => d.body === 'Carla tippt etwas.')).toBe(true);

    // Coming back: pick the text up again and send it.
    const again0 = await carla.call('POST', `/api/stories/${storyId}/reserve`, { fromDraftId: view.body.keptDraft.id });
    expect(again0.status).toBe(200);
    const picked = await carla.call('GET', `/api/reservations/${again0.body.reservationId}`);
    expect(picked.body.draft.body).toBe('Carla tippt etwas.');
    const left = await carla.call('GET', `/api/matches/${matchId}/drafts`);
    expect(left.body.some((d: any) => d.body === 'Carla tippt etwas.')).toBe(false);
    await carla.call('POST', `/api/reservations/${again0.body.reservationId}/pause`, {});
    await tick(60 * 60_000);
    expect((await carla.call('GET', `/api/reservations/${again0.body.reservationId}`)).body.state).toBe('paused');
    await carla.call('POST', `/api/reservations/${again0.body.reservationId}/resume`);
    const id2 = again0.body.reservationId;
    const text = 'Carla tippt etwas. Danach wurde es still.';
    const sub = await carla.call('POST', `/api/reservations/${id2}/submit`, { body: text, fold: computeFold(text).text });
    expect(sub.status).toBe(200);
    expect(sub.body.fold).toBe('Danach wurde es still.');
    // Final at once: the reservation has ended and cannot be sent twice.
    const done = await carla.call('GET', `/api/reservations/${id2}`);
    expect(done.body.state).toBe('ended');
    expect(done.body.endReason).toBe('sent');
    const twice = await carla.call('POST', `/api/reservations/${id2}/submit`, { body: text, fold: computeFold(text).text });
    expect(twice.status).toBe(409);
    await tick(31_000);
  });

  it('keeps a paused reservation reserved and releases it at the reveal', async () => {
    const s = await anna.call('GET', `/api/matches/${matchId}/suggestion`);
    expect(s.body.reason).toBe('ok');
    const { body } = await anna.call('POST', `/api/stories/${s.body.suggestion.storyId}/reserve`);
    await anna.call('PUT', `/api/reservations/${body.reservationId}/draft`, { body: 'Annas Entwurf', revision: 0 });
    await anna.call('POST', `/api/reservations/${body.reservationId}/pause`, {});
    const ov = await ben.call('GET', `/api/matches/${matchId}`);
    expect(ov.body.stories.some((st: any) => st.status === 'paused' && st.holderNickname === 'Anna')).toBe(true);
  });

  it('gives running writers 10 minutes of grace and then reveals everything', async () => {
    const s = await ben.call('GET', `/api/matches/${matchId}/suggestion`);
    expect(s.body.reason).toBe('ok');
    const { body } = await ben.call('POST', `/api/stories/${s.body.suggestion.storyId}/reserve`);
    const benRes = body.reservationId;

    // Jump to the reveal time, keep Ben's editor alive.
    clock.set('2026-12-20T18:00:01Z');
    await ben.call('PUT', `/api/reservations/${benRes}/draft`, { body: 'Ben in der Nachspielzeit', revision: 0, pushCapable: true });
    await tick(0);
    let ov = await ben.call('GET', `/api/matches/${matchId}`);
    expect(ov.body.round.status).toBe('grace');
    // No new reservations during grace.
    expect((await carla.call('GET', `/api/matches/${matchId}/suggestion`)).body.reason).toBe('round_closed');

    await ben.call('PUT', `/api/reservations/${benRes}/draft`, { body: 'Ben in der Nachspielzeit. Ende.', revision: 1, pushCapable: true });
    await tick(10 * 60_000);
    ov = await ben.call('GET', `/api/matches/${matchId}`);
    expect(ov.body.round.number).toBe(2);
    expect(ov.body.round.status).toBe('open');
    expect(ov.body.revealedRounds).toHaveLength(1);

    const roundId = ov.body.revealedRounds[0].id;
    const revealed = await carla.call('GET', `/api/matches/${matchId}/rounds/${roundId}`);
    expect(revealed.status).toBe(200);
    expect(revealed.body.stories.length).toBeGreaterThanOrEqual(2);
    // Anna's paused story ends early – unless it only had its beginning, then it moves on.
    const carried = ov.body.activity.some((a: any) => a.type === 'stories_carried_over');
    expect(revealed.body.stories.some((st: any) => st.endedEarly) || carried).toBe(true);

    // Anna's paused draft is kept in "My drafts".
    const drafts = await anna.call('GET', `/api/matches/${matchId}/drafts`);
    expect(drafts.body.some((d: any) => d.body === 'Annas Entwurf')).toBe(true);

    // Ben's running draft was sent at the end of grace.
    const story = revealed.body.stories[0];
    const full = await carla.call('GET', `/api/stories/${story.id}`);
    expect(full.status).toBe(200);
    expect(full.body.contributions.length).toBeGreaterThan(0);
    const allTexts = await Promise.all(revealed.body.stories.map((st: any) => carla.call('GET', `/api/stories/${st.id}`)));
    expect(JSON.stringify(allTexts.map((t) => t.body))).toContain('Ben in der Nachspielzeit. Ende.');

    // Reveal notifications were sent (email fallback, no push subscriptions).
    expect(built.ctx.notifier.sent.some((n) => n.type === 'reveal' && n.channel === 'email')).toBe(true);
  });

  it('allows comments, reactions without counters and public share links after the reveal', async () => {
    const ov = await anna.call('GET', `/api/matches/${matchId}`);
    const roundId = ov.body.revealedRounds[0].id;
    const revealed = await anna.call('GET', `/api/matches/${matchId}/rounds/${roundId}`);
    const storyId = revealed.body.stories[0].id;
    expect((await anna.call('POST', `/api/stories/${storyId}/comments`, { body: 'Großartig!' })).status).toBe(200);
    expect((await ben.call('POST', `/api/stories/${storyId}/reactions`, { emoji: '😄' })).status).toBe(200);
    expect((await anna.call('POST', `/api/stories/${storyId}/reactions`, { emoji: '😄' })).status).toBe(200);
    expect((await anna.call('POST', `/api/stories/${storyId}/reactions`, { emoji: '💩' })).status).toBe(400);
    const full = await carla.call('GET', `/api/stories/${storyId}`);
    expect(full.body.comments[0].body).toBe('Großartig!');
    expect(full.body.reactions[0].nicknames.sort()).toEqual(['Anna', 'Ben']);

    const share = await carla.call('POST', `/api/stories/${storyId}/share`);
    const pub = await built.app.inject({ method: 'GET', url: `/api/share/${share.body.token}` });
    expect(pub.statusCode).toBe(200);
    expect(pub.json().contributions.length).toBeGreaterThan(0);
  });

  it('gives every story of a round its own creature (D-44)', async () => {
    const ov = await anna.call('GET', `/api/matches/${matchId}`);
    const roundId = ov.body.revealedRounds[0].id;
    const revealed = await anna.call('GET', `/api/matches/${matchId}/rounds/${roundId}`);
    const kinds: string[] = revealed.body.stories.map((st: any) => st.creature);
    expect(kinds.every((k) => CREATURES.includes(k as never))).toBe(true);
    expect(new Set(kinds).size).toBe(kinds.length);
    const first = revealed.body.stories[0];
    const full = await anna.call('GET', `/api/stories/${first.id}`);
    expect(full.body.creature).toBe(first.creature);

    // The gallery detail lists the revealed stories this creature accompanied.
    const acc = await anna.call('GET', `/api/creatures/${first.creature}/stories`);
    expect(acc.status).toBe(200);
    expect(acc.body.stories.map((st: any) => st.id)).toContain(first.id);
    expect((await anna.call('GET', '/api/creatures/nonsense/stories')).status).toBe(404);
  });

  it('lists all rounds with numbers only (D-45)', async () => {
    const ov = await anna.call('GET', `/api/matches/${matchId}`);
    const res = await anna.call('GET', `/api/matches/${matchId}/rounds`);
    expect(res.status).toBe(200);
    expect(res.body.rounds.map((r: any) => r.number)).toEqual([2, 1]);
    const [current, past] = res.body.rounds;
    expect(current.status).toBe('open');
    const revealed = await anna.call('GET', `/api/matches/${matchId}/rounds/${past.id}`);
    expect(past.storyCount).toBe(revealed.body.stories.length);
    expect(past.contributionCount).toBe(revealed.body.contributionCount);
    expect(past.authorCount).toBe(revealed.body.authorCount);
    expect(past.creatures).toEqual(revealed.body.stories.map((st: any) => st.creature));
    expect(res.body.totals.rounds).toBe(2);
    expect(res.body.totals.members).toBe(ov.body.members.length);
    // Never any text.
    expect(JSON.stringify(res.body)).not.toContain('Kühlschrank');
    const dora = await login('dora@example.org');
    expect((await dora.call('GET', `/api/matches/${matchId}/rounds`)).status).toBe(403);
  });

  it('rejects outsiders', async () => {
    const eve = await login('eve@example.org');
    expect((await eve.call('GET', `/api/matches/${matchId}`)).status).toBe(403);
  });
});

describe('carry-over', () => {
  it('moves a story with only its beginning into the next round', async () => {
    const dave = await login('dave@example.org');
    const create = await dave.call('POST', '/api/matches', {
      name: 'Kleine Runde',
      nickname: 'Dave',
      language: 'en',
      rhythm: 'weekly',
      weekday: 1,
      time: '09:00',
      timeZone: 'Europe/Berlin',
      themePack: null,
      inspirationMode: 'predefined',
      inspirations: ['The cat said …'],
    });
    expect(create.status).toBe(201);
    const id = create.body.matchId;
    const editor = await dave.call('GET', `/api/matches/${id}/own-story`);
    expect(editor.body.inspiration.text).toBe('The cat said …');
    await startOwnStory(dave, id, 'The cat said nothing. Then it left');
    clock.set(new Date(new Date(create.body.firstRevealAt).getTime() + 1000));
    await tick(0);
    const ov = await dave.call('GET', `/api/matches/${id}`);
    expect(ov.body.round.number).toBe(2);
    expect(ov.body.ownStory.started).toBe(true);
    expect(ov.body.stories[0].contributionCount).toBe(1);
  });
});

describe('daily rhythm (D-36)', () => {
  it('reveals every day at the chosen time and starts the next round', async () => {
    const hal = await login('hal@example.org');
    const create = await hal.call('POST', '/api/matches', {
      name: 'Tagesrunde',
      nickname: 'Hal',
      language: 'de',
      rhythm: 'daily',
      time: '20:00',
      timeZone: 'Europe/Berlin',
      themePack: null,
      inspirationMode: 'random',
    });
    expect(create.status).toBe(201);
    const id = create.body.matchId;
    const first = new Date(create.body.firstRevealAt);
    // At least 6 hours ahead, at 20:00 Berlin time, within the next two days.
    expect(first.getTime() - clock.now().getTime()).toBeGreaterThan(6 * 3600_000);
    expect(first.getTime() - clock.now().getTime()).toBeLessThanOrEqual(30 * 3600_000 + 60_000);
    expect(new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', hour: '2-digit', minute: '2-digit' }).format(first)).toBe('20:00');
    const ov = await hal.call('GET', `/api/matches/${id}`);
    expect(ov.body.match.settings.rhythm).toBe('daily');
    expect(ov.body.match.settings.weekday).toBeNull();

    await startOwnStory(hal, id, 'Hal fängt an. Der Mond war zu spät.');
    clock.set(new Date(first.getTime() + 1000));
    await tick(0);
    const next = await hal.call('GET', `/api/matches/${id}`);
    expect(next.body.round.number).toBe(2);
    expect(new Date(next.body.round.revealAt).getTime() - first.getTime()).toBe(24 * 3600_000);
  });
});

describe('ending a match early (D-38)', () => {
  it('lets only the game master end it: reveal with grace, then no new round', async () => {
    const ida = await login('ida@example.org');
    const jon = await login('jon@example.org');
    const create = await ida.call('POST', '/api/matches', {
      name: 'Kurze Runde',
      nickname: 'Ida',
      language: 'de',
      rhythm: 'weekly',
      weekday: 3,
      time: '19:00',
      timeZone: 'Europe/Berlin',
      themePack: null,
      inspirationMode: 'random',
    });
    const id = create.body.matchId;
    expect((await jon.call('POST', `/api/invites/${create.body.inviteCode}/join`, { nickname: 'Jon' })).status).toBe(200);
    await startOwnStory(ida, id, 'Ida fängt an. Die Uhr lief rückwärts.');
    await startOwnStory(jon, id, 'Jon fängt an. Der Hund konnte pfeifen.');
    // Jon is writing in Ida's story when the match ends.
    const s = await jon.call('GET', `/api/matches/${id}/suggestion`);
    await jon.call('POST', `/api/stories/${s.body.suggestion.storyId}/reserve`);

    expect((await jon.call('POST', `/api/matches/${id}/end`)).status).toBe(403);
    expect((await ida.call('POST', `/api/matches/${id}/end`)).status).toBe(200);
    await tick(0);
    const during = await ida.call('GET', `/api/matches/${id}`);
    expect(during.body.match.endRequested).toBe(true);
    expect(during.body.round.status).toBe('grace');

    await tick(11 * 60_000);
    const after = await ida.call('GET', `/api/matches/${id}`);
    expect(after.body.match.status).toBe('finished');
    expect(after.body.round).toBeNull();
    expect(after.body.revealedRounds).toHaveLength(1);
    expect((await ida.call('POST', `/api/matches/${id}/end`)).status).toBe(409);
  });
});

describe('account deletion', () => {
  it('anonymizes contributions, removes personal data and passes on the game master role', async () => {
    const fay = await login('fay@example.org');
    const gus = await login('gus@example.org');
    const create = await fay.call('POST', '/api/matches', {
      name: 'Abschied',
      nickname: 'Fay',
      language: 'de',
      rhythm: 'once',
      endDate: '2026-12-31',
      time: '19:00',
      timeZone: 'Europe/Berlin',
      themePack: null,
      inspirationMode: 'random',
    });
    expect(create.status).toBe(201);
    const id = create.body.matchId;
    expect((await gus.call('POST', `/api/invites/${create.body.inviteCode}/join`, { nickname: 'Gus' })).status).toBe(200);
    await startOwnStory(fay, id, 'Fay fängt an. Der Nebel kam von Osten.');
    await startOwnStory(gus, id, 'Gus fängt an. Niemand hatte die Tür abgeschlossen.');
    await tick(31_000);

    // Fay holds a reservation with a draft when she deletes her account.
    const s = await fay.call('GET', `/api/matches/${id}/suggestion`);
    const res = await fay.call('POST', `/api/stories/${s.body.suggestion.storyId}/reserve`);
    await fay.call('PUT', `/api/reservations/${res.body.reservationId}/draft`, { body: 'Fays Entwurf', revision: 0 });

    const fayId = (await fay.call('GET', '/api/me')).body.id;
    const exported = await fay.call('GET', '/api/me/export');
    expect(exported.status).toBe(200);
    expect(exported.body.account.email).toBe('fay@example.org');
    expect(exported.body.contributions.map((c: any) => c.body)).toContain('Fay fängt an. Der Nebel kam von Osten.');
    expect(JSON.stringify(exported.body)).not.toContain('Gus fängt an');

    expect((await fay.call('POST', '/api/me/delete', {})).status).toBe(400);
    expect((await fay.call('POST', '/api/me/delete', { confirm: true })).status).toBe(200);
    expect((await fay.call('GET', '/api/me')).status).toBe(401);

    // Gus is game master now, Fay's story stays and the reserved story is free again.
    const ov = await gus.call('GET', `/api/matches/${id}`);
    expect(ov.body.members).toEqual([{ nickname: 'Gus', role: 'game_master', isMe: true }]);
    expect(ov.body.stories.map((st: any) => st.starterNickname).sort()).toEqual(['Gus', 'ehemaliges Mitglied']);
    expect(ov.body.stories.every((st: any) => st.status === 'free')).toBe(true);
    expect(JSON.stringify(ov.body)).not.toContain('Fay');

    // After the reveal the text is there, without the name.
    clock.set(new Date(new Date(create.body.firstRevealAt).getTime() + 1000));
    await tick(0);
    const after = await gus.call('GET', `/api/matches/${id}`);
    const round = await gus.call('GET', `/api/matches/${id}/rounds/${after.body.revealedRounds[0].id}`);
    const fayStory = round.body.stories.find((st: any) => st.starterNickname === 'ehemaliges Mitglied');
    const full = await gus.call('GET', `/api/stories/${fayStory.id}`);
    expect(full.body.contributions[0].body).toBe('Fay fängt an. Der Nebel kam von Osten.');
    expect(full.body.contributions[0].authorNickname).toBe('ehemaliges Mitglied');

    // Logging in again with the same address creates a new, empty account.
    const again = await login('fay@example.org');
    const me = await again.call('GET', '/api/me');
    expect(me.body.id).not.toBe(fayId);
    expect((await again.call('GET', `/api/matches/${id}`)).status).toBe(403);
  });
});
