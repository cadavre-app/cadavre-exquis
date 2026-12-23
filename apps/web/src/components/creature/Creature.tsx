/**
 * A companion creature ("Hampelwesen", D-44) that hampers about when it is
 * tapped, when it appears and, with `nudge`, now and then by itself.
 * All creatures share one engine (engine.ts) and differ only in their
 * skeleton (kit.ts). The animation loop runs only while something moves.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { DEFAULT_CONFIG, type Mat, type PuppetConfig, type Shape, Sim, clamp, mul, rnd, trs } from './engine';
import { E, GROUND, INK, R, S, type SkinKind, VIEW, prepare } from './kit';

const TAPPED_KEY = 'cadavre.creatureTapped';

function everTapped(): boolean {
  try {
    return localStorage.getItem(TAPPED_KEY) === '1';
  } catch {
    return true;
  }
}

function rememberTap() {
  try {
    localStorage.setItem(TAPPED_KEY, '1');
  } catch {
    // Private mode: the hint just shows again next time.
  }
}

const reducedMotion = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export interface CreatureProps {
  kind: SkinKind;
  /** Width and height in CSS pixels. */
  size?: number;
  /** Accessible name of the tap target. */
  label: string;
  className?: string;
  /** Changing this value makes the creature move (e.g. a new story). */
  pokeKey?: string | number;
  /** Moves a little by itself now and then, as a hint that it can be tapped. */
  nudge?: boolean;
  /** Speech bubble shown until the user has tapped any creature once. */
  hint?: string;
  /** Engine settings that override puppet-config.json (admin page). */
  config?: Partial<PuppetConfig>;
}

export function Creature({ kind, size = 120, label, className = '', pokeKey, nudge = false, hint, config }: CreatureProps) {
  const simRef = useRef<Sim | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastRef = useRef(0);
  const cfgRef = useRef<PuppetConfig>({ ...DEFAULT_CONFIG, ...config });
  const [, setFrame] = useState(0);
  const [showHint, setShowHint] = useState(() => !!hint && !everTapped());
  const prepared = prepare(kind);

  const wake = useCallback(() => {
    if (rafRef.current !== null) return;
    lastRef.current = 0;
    const frame = (ts: number) => {
      const sim = simRef.current;
      if (!sim) return;
      const dt = lastRef.current ? Math.min((ts - lastRef.current) / 1000, 1 / 30) : 1 / 60;
      lastRef.current = ts;
      const active = sim.step(dt);
      setFrame((f) => (f + 1) % 1_000_000);
      rafRef.current = active ? requestAnimationFrame(frame) : null;
    };
    rafRef.current = requestAnimationFrame(frame);
  }, []);

  // Live config changes (admin sliders) apply to the running simulation.
  useEffect(() => {
    Object.assign(cfgRef.current, DEFAULT_CONFIG, config);
  }, [config]);

  useEffect(() => {
    const sim = new Sim(prepare(kind).nodes, reducedMotion(), cfgRef.current, wake);
    simRef.current = sim;
    return () => {
      sim.dispose();
      simRef.current = null;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    };
  }, [kind, wake]);

  // Appearing (or a new pokeKey) makes it hop.
  useEffect(() => {
    simRef.current?.trigger(1);
    wake();
  }, [kind, pokeKey, wake]);

  useEffect(() => {
    if (!nudge || reducedMotion()) return;
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const every = cfgRef.current.nudgeEvery;
      timer = setTimeout(
        () => {
          simRef.current?.trigger(cfgRef.current.nudgeEnergy);
          wake();
          schedule();
        },
        rnd(every * 0.7, every * 1.3),
      );
    };
    schedule();
    return () => clearTimeout(timer);
  }, [nudge, kind, wake]);

  const sim = simRef.current;
  const s = sim ? clamp(sim.s, 0.3, 1.4) : 1;
  const y = sim ? sim.y : 0;
  const lid = sim ? sim.lid : 0;
  const gx = sim ? sim.gx : 0.3;
  const gy = sim ? sim.gy : 0;
  const fs = s * prepared.fit;
  const rootM: Mat = [fs, 0, 0, fs, VIEW / 2, GROUND - prepared.base * fs + y];
  const mats: Mat[] = [];
  prepared.nodes.forEach((n, i) => {
    const a = sim ? sim.j[i]!.a : (n.a ?? 0);
    mats[i] = mul(n.parent < 0 ? rootM : mats[n.parent]!, trs(n.x ?? 0, n.y ?? 0, a));
  });

  const parts = prepared.order.map((i) => {
    const n = prepared.nodes[i]!;
    let m = mats[i]!;
    if (n.flip) m = mul(m, [-1, 0, 0, 1, 0, 0]);
    const shapes: Shape[] = [...(n.s ?? [])];
    for (const e of n.e ?? []) {
      const dx = (n.flip ? -gx : gx) * e.r * 0.45;
      const dy = gy * e.r * 0.45;
      shapes.push(S(E(e.x, e.y, e.r), '#ffffff', { w: 2.4 }));
      shapes.push(S(E(e.x + dx, e.y + dy, e.r * 0.42), INK, { w: 0 }));
      if (lid > 0.04) {
        const d = 2 * e.r + 2.6;
        shapes.push(S(R(e.x - e.r - 1.3, e.y - e.r - 1.3, d, d * Math.min(1, lid), e.r), e.lid, { w: 2.4 }));
      }
    }
    shapes.push(...(n.f ?? []));
    return { key: i, tf: `matrix(${m.map((v) => v.toFixed(3)).join(' ')})`, shapes };
  });

  return (
    <span className={`creature-wrap ${className}`}>
      {showHint && hint && (
        <span className="creature-hint" aria-hidden="true">
          {hint}
        </span>
      )}
      <button
        type="button"
        className="creature"
        aria-label={label}
        onClick={() => {
          simRef.current?.trigger(rnd(cfgRef.current.tapEnergyMin, 1));
          wake();
          if (showHint) setShowHint(false);
          rememberTap();
        }}
      >
        <svg width={size} height={size} viewBox={`0 0 ${VIEW} ${VIEW}`} aria-hidden="true">
          <ellipse cx={VIEW / 2} cy={GROUND + 2} rx={(40 * s * Math.max(0.35, 1 + y / 260)).toFixed(1)} ry="6" fill="#e7e7ec" />
          {parts.map((p) => (
            <g key={p.key} transform={p.tf}>
              {p.shapes.map((sh, j) => (
                <path
                  key={j}
                  d={sh.d}
                  fill={sh.f}
                  stroke={sh.w ? sh.c : 'none'}
                  strokeWidth={sh.w}
                  strokeDasharray={sh.da === 'none' ? undefined : sh.da}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              ))}
            </g>
          ))}
        </svg>
      </button>
    </span>
  );
}
