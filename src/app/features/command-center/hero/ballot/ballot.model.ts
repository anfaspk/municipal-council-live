import { rng } from '../../../../shared/ui/ornament';

export const STEPS = ['civil', 'face', 'swipe'] as const;
export type Step = (typeof STEPS)[number];
export type Screen = 'home' | Step;
export type Seg = '' | 'on' | 'done';

const DUR: Record<Screen, number> = {
  home: 1800,
  civil: 4000,
  face: 4000,
  swipe: 5000,
};
export const OK: Record<Step, number> = {
  civil: 1200,
  face: 1300,
  swipe: 1300,
};
export const START: Record<Step, number> = (() => {
  const s = {} as Record<Step, number>;
  let t = DUR.home;
  for (const k of STEPS) {
    s[k] = t;
    t += DUR[k];
  }
  return s;
})();
export const REST = START.swipe + DUR.swipe;
export const LOOP = REST + 25_000 - DUR.home;
const HOLD = 600;
const CUES: readonly number[] = [
  ...STEPS.flatMap((k) => [START[k], START[k] + OK[k]]),
  REST,
  REST + HOLD,
  LOOP,
];
export const nextCue = (t: number): number => CUES.find((c) => c > t) ?? LOOP;

export interface BallotFrame {
  screen: Screen;
  run: readonly boolean[];
  ok: readonly boolean[];
  seg: readonly Seg[];
}

export function ballotAt(t: number): BallotFrame {
  const over = t >= REST + HOLD;
  let screen: Screen = 'home';
  for (const k of STEPS) if (t >= START[k] && t < REST) screen = k;
  const run = STEPS.map((k) => !over && t >= START[k]);
  const ok = STEPS.map((k) => !over && t >= START[k] + OK[k]);
  const at = screen === 'home' ? -1 : STEPS.indexOf(screen);
  const seg = STEPS.map((_, i): Seg => {
    if (at < 0 || i > at) return '';
    return i < at || ok[i] ? 'done' : 'on';
  });
  return {
    screen,
    run,
    ok,
    seg,
  };
}

export const BALLOT_STILL: BallotFrame = {
  screen: 'swipe',
  run: STEPS.map(() => true),
  ok: STEPS.map(() => true),
  seg: STEPS.map((): Seg => 'done'),
};

export interface Spot {
  x: string;
  y: string;
}
export interface BallotArt {
  mesh: { delay: string; dots: Spot[] }[];
  sparks: string;
}

export function ballotArt(seed = 4026): BallotArt {
  const rnd = rng(seed),
    f = (n: number) => n.toFixed(1);
  const mesh: BallotArt['mesh'] = [];
  for (let my = 13; my <= 37; my += 3.4) {
    const dots: Spot[] = [];
    for (let mx = 13; mx <= 35; mx += 3.4) {
      const ex = (mx - 24) / 10.5,
        ey = (my - 25) / 13;
      if (ex * ex + ey * ey <= 1) dots.push({ x: f(mx), y: f(my) });
    }
    if (dots.length) mesh.push({ delay: (((my - 13) / 24) * 0.9).toFixed(2) + 's', dots });
  }
  const sparks = Array.from({ length: 10 }, () => {
    const a = rnd() * Math.PI * 2,
      d = 24 + rnd() * 30,
      at = (Math.cos(a) * d).toFixed(0) + 'px ' + (Math.sin(a) * d * 0.4).toFixed(0) + 'px';
    return at + ' 0 0 var(--mv-c), ' + at + ' 6px 0 var(--mv-c)';
  }).join(', ');
  return { mesh, sparks };
}
