/**
 * The creature kit (D-44). Every creature is built from the parts of the
 * original corpse ("Die vorzügliche Leiche"), only resized, recoloured and
 * recombined: trapezoid torso with seam and patch, steel thigh and shin with
 * knee disc, the corpse foot, capsule arms with round hands, plate necks, the
 * rounded head plate with yellow antenna, X eyes, live eyes and the stitched
 * mouth. The animal only gives the proportions. Each creature has its own
 * skeleton; all of them move with the same engine (engine.ts).
 */
import type { CreatureKind } from '@cadavre/contract';
import { type Bone, type Eye, type FlatBone, type Mat, type Shape, apply, flatten, mirror, mul, trs } from './engine';

export type SkinKind = CreatureKind | 'leiche';

// ------------------------------------------------------------------ primitives

const INK = '#1b1b1f';
const DASH = '#6b2fd6';
const STEEL = '#d5d9e0';
const PEACH = '#fde3cf';
const MINT = '#d8f1e4';
const LILAC = '#e9defc';
const YEL = '#f5c542';
const RED = '#ef6f5e';
const KNEE = '#eef0f4';
const FOOT = '#c3c8d1';

interface Stroke {
  c?: string;
  w?: number;
  da?: string;
}
const DSH: Stroke = { c: DASH, da: '6 5' };

const f1 = (n: number) => +n.toFixed(1);
export const E = (cx: number, cy: number, rx: number, ry?: number) => {
  const r2 = ry ?? rx;
  return `M${cx - rx} ${cy}a${rx} ${r2} 0 1 0 ${2 * rx} 0a${rx} ${r2} 0 1 0 ${-2 * rx} 0Z`;
};
export const R = (x: number, y: number, w: number, h: number, r: number) => {
  r = Math.min(r, w / 2, h / 2);
  return `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z`;
};
export const S = (d: string, f?: string, o?: Stroke): Shape => ({ d, f: f || 'none', c: o?.c ?? INK, w: o?.w ?? 2.5, da: o?.da ?? 'none' });
const L = (d: string, o?: Stroke) => S(d, 'none', { w: 2, ...o });
/** Capsule from the joint down (+y) or up (-y) by len. */
const cap = (len: number, w: number, f?: string, o?: Stroke) =>
  S(len >= 0 ? R(-w / 2, -w / 2, w, len + w, w / 2) : R(-w / 2, len - w / 2, w, -len + w, w / 2), f, o);
const dashCap = (len: number, w: number) => [cap(len, w, 'none', DSH)];
const plate = (x: number, y: number, w: number, h: number, r: number, f: string, o?: Stroke) => S(R(x, y, w, h, r), f, o);
const bolt = (x: number, y: number, r = 2.6) => [
  S(E(x, y, r), STEEL, { w: 1.6 }),
  L(`M${x - r * 0.55} ${y - r * 0.55} L${x + r * 0.55} ${y + r * 0.55}`, { w: 1.2 }),
];
const xEye = (x: number, y: number, s: number) => L(`M${x - s / 2} ${y - s / 2} l${s} ${s} M${x + s / 2} ${y - s / 2} l${-s} ${s}`, { w: 2.8 });
const seam = (x1: number, y1: number, x2: number, y2: number) => L(`M${x1} ${y1} L${x2} ${y2}`, { da: '4 3', w: 1.8 });
const live = (x: number, y: number, r: number, lid: string): Eye => ({ x, y, r, lid });
const rot = (u: number, v: number, deg: number, x: number, y: number): [number, number] => {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [f1(x + u * c - v * s), f1(y + u * s + v * c)];
};

// ------------------------------------------------------------------ corpse parts

const P = {
  /** Torso: top half width t, bottom half width b, height h; origin bottom centre. */
  torso(t: number, b: number, h: number, c: string, o: { patch?: [number, number, number]; bolts?: boolean } = {}): Shape[] {
    const out = [S(`M${-t} ${-h} H${t} L${b} 0 H${-b} Z`, c), seam(-b - 2, 2, b + 2, 2)];
    if (o.patch) {
      const [x, y, k] = o.patch;
      out.push(
        S(
          `M${f1(x - 12 * k)} ${f1(y - 11 * k)} L${f1(x + 13 * k)} ${f1(y - 15 * k)} L${f1(x + 16 * k)} ${f1(y + 8 * k)} L${f1(x - 9 * k)} ${f1(y + 12 * k)} Z`,
          MINT,
          { w: 2 },
        ),
      );
    }
    if (o.bolts) out.push(...bolt(-t + 7, -h + 7), ...bolt(t - 7, -h + 7));
    return out;
  },
  thigh(len: number, w: number, d = false, c = STEEL): Shape[] {
    const path = `M${-w} 0 H${w} L${w - 1} ${len} H${-(w - 1)} Z`;
    if (d) return [S(path, 'none', DSH)];
    return [S(path, c), ...(w >= 6 ? [L(`M${-(w - 2)} ${f1(len / 3)} H${w - 2} M${-(w - 2)} ${f1((len * 2) / 3)} H${w - 2}`, { w: 1.6 })] : [])];
  },
  shin(len: number, w: number, k: number, d = false, c = STEEL): Shape[] {
    if (d) return [S(`M${-w} 0 L${-w} ${len} H${w} L${w} 0`, 'none', DSH)];
    return [
      S(`M${-w + 1} ${f1(6 * k)} L${-w} ${len} H${w} L${w - 1} ${f1(6 * k)} Z`, c),
      ...(w >= 6 ? [L(`M0 ${f1(10 * k)} V${len - 4}`, { c: '#ffffff' })] : []),
      ...P.knee(k),
    ];
  },
  knee(k: number): Shape[] {
    const a = (n: number) => f1(n * k);
    return [
      S(`M${a(-14)} 0 Q${a(-12)} ${a(-11)} 0 ${a(-11)} Q${a(12)} ${a(-11)} ${a(14)} 0 Q${a(12)} ${a(11)} 0 ${a(11)} Q${a(-12)} ${a(11)} ${a(-14)} 0 Z`, KNEE, {
        w: k < 0.6 ? 1.6 : 2.5,
      }),
      S(`M0 ${a(-7)} Q${a(-6)} 0 0 ${a(7)} Q${a(6)} 0 0 ${a(-7)} Z`, FOOT, { w: 1.4 }),
    ];
  },
  foot(k: number, d = false): Shape[] {
    const a = (n: number) => f1(n * k);
    const path = `M${a(-9)} 0 H${a(9)} L${a(10)} ${a(8)} Q${a(-4)} ${a(7)} ${a(-20)} ${a(14)} L${a(-21)} ${a(8)} Q${a(-17)} ${a(1)} ${a(-9)} 0 Z`;
    return [d ? S(path, 'none', DSH) : S(path, FOOT)];
  },
  tip: (len: number) => [S(E(0, len, 3), FOOT, { w: 1.8 })],
  arm: (len: number, c: string, d = false, w = 6) => (d ? dashCap(len, w) : [cap(len, w, c)]),
  hand: (c: string, r = 7, d = false) => [S(E(0, f1((6 * r) / 7), r), d ? 'none' : c, d ? { c: DASH, da: '5 4' } : { w: 2.2 })],
  pincer: (): Shape[] => [...P.ant(-2, 0, 160, 18, 0, 8), ...P.ant(2, 0, -160, 18, 0, 8)],
  wing: (len: number, c: string) => [S(`M-5 0 L-12 ${len} H12 L5 0 Z`, c), L(`M-6 ${f1(len / 3)} H6 M-8 ${f1((len * 2) / 3)} H8`, { w: 1.6 })],
  neckPlate: (c: string, w = 14) => [plate(-w / 2, -9, w, 10, 3, c, { w: 2 })],
  /** Yellow antenna (triangle with red ball) at x,y tilted by deg; reused as ear, horn, beak and pincer. */
  ant(x: number, y: number, deg: number, len: number, ball: number, base = len * 0.93): Shape[] {
    const q = (u: number, v: number) => rot(u, v, deg, x, y).join(' ');
    const out = [S(`M${q(-base / 2, 0)} L${q(0, -len)} L${q(base / 2, 0)} Z`, YEL)];
    if (ball) {
      const [bx, by] = rot(0, -len - 1, deg, x, y);
      out.push(S(E(bx, by, ball), RED, { w: 2 }));
    }
    return out;
  },
  mouth(mw: number, y: number, kind?: 'zip'): Shape[] {
    if (kind === 'zip')
      return [L(`M${-mw} ${y + 4} H${mw}`, { w: 2.5 }), L([-0.6, -0.2, 0.2, 0.6].map((u) => `M${f1(u * mw)} ${y} v8`).join(' '))];
    const stitches = [-0.66, -0.22, 0.22, 0.66]
      .map((u) => `M${f1(u * mw)} ${f1(y + 2 + 7 * (1 - u * u))} l${f1(u * 2)} 6`)
      .join(' ');
    return [L(`M${-mw} ${y} Q0 ${y + 14} ${f1(mw * 1.1)} ${y - 2}`, { w: 2.5 }), L(stitches)];
  },
};

// ------------------------------------------------------------------ skeleton helpers

interface Leg2 {
  x: number;
  y: number;
  a?: number;
  lo?: number;
  hi?: number;
  pair?: string;
  z?: number;
  th: number;
  sn: number;
  ka?: number;
  klo?: number;
  khi?: number;
  fa?: number;
  thigh: Shape[];
  shin: Shape[];
  foot: Shape[];
  ground?: [number, number];
}
const leg2 = (o: Leg2): Bone => ({
  n: 'hip',
  x: o.x,
  y: o.y,
  a: o.a ?? 0,
  lo: o.lo ?? -40,
  hi: o.hi ?? 40,
  pair: o.pair,
  z: o.z,
  s: o.thigh,
  k: [
    {
      n: 'knee',
      y: o.th,
      a: o.ka ?? 0,
      lo: o.klo ?? -50,
      hi: o.khi ?? 50,
      s: o.shin,
      z: o.z,
      k: [{ n: 'foot', y: o.sn, a: o.fa ?? 0, lo: -25, hi: 25, s: o.foot, z: o.z, foot: o.ground ?? [0, 10] }],
    },
  ],
});
interface Arm2 {
  x: number;
  y: number;
  a?: number;
  lo?: number;
  hi?: number;
  ea?: number;
  pair?: string;
  z?: number;
  up: number;
  low: number;
  upper: Shape[];
  lower: Shape[];
  hand: Shape[];
}
const arm2 = (o: Arm2): Bone => ({
  n: 'sh',
  x: o.x,
  y: o.y,
  a: o.a ?? 0,
  lo: o.lo ?? -15,
  hi: o.hi ?? 175,
  pair: o.pair,
  z: o.z ?? 1,
  s: o.upper,
  k: [
    {
      n: 'el',
      y: o.up,
      a: o.ea ?? 10,
      lo: -25,
      hi: 150,
      s: o.lower,
      z: o.z ?? 1,
      k: [{ n: 'hand', y: o.low, lo: -40, hi: 40, s: o.hand, z: o.z ?? 1 }],
    },
  ],
});
/** A chain of n segments of length len (negative = upwards), optionally ending in `last`. */
function chain(n: number, len: number, rests: number[], shapeFor: (i: number) => Shape[], last: Bone | null, lim = 30): Bone {
  let node = last;
  for (let i = n - 1; i >= 0; i--) {
    const rest = rests[i] ?? 0;
    node = { n: `seg${i}`, y: i === 0 ? 0 : len, a: rest, lo: rest - lim, hi: rest + lim, s: shapeFor(i), k: node ? [node] : [] };
  }
  return node!;
}

// ------------------------------------------------------------------ builder

interface TorsoSpec {
  t: number;
  b: number;
  h: number;
  c: string;
  patch?: [number, number, number];
  bolts?: boolean;
}
interface LegSpec {
  kind: 'pair' | 'quad' | 'one' | 'many' | 'tent' | 'frog';
  th?: number;
  sn?: number;
  w?: number;
  k?: number;
  fk?: number;
  c?: string;
  a?: number;
  lo?: number;
  hi?: number;
  ka?: number;
  klo?: number;
  khi?: number;
  fa?: number;
  z?: number;
  pair?: string;
  ground?: [number, number];
  dashRight?: boolean;
  /** many: attach heights (fraction of torso height), first angle, step, knee angle. */
  at?: number[];
  a0?: number;
  da?: number;
}
interface ArmSpec {
  up: number;
  low: number;
  c: string;
  hc?: string;
  hand?: 'round' | 'pincer' | 'wing';
  a?: number;
  lo?: number;
  hi?: number;
  dashRight?: boolean;
}
interface NeckSpec {
  n: number;
  c: string;
  c2?: string;
  w?: number;
  bend?: number[];
  lim?: number;
}
interface EyeSpec {
  x: number;
  y: number;
  r?: number;
  s?: number;
  X?: boolean;
}
interface HeadSpec {
  w: number;
  h: number;
  r: number;
  c: string;
  ant?: [number, number, number, number][];
  ears?: [number, number, number][];
  eyes?: EyeSpec[];
  mouth?: [number, number, 'zip'?];
  beak?: number;
  k?: Bone[];
}
interface Spec {
  torso: TorsoSpec;
  legs: LegSpec;
  arms?: ArmSpec;
  neck: NeckSpec;
  head: HeadSpec;
  tail?: { n?: number };
}

function head(o: HeadSpec): Bone {
  const top = -o.h - 2;
  const s: Shape[] = [];
  const f: Shape[] = [];
  const e: Eye[] = [];
  for (const [x, deg, len, ball] of o.ant ?? []) s.push(...P.ant(x, top + 2, deg, len, ball));
  for (const [x, y, r] of o.ears ?? []) s.push(S(E(x, y, r), o.c), S(E(x, y, r * 0.5), PEACH, { w: 2 }));
  s.push(plate(-o.w / 2, top, o.w, o.h, o.r, o.c));
  for (const q of o.eyes ?? []) {
    if (q.X) s.push(xEye(q.x, q.y, q.s ?? 8));
    else e.push(live(q.x, q.y, q.r ?? 6, o.c));
  }
  if (o.mouth) f.push(...P.mouth(o.mouth[0], o.mouth[1], o.mouth[2]));
  if (o.beak !== undefined) f.push(...P.ant(0, o.beak, 180, 12, 0, 14));
  return { n: 'head', lo: -28, hi: 28, z: 2, s, e, f, k: o.k ?? [] };
}

function legPair(o: LegSpec, x: number): Bone[] {
  const th = o.th ?? 28;
  const sn = o.sn ?? th;
  const w = o.w ?? 8;
  const k = o.k ?? Math.min(1, w / 10);
  const fk = o.fk ?? 1;
  const mk = (d: boolean) =>
    leg2({
      x,
      y: 4,
      a: o.a ?? 6,
      lo: o.lo ?? -15,
      hi: o.hi ?? 60,
      pair: o.pair ?? 'hip',
      z: o.z,
      th,
      sn,
      ka: o.ka,
      klo: o.klo ?? -55,
      khi: o.khi ?? 12,
      fa: o.fa,
      thigh: P.thigh(th, w, d, o.c),
      shin: P.shin(sn, w - 1, k, d, o.c),
      foot: P.foot(fk, d),
      ground: o.ground ?? [0, f1(14 * fk)],
    });
  return [mk(false), mirror(mk(!!o.dashRight))];
}

const LEGS: Record<LegSpec['kind'], (T: TorsoSpec, o: LegSpec) => Bone[]> = {
  pair: (T, o) => legPair(o, -T.b * 0.45),
  quad: (T, o) => [...legPair({ pair: 'outer', z: 1, ...o }, -T.b * 0.78), ...legPair({ pair: 'inner', z: -1, ...o }, -T.b * 0.3)],
  one: (_T, o) => {
    const th = o.th ?? 44;
    const w = o.w ?? 6;
    return [
      leg2({
        x: 0,
        y: 4,
        a: 6,
        lo: -20,
        hi: 30,
        th,
        sn: o.sn ?? th,
        ka: -14,
        klo: -60,
        khi: 10,
        thigh: P.thigh(th, w),
        shin: P.shin(o.sn ?? th, w - 1, o.k ?? 0.6),
        foot: P.foot(o.fk ?? 1),
        ground: [0, f1(14 * (o.fk ?? 1))],
      }),
    ];
  },
  /** Insect and spider legs: pairs out of the torso sides. */
  many: (T, o) => {
    const th = o.th ?? 20;
    const sn = o.sn ?? 26;
    const w = o.w ?? 4;
    const ka = o.ka ?? -110;
    const legs: Bone[] = (o.at ?? []).map((f, i) => {
      const a0 = (o.a0 ?? 130) - i * (o.da ?? 22);
      return {
        n: 'coxa',
        x: -(T.b + (T.t - T.b) * f) + 3,
        y: -T.h * f,
        a: a0,
        lo: a0 - 30,
        hi: a0 + 30,
        pair: `leg${i}`,
        s: P.thigh(th, w),
        k: [{ n: 'tibia', y: th, a: ka, lo: ka - 40, hi: ka + 40, s: [...P.shin(sn, w - 1, 0.4), ...P.tip(sn)], foot: [0, sn + 3] }],
      };
    });
    return [...legs, ...legs.map(mirror)];
  },
  tent: (T, o) =>
    [-0.85, -0.5, -0.17, 0.17, 0.5, 0.85].map((f, i) => {
      const side = f < 0 ? 1 : -1;
      const t = chain(
        4,
        13,
        [side * 8, -side * 18, side * 22, -side * 26],
        (j) => [...P.thigh(13, 6 - j, false, j % 2 ? (o.c ?? STEEL) : STEEL), ...P.knee(0.32)],
        null,
        32,
      );
      return { ...t, x: T.b * f, y: 0, pair: `tent${Math.min(i, 5 - i)}`, foot: [0, 14] as [number, number] };
    }),
  frog: (T, o) => legPair({ a: 70, lo: 30, hi: 110, ka: -120, klo: -150, khi: -60, fa: 60, z: -1, ground: [-12, 12], ...o }, -T.b * 0.85),
};

function armPair(T: TorsoSpec, o: ArmSpec): Bone[] {
  const hand = (d: boolean) =>
    o.hand === 'pincer' ? (d ? P.hand('none', 6, true) : P.pincer()) : o.hand === 'wing' ? [] : P.hand(o.hc ?? o.c, 7, d);
  const lower = (d: boolean) => (o.hand === 'wing' ? (d ? dashCap(o.low, 10) : P.wing(o.low, o.c)) : P.arm(o.low, o.c, d));
  const mk = (d: boolean) =>
    arm2({
      x: -T.t + 2,
      y: -T.h + 8,
      a: o.a ?? 26,
      lo: o.lo,
      hi: o.hi,
      pair: 'sh',
      up: o.up,
      low: o.low,
      upper: P.arm(o.up, o.c, d),
      lower: lower(d),
      hand: hand(d),
    });
  return [mk(false), mirror(mk(!!o.dashRight))];
}

/** Neck: n stacked plates (one plate = the corpse neck), the head on top. */
function neckOf(T: TorsoSpec, o: NeckSpec, hd: Bone): Bone {
  const n = chain(o.n, -9, o.bend ?? [], (i) => P.neckPlate(i % 2 ? (o.c2 ?? o.c) : o.c, o.w), { ...hd, y: -7 }, o.lim ?? 18);
  return { ...n, n: 'neck', s: [...P.neckPlate(o.c, o.w), seam(-T.t - 3, 0, T.t + 3, 0)], x: 0, y: -T.h };
}

function tailOf(T: TorsoSpec, n = 4): Bone {
  const t = chain(
    n,
    12,
    [-60, 20, 25, 30],
    (i) => (i === n - 1 ? [...P.thigh(12, 3), S(E(0, 15, 4.5), RED, { w: 1.8 })] : [...P.thigh(12, 3), ...P.knee(0.25)]),
    null,
    35,
  );
  return { ...t, x: T.b * 0.8, y: -T.h * 0.25, z: -1 };
}

function build(o: Spec): Bone {
  const T = o.torso;
  return {
    n: 'body',
    lo: -10,
    hi: 10,
    k: [
      ...LEGS[o.legs.kind](T, o.legs),
      ...(o.tail ? [tailOf(T, o.tail.n)] : []),
      {
        n: 'torso',
        lo: -10,
        hi: 10,
        s: P.torso(T.t, T.b, T.h, T.c, T),
        k: [neckOf(T, o.neck, head(o.head)), ...(o.arms ? armPair(T, o.arms) : [])],
      },
    ],
  };
}

const steelLeg = (th: number, w: number, fk: number, extra: Partial<LegSpec> = {}): LegSpec => ({
  kind: 'pair',
  th,
  sn: th,
  w,
  k: Math.min(1, w / 10),
  fk,
  ...extra,
});
const many = (n: 3 | 4, th: number, sn: number, w: number, a0: number, da: number, ka: number): LegSpec => ({
  kind: 'many',
  at: n === 3 ? [0.8, 0.5, 0.2] : [0.85, 0.62, 0.38, 0.15],
  th,
  sn,
  w,
  a0,
  da,
  ka,
});

// ------------------------------------------------------------------ the original corpse

const LEICHE: Bone = {
  n: 'pelvis',
  lo: -14,
  hi: 14,
  k: [
    leg2({
      x: -14,
      y: 4,
      a: 6,
      lo: -12,
      hi: 70,
      pair: 'hip',
      th: 32,
      sn: 32,
      klo: -55,
      khi: 12,
      thigh: [S('M-10 0 H10 L9 30 H-9 Z', STEEL), L('M-8 10 H8 M-8 20 H8', { w: 1.6 })],
      shin: [
        S('M-8 6 L-9 32 H9 L8 6 Z', STEEL),
        L('M0 10 V28', { c: '#ffffff' }),
        S('M-14 0 Q-12 -11 0 -11 Q12 -11 14 0 Q12 11 0 11 Q-12 11 -14 0 Z', KNEE),
        S('M0 -7 Q-6 0 0 7 Q6 0 0 -7 Z', FOOT, { w: 1.6 }),
      ],
      foot: [S('M-9 0 H9 L10 8 Q-4 7 -20 14 L-21 8 Q-17 1 -9 0 Z', FOOT)],
      ground: [0, 14],
    }),
    leg2({
      x: 14,
      y: 4,
      a: -6,
      lo: -70,
      hi: 12,
      pair: 'hip',
      th: 32,
      sn: 32,
      klo: -12,
      khi: 55,
      thigh: [S('M-10 0 H10 L9 32 H-9 Z', 'none', DSH)],
      shin: [S('M-9 0 L-9 32 H9 L9 0', 'none', DSH)],
      foot: [S('M-9 0 H9 Q21 1 21 9 V14 H-9 Z', 'none', DSH)],
      ground: [0, 14],
    }),
    {
      n: 'torso',
      y: -2,
      lo: -18,
      hi: 18,
      s: [S('M-29 -88 H29 L36 0 H-36 Z', PEACH), seam(-38, 2, 38, 2), S('M-17 -64 L8 -68 L11 -45 L-14 -41 Z', MINT, { w: 2 })],
      k: [
        {
          n: 'neck',
          y: -88,
          lo: -22,
          hi: 22,
          s: [plate(-7, -9, 14, 10, 3, LILAC, { w: 2 }), seam(-32, 0, 32, 0)],
          k: [
            {
              n: 'head',
              y: -7,
              lo: -28,
              hi: 28,
              z: 2,
              s: [S('M-14 -62 L0 -92 L14 -62 Z', YEL), S(E(0, -93, 5), RED, { w: 2 }), plate(-34, -64, 68, 62, 24, LILAC), xEye(-14, -38, 10)],
              e: [live(13, -37, 8, LILAC)],
              f: [L('M-18 -18 Q0 -4 20 -20', { w: 2.5 }), L('M-12 -16 l-2 6 M-4 -12 l-1 6 M4 -11 l0 6 M12 -14 l1 6')],
            },
          ],
        },
        arm2({ x: -27, y: -80, a: 28, pair: 'sh', up: 30, low: 26, upper: [cap(30, 6, MINT)], lower: [cap(26, 6, MINT)], hand: [S(E(0, 6, 7), PEACH, { w: 2.2 })] }),
        arm2({
          x: 27,
          y: -80,
          a: -150,
          lo: -175,
          hi: 15,
          pair: 'sh',
          up: 30,
          low: 26,
          ea: -18,
          upper: [cap(30, 6, PEACH)],
          lower: [cap(26, 6, PEACH)],
          hand: [L('M0 10 L0 32', { c: '#3f8f5b', w: 2.5 }), S(E(0, 38, 7), '#ffffff', { w: 2 }), S(E(0, 38, 2.5), YEL, { w: 0 }), S(E(0, 6, 7), LILAC, { w: 2.2 })],
        }),
      ],
    },
  ],
};

// ------------------------------------------------------------------ skins

interface Skin {
  tree: Bone;
  /** Extra size factor for creatures that would otherwise look small (long necks). */
  zoom?: number;
}

const SKINS: Record<SkinKind, Skin> = {
  leiche: { tree: LEICHE },
  giraffenkaefer: {
    zoom: 1.18,
    tree: build({
      torso: { t: 30, b: 38, h: 42, c: MINT, patch: [-10, -22, 0.7] },
      legs: many(3, 18, 24, 4, 120, 22, -105),
      neck: { n: 5, c: LILAC, c2: PEACH, bend: [-6, 4, 4, 2, -4], lim: 12 },
      head: {
        w: 46,
        h: 38,
        r: 14,
        c: PEACH,
        ant: [
          [-10, -8, 18, 4.5],
          [10, 8, 18, 4.5],
        ],
        eyes: [
          { x: -13, y: -24, r: 6 },
          { x: 0, y: -26, r: 6 },
          { x: 13, y: -24, r: 6 },
        ],
        mouth: [9, -12],
      },
    }),
  },
  zyklopenmaus: {
    tree: build({
      torso: { t: 22, b: 32, h: 46, c: STEEL, bolts: true },
      legs: steelLeg(12, 8, 0.8, { khi: 20 }),
      arms: { up: 18, low: 16, c: MINT, hc: PEACH },
      neck: { n: 1, c: LILAC },
      head: {
        w: 62,
        h: 50,
        r: 22,
        c: LILAC,
        ears: [
          [-28, -48, 14],
          [28, -48, 14],
        ],
        ant: [[0, 0, 18, 4.5]],
        eyes: [{ x: 0, y: -30, r: 13 }],
        mouth: [14, -14],
      },
      tail: { n: 4 },
    }),
  },
  spinnenpferd: {
    tree: build({
      torso: { t: 30, b: 34, h: 50, c: PEACH, patch: [10, -30, 0.8] },
      legs: many(4, 26, 30, 4, 140, 25, -115),
      neck: { n: 2, c: MINT, bend: [-10, -10] },
      head: {
        w: 34,
        h: 72,
        r: 14,
        c: MINT,
        ant: [
          [-9, -14, 16, 0],
          [9, 14, 16, 0],
        ],
        eyes: [
          { x: -7, y: -52, s: 8, X: true },
          { x: 7, y: -52, r: 6 },
        ],
        mouth: [9, -16, 'zip'],
      },
      tail: { n: 3 },
    }),
  },
  krakeneule: {
    tree: build({
      torso: { t: 22, b: 30, h: 66, c: LILAC, patch: [-4, -34, 0.8] },
      legs: { kind: 'tent', c: PEACH },
      arms: { up: 10, low: 30, c: MINT, hand: 'wing', a: 18, lo: -10, hi: 130 },
      neck: { n: 1, c: PEACH },
      head: {
        w: 64,
        h: 44,
        r: 20,
        c: PEACH,
        ant: [
          [-22, -35, 18, 4.5],
          [22, 35, 18, 4.5],
        ],
        eyes: [
          { x: -14, y: -26, r: 10 },
          { x: 14, y: -26, r: 10 },
        ],
        beak: -6,
      },
    }),
  },
  froschgerippe: {
    tree: build({
      torso: { t: 40, b: 28, h: 36, c: MINT, bolts: true },
      legs: { ...steelLeg(26, 8, 0.9), kind: 'frog' },
      arms: { up: 22, low: 20, c: PEACH, dashRight: true },
      neck: { n: 1, c: LILAC },
      head: {
        w: 72,
        h: 30,
        r: 12,
        c: MINT,
        mouth: [22, -14],
        k: [
          {
            n: 'eyeL',
            x: -20,
            y: -30,
            lo: -25,
            hi: 25,
            pair: 'eye',
            s: [...P.neckPlate(LILAC), plate(-7, -18, 14, 10, 3, LILAC, { w: 2 }), S(E(0, -26, 11), MINT)],
            e: [live(0, -26, 8, MINT)],
          },
          { n: 'eyeR', x: 20, y: -30, lo: -25, hi: 25, pair: 'eye', s: [...P.neckPlate(LILAC), S(E(0, -18, 10), MINT), xEye(0, -18, 9)] },
        ],
      },
    }),
  },
  flaminggerippe: {
    zoom: 1.15,
    tree: build({
      torso: { t: 26, b: 14, h: 46, c: PEACH, patch: [4, -26, 0.7] },
      legs: { kind: 'one', th: 44, sn: 44, w: 6, k: 0.6, fk: 1 },
      arms: { up: 10, low: 26, c: LILAC, hand: 'wing', a: 18, lo: -10, hi: 130 },
      neck: { n: 6, c: LILAC, c2: MINT, bend: [-24, 22, 22, -18, -22, 10], lim: 16 },
      head: {
        w: 38,
        h: 32,
        r: 12,
        c: LILAC,
        ant: [[0, 0, 20, 4.5]],
        eyes: [
          { x: -8, y: -20, s: 8, X: true },
          { x: 8, y: -20, r: 6 },
        ],
        beak: -4,
      },
    }),
  },
  scherenmaus: {
    tree: build({
      torso: { t: 36, b: 36, h: 44, c: STEEL, bolts: true },
      legs: { ...steelLeg(20, 7, 0.6), kind: 'quad', lo: -25, hi: 45, klo: -45, khi: 20 },
      arms: { up: 22, low: 18, c: PEACH, hand: 'pincer', a: 40 },
      neck: { n: 2, c: MINT },
      head: {
        w: 50,
        h: 40,
        r: 18,
        c: PEACH,
        ears: [
          [-22, -40, 11],
          [22, -40, 11],
        ],
        eyes: [
          { x: -10, y: -24, r: 6.5 },
          { x: 10, y: -24, r: 6.5 },
        ],
        mouth: [9, -12],
      },
      tail: { n: 4 },
    }),
  },
  taucherkrake: {
    tree: build({
      torso: { t: 28, b: 32, h: 50, c: MINT, patch: [-8, -28, 0.8] },
      legs: { kind: 'tent', c: LILAC },
      arms: { up: 20, low: 18, c: PEACH, hand: 'pincer', a: 40 },
      neck: { n: 1, c: PEACH },
      head: {
        w: 62,
        h: 60,
        r: 30,
        c: STEEL,
        ant: [[0, 0, 22, 5]],
        eyes: [
          { x: -13, y: -32, r: 8 },
          { x: 13, y: -32, r: 8 },
        ],
        mouth: [12, -16, 'zip'],
      },
    }),
  },
  zyklopenspinne: {
    tree: build({
      torso: { t: 22, b: 30, h: 38, c: LILAC, bolts: true },
      legs: many(4, 22, 28, 4, 140, 25, -115),
      neck: { n: 1, c: MINT },
      head: {
        w: 54,
        h: 48,
        r: 20,
        c: PEACH,
        ant: [
          [-16, -25, 22, 4.5],
          [16, 25, 22, 4.5],
        ],
        eyes: [
          { x: 0, y: -28, r: 12 },
          { x: 18, y: -38, s: 6, X: true },
        ],
        mouth: [14, -12, 'zip'],
      },
    }),
  },
  kaeferleiche: {
    tree: build({
      torso: { t: 29, b: 36, h: 80, c: PEACH, patch: [-4, -56, 1] },
      legs: steelLeg(28, 10, 1),
      arms: { up: 28, low: 24, c: MINT, hc: LILAC, dashRight: true },
      neck: { n: 4, c: LILAC, c2: MINT, bend: [-6, 6, 6, -4] },
      head: {
        w: 42,
        h: 30,
        r: 12,
        c: MINT,
        ant: [
          [-8, -30, 28, 4.5],
          [8, 30, 28, 4.5],
        ],
        eyes: [
          { x: -9, y: -18, r: 6 },
          { x: 9, y: -18, r: 6 },
        ],
        mouth: [9, -8],
      },
    }),
  },
};

// ------------------------------------------------------------------ layout

/** View box of every creature: 260 x 260, ground line at y = 248. */
export const VIEW = 260;
export const GROUND = 248;

export interface Prepared {
  nodes: FlatBone[];
  /** Distance from the root to the ground in the rest pose. */
  base: number;
  /** Draw order (indices into nodes). */
  order: number[];
  /** Scale that fits the creature into the view. */
  fit: number;
}

const PREPARED = new Map<SkinKind, Prepared>();

/** Flattens and measures a creature once. */
export function prepare(kind: SkinKind): Prepared {
  const cached = PREPARED.get(kind);
  if (cached) return cached;
  const skin = SKINS[kind] ?? SKINS.leiche;
  const nodes = flatten(skin.tree);
  const mats: Mat[] = [];
  let base = 0;
  nodes.forEach((n, i) => {
    const pm: Mat = n.parent < 0 ? [1, 0, 0, 1, 0, 0] : mats[n.parent]!;
    mats[i] = mul(pm, trs(n.x ?? 0, n.y ?? 0, n.a ?? 0));
    if (n.foot) base = Math.max(base, apply(mats[i]!, n.foot[0], n.foot[1])[1]);
  });
  const order = nodes.map((_, i) => i).sort((a, b) => (nodes[a]!.z ?? 0) - (nodes[b]!.z ?? 0) || a - b);
  // Fit tall or wide creatures into the view (heads reach about 70 above their joint).
  let top = 0;
  let wide = 0;
  for (const m of mats) {
    top = Math.min(top, m[5]);
    wide = Math.max(wide, Math.abs(m[4]));
  }
  const fit = Math.min(1.25, 236 / (base - top + 62), 122 / (wide + 34)) * (skin.zoom ?? 1);
  const p = { nodes, base, order, fit };
  PREPARED.set(kind, p);
  return p;
}

export { INK };
