/**
 * Movement engine for all creatures ("Hampelwesen", D-44). A creature is a
 * skeleton: a tree of joints, each with an offset, a rest angle, limits, an
 * optional mirror partner and the shapes it carries. One set of functions moves
 * any such tree: damped springs, jumps, growing and shrinking, blinking, and
 * eyes that look around and sometimes roll. With "reduce motion" joints only
 * switch poses and there are no jumps or eye rolls.
 *
 * Tuning values live in puppet-config.json (edited on the admin page /labor).
 */
import defaults from './puppet-config.json';

export type PuppetConfig = typeof defaults;
export const DEFAULT_CONFIG: PuppetConfig = defaults;

export interface Shape {
  d: string;
  f: string;
  c: string;
  w: number;
  da: string;
}
export interface Eye {
  x: number;
  y: number;
  r: number;
  lid: string;
}
/** A joint of a skeleton tree. Angles in degrees, positive = clockwise. */
export interface Bone {
  n: string;
  x?: number;
  y?: number;
  a?: number;
  lo?: number;
  hi?: number;
  /** Joints with the same pair name (exactly two) move mirror-coupled. */
  pair?: string;
  /** Draw order; higher is in front. */
  z?: number;
  s?: Shape[];
  /** Live eyes, drawn after s. */
  e?: Eye[];
  /** Shapes drawn after the eyes. */
  f?: Shape[];
  k?: Bone[];
  /** Ground contact point in this joint's frame. */
  foot?: [number, number];
  flip?: boolean;
}
export interface FlatBone extends Bone {
  parent: number;
}

export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));

/** 2D affine matrices [a b c d e f]. */
export type Mat = [number, number, number, number, number, number];
export const mul = (m: Mat, n: Mat): Mat => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
  m[0] * n[4] + m[2] * n[5] + m[4],
  m[1] * n[4] + m[3] * n[5] + m[5],
];
export const trs = (x: number, y: number, deg: number): Mat => {
  const r = (deg * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return [c, s, -s, c, x, y];
};
export const apply = (m: Mat, x: number, y: number): [number, number] => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];

/** Flattens a skeleton tree into a list; children keep a parent index. */
export function flatten(root: Bone): FlatBone[] {
  const out: FlatBone[] = [];
  const walk = (n: Bone, parent: number) => {
    const i = out.length;
    out.push({ ...n, parent });
    (n.k ?? []).forEach((c) => walk(c, i));
  };
  walk(root, -1);
  return out;
}

/** Mirror copy of a subtree (left limb -> right limb). */
export function mirror(n: Bone): Bone {
  return { ...n, x: -(n.x ?? 0), a: -(n.a ?? 0), lo: -(n.hi ?? 30), hi: -(n.lo ?? -30), flip: !n.flip, k: (n.k ?? []).map(mirror) };
}

interface Joint {
  a: number;
  v: number;
  target: number;
  rest: number;
  min: number;
  max: number;
  k: number;
  z: number;
}

export class Sim {
  j: Joint[];
  pairs: [number, number][];
  y = 0;
  vy = 0;
  s = 1;
  vs = 0;
  sTarget = 1;
  lid = 0;
  lidTarget = 0;
  gx = 0;
  gy = 0;
  tgx = 0.3;
  tgy = 0;
  roll: { t: number; dir: number } | null = null;
  time = 0;
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private blinkTimer: ReturnType<typeof setTimeout> | undefined;
  private lookTimer: ReturnType<typeof setTimeout> | undefined;

  constructor(
    nodes: FlatBone[],
    private reduce: boolean,
    public cfg: PuppetConfig,
    private wake: () => void,
  ) {
    this.j = nodes.map((n) => ({ a: n.a ?? 0, v: 0, target: n.a ?? 0, rest: n.a ?? 0, min: n.lo ?? -30, max: n.hi ?? 30, k: 120, z: 0.5 }));
    const byPair: Record<string, number[]> = {};
    nodes.forEach((n, i) => {
      if (n.pair) (byPair[n.pair] ??= []).push(i);
    });
    this.pairs = Object.values(byPair).filter((p): p is [number, number] => p.length === 2);
    this.scheduleBlink();
    this.scheduleLook();
  }

  dispose() {
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    clearTimeout(this.blinkTimer);
    clearTimeout(this.lookTimer);
  }

  private later(ms: number, fn: () => void) {
    const id = setTimeout(() => {
      this.timers.delete(id);
      fn();
      this.wake();
    }, ms);
    this.timers.add(id);
  }

  private scheduleBlink() {
    this.blinkTimer = setTimeout(
      () => {
        this.lidTarget = 1;
        this.wake();
        this.blinkTimer = setTimeout(
          () => {
            this.lidTarget = 0;
            this.wake();
            this.scheduleBlink();
          },
          rnd(90, 160),
        );
      },
      rnd(this.cfg.blinkMin, this.cfg.blinkMax),
    );
  }

  private scheduleLook() {
    this.lookTimer = setTimeout(
      () => {
        if (!this.reduce && Math.random() < this.cfg.rollChance) this.roll = { t: this.time, dir: Math.random() < 0.5 ? 1 : -1 };
        else {
          this.tgx = rnd(-1, 1);
          this.tgy = rnd(-0.8, 0.8);
        }
        this.wake();
        this.scheduleLook();
      },
      rnd(this.cfg.lookMin, this.cfg.lookMax),
    );
  }

  private beat(energy: number) {
    const c = this.cfg;
    const sym = Math.random();
    const k = rnd(c.stiffnessMin, c.stiffnessMax);
    const z = rnd(c.dampingMin, c.dampingMax);
    const u = this.j.map(() => Math.random());
    for (const [l, r] of this.pairs) u[r] = sym * (1 - u[l]!) + (1 - sym) * u[r]!;
    this.j.forEach((q, i) => {
      const span = (q.max - q.min) * energy;
      const center = q.rest + (q.min + q.max - 2 * q.rest) * 0.5 * energy;
      q.target = clamp(center + (u[i]! - 0.5) * span, q.min, q.max);
      q.k = k * rnd(0.7, 1.3);
      q.z = z * rnd(0.8, 1.2);
      q.v += rnd(-1, 1) * c.kick * energy;
      if (this.reduce) {
        q.a = q.target;
        q.v = 0;
      }
    });
    this.tgx = rnd(-1, 1);
    this.tgy = rnd(-0.8, 0.8);
    if (!this.reduce && Math.random() < c.jumpChance) this.vy = -rnd(c.jumpMin, c.jumpMax) * energy;
    if (Math.random() < c.growChance) this.sTarget = rnd(c.sizeMin, c.sizeMax);
    else if (Math.random() < 0.5) this.sTarget = 1;
    if (this.reduce) this.s = this.sTarget;
    if (Math.random() < 0.25) {
      this.lidTarget = 1;
      this.later(rnd(120, 400), () => {
        this.lidTarget = 0;
      });
    }
  }

  private relax() {
    this.j.forEach((q) => {
      q.target = q.rest + rnd(-5, 5);
      q.k = rnd(40, 90);
      q.z = rnd(0.35, 0.7);
      if (this.reduce) {
        q.a = q.target;
        q.v = 0;
      }
    });
  }

  /** Starts a burst of one to beatsMax random moves with the given energy (0..1). */
  trigger(energy: number) {
    const c = this.cfg;
    this.timers.forEach(clearTimeout);
    this.timers.clear();
    const beats = 1 + Math.floor(Math.random() * Math.max(1, Math.round(c.beatsMax)));
    let at = 0;
    for (let b = 0; b < beats; b++) {
      const e = energy * rnd(0.6, 1);
      this.later(at, () => this.beat(e));
      at += rnd(c.beatGapMin, c.beatGapMax);
    }
    this.later(at + rnd(200, 600), () => this.relax());
  }

  /** Advances the simulation; returns whether anything is still moving. */
  step(dt: number): boolean {
    const c = this.cfg;
    const h = dt / 2;
    this.time += dt;
    for (let i = 0; i < 2; i++) {
      for (const q of this.j) {
        const acc = -q.k * (q.a - q.target) - 2 * q.z * Math.sqrt(q.k) * q.v;
        q.v += acc * h;
        q.a += q.v * h;
        if (q.a < q.min) {
          q.a = q.min;
          q.v *= -0.3;
        }
        if (q.a > q.max) {
          q.a = q.max;
          q.v *= -0.3;
        }
      }
      this.vy += c.gravity * h;
      this.y += this.vy * h;
      if (this.y > 0) {
        this.y = 0;
        this.vy = Math.abs(this.vy) > 60 ? -this.vy * c.bounce : 0;
      }
      const accS = -90 * (this.s - this.sTarget) - 2 * 0.45 * Math.sqrt(90) * this.vs;
      this.vs += accS * h;
      this.s += this.vs * h;
    }
    this.lid += (this.lidTarget - this.lid) * Math.min(1, dt * 30);
    if (this.roll) {
      const p = (this.time - this.roll.t) / (c.rollDuration / 1000);
      if (p >= 1) {
        this.roll = null;
        this.tgx = 0;
        this.tgy = -0.2;
      } else {
        const a = Math.PI / 2 + this.roll.dir * p * Math.PI * 2;
        this.gx = Math.cos(a) * 0.95;
        this.gy = Math.sin(a) * 0.95;
      }
    } else {
      const f = Math.min(1, dt * 22);
      this.gx += (this.tgx - this.gx) * f;
      this.gy += (this.tgy - this.gy) * f;
    }
    const moving = this.j.some((q) => Math.abs(q.v) > 0.5 || Math.abs(q.a - q.target) > 0.3);
    return (
      moving ||
      !!this.roll ||
      this.timers.size > 0 ||
      this.y < 0 ||
      Math.abs(this.vy) > 1 ||
      Math.abs(this.s - this.sTarget) > 0.002 ||
      Math.abs(this.vs) > 0.01 ||
      Math.abs(this.lid - this.lidTarget) > 0.01 ||
      Math.abs(this.gx - this.tgx) > 0.01 ||
      Math.abs(this.gy - this.tgy) > 0.01
    );
  }
}
