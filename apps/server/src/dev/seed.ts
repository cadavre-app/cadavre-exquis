/**
 * Demo data for local development: a match "Die Montagsrunde" with demo
 * players, one revealed round and a running round. Created on first start
 * when the database is empty (DEV_SEED, default on outside production).
 *
 * Demo players are clearly marked (users.is_demo) and only exist locally.
 * Their texts are fixed sample sentences written for this file, not generated.
 */
import { and, eq, isNull, sql } from 'drizzle-orm';
import { DEFAULT_NOTIFY_PREFS } from '@cadavre/contract';
import { computeFold } from '@cadavre/domain';
import { nextWeeklyReveal } from '@cadavre/domain/schedule';
import type { AppContext } from '../context.js';
import type { DbOrTx } from '../db/client.js';
import {

  comments,
  contributions,
  groups,
  matches,
  memberships,
  reactions,
  reservations,
  rounds,
  stories,
  users,
} from '../db/schema.js';
import { addActivity, currentRound, publishOverview } from '../game/common.js';
import { rankedFor } from '../game/writing.js';

const DEMO_INVITE = 'demo';

/** Sample sentences for demo players (German and English). */
const OPENERS: Record<'de' | 'en', string[]> = {
  de: [
    'Am Heiligabend klingelte es, und vor der Tür stand ein Elch mit Rollkoffer. Er fragte höflich, ob hier noch ein Zimmer frei sei.',
    'Der Weihnachtsbaum hatte dieses Jahr eine eigene Meinung zu Lametta. Er schüttelte sich jedes Mal, wenn jemand welches aufhängen wollte.',
    'Unter dem Mistelzweig wartete nicht etwa der Weihnachtsmann, sondern der Hausmeister. Er hielt eine Liste mit Beschwerden in der Hand.',
  ],
  en: [
    'On Christmas Eve the doorbell rang, and on the doorstep stood a moose with a trolley case. He politely asked whether a room was still free.',
    'This year, the Christmas tree had strong opinions about tinsel. It shook itself every time someone tried to hang some.',
    'Waiting under the mistletoe was not Santa, but the caretaker. He was holding a list of complaints.',
  ],
};

const CONTINUATIONS: Record<'de' | 'en', string[]> = {
  de: [
    'Niemand wusste, was darauf zu sagen war. Also kochte Oma erst einmal Kakao für alle.',
    'Das war der Moment, in dem die Katze beschloss, das Kommando zu übernehmen.',
    'Draußen fing es an zu schneien, allerdings nur über unserem Haus.',
    'Der Nachbar schaute über den Zaun und rief: „Das hatten wir letztes Jahr auch!“',
    'Leider hatte niemand die Bedienungsanleitung aufgehoben. Sie lag vermutlich im Altpapier.',
    'Also gründeten wir einen Verein. Der erste Beschluss: Es gibt nie wieder Rosenkohl.',
  ],
  en: [
    'Nobody knew what to say to that. So Grandma made cocoa for everyone first.',
    'That was the moment the cat decided to take command.',
    'Outside it began to snow, but only above our house.',
    'The neighbour looked over the fence and shouted: “We had that last year too!”',
    'Sadly, nobody had kept the instruction manual. It was probably in the recycling.',
    'So we founded a club. First resolution: never again Brussels sprouts.',
  ],
};

function pick<T>(list: T[], i: number): T {
  return list[i % list.length]!;
}

async function insertContribution(
  db: DbOrTx,
  storyId: string,
  seq: number,
  authorId: string,
  body: string,
  at: Date,
) {
  await db.insert(contributions).values({
    storyId,
    seq,
    authorId,
    body,
    fold: computeFold(body).text,
    status: 'final',
    createdAt: at,
    finalAt: at,
  });
}

export async function seedIfEmpty(ctx: AppContext): Promise<boolean> {
  const count = (await ctx.db.select({ n: sql<number>`count(*)` }).from(users))[0]?.n ?? 0;
  if (Number(count) > 0) return false;
  await seedDemo(ctx);
  return true;
}

export async function seedDemo(ctx: AppContext): Promise<void> {
  const now = ctx.clock.now();
  const h = (hours: number) => new Date(now.getTime() - hours * 3600_000);

  await ctx.db.transaction(async (tx) => {
    const mk = async (name: string, demo: boolean) =>
      (await tx.insert(users).values({ displayName: name, isDemo: demo, locale: 'de', createdAt: h(200) }).returning())[0]!;
    const anna = await mk('Anna', true);
    const ben = await mk('Ben', true);
    const carla = await mk('Carla', true);
    const erik = await mk('Erik', true);
    // A regular (non-demo) user for trying the invite flow with the development login.
    await mk('Dani', false);

    const group = (
      await tx.insert(groups).values({ name: 'Die Montagsrunde', inviteCode: DEMO_INVITE, createdBy: anna.id, createdAt: h(200) }).returning()
    )[0]!;
    for (const [u, role] of [
      [anna, 'game_master'],
      [ben, 'player'],
      [carla, 'player'],
      [erik, 'player'],
    ] as const) {
      await tx.insert(memberships).values({
        groupId: group.id,
        userId: u.id,
        nickname: u.displayName,
        role,
        notifyPrefs: DEFAULT_NOTIFY_PREFS,
        joinedAt: h(199),
      });
    }

    const match = (
      await tx
        .insert(matches)
        .values({
          groupId: group.id,
          name: 'Die Montagsrunde',
          language: 'de',
          rhythm: 'weekly',
          weekday: 7,
          time: '19:00',
          timeZone: 'Europe/Berlin',
          themePack: 'winter',
          inspirationMode: 'random',
          createdBy: anna.id,
          createdAt: h(200),
        })
        .returning()
    )[0]!;

    // Round 1: already revealed, so the reveal screens can be tried at once.
    const r1Reveal = h(20);
    const round1 = (
      await tx
        .insert(rounds)
        .values({ matchId: match.id, number: 1, startsAt: h(190), revealAt: r1Reveal, status: 'revealed', revealedAt: r1Reveal })
        .returning()
    )[0]!;
    await addActivity(tx, { matchId: match.id, roundId: round1.id, type: 'round_started', data: { number: 1 }, at: h(190) });

    const s1 = (
      await tx
        .insert(stories)
        .values({
          matchId: match.id,
          roundId: round1.id,
          starterId: erik.id,
          inspirationId: 'winter.mistletoe',
          inspirationText: 'Unter dem Mistelzweig wartete nicht etwa der Weihnachtsmann, sondern …',
          createdAt: h(180),
        })
        .returning()
    )[0]!;
    await insertContribution(
      tx,
      s1.id,
      1,
      erik.id,
      'Unter dem Mistelzweig wartete nicht etwa der Weihnachtsmann, sondern ein Pinguin im Smoking. Er stellte sich als Herbert vor und hielt einen Brief in der Flosse.',
      h(180),
    );
    await insertContribution(
      tx,
      s1.id,
      2,
      ben.id,
      'Der Brief kam vom Finanzamt: Steuern auf Eiswürfel, rückwirkend ab 1998. Seitdem schläft im ganzen Haus niemand mehr ruhig.',
      h(150),
    );
    await insertContribution(
      tx,
      s1.id,
      3,
      carla.id,
      'Nur Tante Herta schlief wie ein Murmeltier. Sie hatte schon immer ein Herz für Formulare und für Männer in Uniform.',
      h(120),
    );
    await insertContribution(
      tx,
      s1.id,
      4,
      anna.id,
      'Als Herbert am nächsten Morgen den Kaffee servierte, war alles klar. Herta hat inzwischen gekündigt und ist mit dem Pinguin verlobt.',
      h(60),
    );
    await tx.insert(comments).values([
      { storyId: s1.id, userId: ben.id, body: 'Sorry für das Finanzamt. Ich kannte ja nur den Satz mit dem Brief!', createdAt: h(19) },
      { storyId: s1.id, userId: carla.id, body: 'Herta und Herbert – das Traumpaar des Jahres.', createdAt: h(18.8) },
      { storyId: s1.id, userId: erik.id, body: 'Ich will wissen, wie die Hochzeit wird. Nächste Runde?', createdAt: h(18.5) },
    ]);
    await tx.insert(reactions).values([
      { storyId: s1.id, userId: ben.id, emoji: '😄' },
      { storyId: s1.id, userId: carla.id, emoji: '😄' },
      { storyId: s1.id, userId: erik.id, emoji: '❤️' },
      { storyId: s1.id, userId: anna.id, emoji: '😮' },
    ]);

    const s2 = (
      await tx
        .insert(stories)
        .values({
          matchId: match.id,
          roundId: round1.id,
          starterId: ben.id,
          inspirationId: 'base.fairy-tale',
          inspirationText: 'Es war einmal ein Kühlschrank, der nachts heimlich …',
          createdAt: h(178),
        })
        .returning()
    )[0]!;
    await insertContribution(
      tx,
      s2.id,
      1,
      ben.id,
      'Es war einmal ein Kühlschrank, der nachts heimlich Sprachkurse belegte. Am Ende des Semesters sprach der Kühlschrank nur noch Französisch.',
      h(178),
    );
    await insertContribution(
      tx,
      s2.id,
      2,
      anna.id,
      'Meiner Tante war das ganz recht, sie wollte ohnehin ihr Schulfranzösisch auffrischen. Leider kannte der Kühlschrank nur Wörter für Käse.',
      h(100),
    );
    await insertContribution(
      tx,
      s2.id,
      3,
      erik.id,
      'Camembert, Roquefort, Comté – jeden Morgen ein neues Gedicht. Die Milch wurde vor Rührung sauer.',
      h(70),
    );

    const s3 = (
      await tx
        .insert(stories)
        .values({
          matchId: match.id,
          roundId: round1.id,
          starterId: carla.id,
          inspirationId: 'winter.tree',
          inspirationText: 'Der Weihnachtsbaum hatte dieses Jahr eine eigene Meinung zu …',
          createdAt: h(170),
          endedEarly: true,
        })
        .returning()
    )[0]!;
    await insertContribution(
      tx,
      s3.id,
      1,
      carla.id,
      'Der Weihnachtsbaum hatte dieses Jahr eine eigene Meinung zu Lichterketten. Er wollte nur noch blinken, wenn jemand Jazz spielte.',
      h(170),
    );
    await insertContribution(
      tx,
      s3.id,
      2,
      ben.id,
      'Also legte Opa seine alte Schallplatte auf. Was dann passierte, hat die Feuerwehr bis heute nicht ganz verstanden.',
      h(90),
    );
    await addActivity(tx, { matchId: match.id, roundId: round1.id, type: 'round_revealed', data: { number: 1, count: 3 }, at: r1Reveal });

    // Round 2: running, reveal next Sunday 19:00.
    const r2Reveal = nextWeeklyReveal(7, '19:00', 'Europe/Berlin', now, 6 * 3600_000);
    const round2 = (
      await tx
        .insert(rounds)
        .values({ matchId: match.id, number: 2, startsAt: r1Reveal, revealAt: r2Reveal })
        .returning()
    )[0]!;
    await addActivity(tx, {
      matchId: match.id,
      roundId: round2.id,
      type: 'round_started',
      data: { number: 2 },
      at: new Date(r1Reveal.getTime() + 2),
    });

    const authors = [anna, ben, carla];
    const storyIds: string[] = [];
    for (let i = 0; i < authors.length; i++) {
      const author = authors[i]!;
      const at = h(10 - i * 2);
      const st = (
        await tx
          .insert(stories)
          .values({
            matchId: match.id,
            roundId: round2.id,
            starterId: author.id,
            inspirationId: ['winter.doorbell', 'winter.tree', 'winter.mistletoe'][i],
            inspirationText: [
              'Am Heiligabend klingelte es, und vor der Tür stand …',
              'Der Weihnachtsbaum hatte dieses Jahr eine eigene Meinung zu …',
              'Unter dem Mistelzweig wartete nicht etwa der Weihnachtsmann, sondern …',
            ][i]!,
            createdAt: at,
          })
          .returning()
      )[0]!;
      storyIds.push(st.id);
      await insertContribution(tx, st.id, 1, author.id, OPENERS.de[i]!, at);
      await addActivity(tx, { matchId: match.id, roundId: round2.id, type: 'story_started', actorId: author.id, storyId: st.id, at });
    }
    // Ben already continued Anna's story.
    await insertContribution(tx, storyIds[0]!, 2, ben.id, CONTINUATIONS.de[0]!, h(3));
    await addActivity(tx, {
      matchId: match.id,
      roundId: round2.id,
      type: 'contribution_added',
      actorId: ben.id,
      storyId: storyIds[0],
      at: h(3),
    });
    await addActivity(tx, { matchId: match.id, roundId: round2.id, type: 'member_joined', actorId: erik.id, at: h(1) });
  });
  ctx.log.info('Seeded demo data: match "Die Montagsrunde", invite code "demo".');
}

/**
 * Lets every demo player take one turn: start their own story if needed, then
 * continue one suggested story with a sample sentence. Development only.
 */
export async function demoTurn(ctx: AppContext, matchId: string): Promise<{ actions: string[] }> {
  const actions: string[] = [];
  const now = ctx.clock.now();
  const match = (await ctx.db.select().from(matches).where(eq(matches.id, matchId)))[0];
  if (!match) return { actions };
  const round = await currentRound(ctx.db, matchId);
  if (!round || round.status !== 'open') return { actions: ['round_closed'] };
  const demoMembers = await ctx.db
    .select({ userId: users.id, nickname: memberships.nickname })
    .from(memberships)
    .innerJoin(users, eq(users.id, memberships.userId))
    .where(and(eq(memberships.groupId, match.groupId), eq(users.isDemo, true)));
  const lang = match.language;
  let i = Math.floor(Math.random() * 100);

  for (const m of demoMembers) {
    await ctx.db.transaction(async (tx) => {
      const own = await tx
        .select({ id: stories.id })
        .from(stories)
        .where(and(eq(stories.roundId, round.id), eq(stories.starterId, m.userId)));
      if (!own.length) {
        const st = (
          await tx
            .insert(stories)
            .values({ matchId, roundId: round.id, starterId: m.userId, inspirationText: '', createdAt: now })
            .returning()
        )[0]!;
        await insertContribution(tx, st.id, 1, m.userId, pick(OPENERS[lang === 'fr' ? 'en' : lang], i++), now);
        await addActivity(tx, { matchId, roundId: round.id, type: 'story_started', actorId: m.userId, storyId: st.id, at: now });
        actions.push(`${m.nickname} started a story`);
        return;
      }
      const busy = await tx
        .select({ id: reservations.id })
        .from(reservations)
        .where(and(eq(reservations.userId, m.userId), eq(reservations.matchId, matchId), isNull(reservations.endedAt)));
      if (busy.length) return;
      const ranked = await rankedFor(tx, round.id, m.userId);
      const target = ranked.ranked[0];
      if (!target) return;
      const seq = (await tx.select({ n: sql<number>`count(*)` }).from(contributions).where(eq(contributions.storyId, target.id)))[0]!.n;
      await insertContribution(tx, target.id, Number(seq) + 1, m.userId, pick(CONTINUATIONS[lang === 'fr' ? 'en' : lang], i++), now);
      await addActivity(tx, { matchId, roundId: round.id, type: 'contribution_added', actorId: m.userId, storyId: target.id, at: now });
      actions.push(`${m.nickname} continued a story`);
    });
  }
  publishOverview(ctx, matchId);
  return { actions };
}

