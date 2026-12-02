import { rng } from '../../../../shared/ui/ornament';

export const STEPS = ['civil', 'face', 'swipe', 'send'] as const;
export type Step = (typeof STEPS)[number];
export type Screen = 'home' | Step;
export type Seg = '' | 'on' | 'done';

const DUR: Record<Screen, number> = {
  home: 1800,
  civil: 2800,
  face: 3000,
  swipe: 2800,
  send: 3400,
};
export const OK: Record<Step, number> = {
  civil: 2000,
  face: 2200,
  swipe: 2100,
  send: 2700,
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
export const LOOP = START.send + DUR.send;
const TAP: readonly [number, number] = [1100, 1800];
const HOLD = 1200;
const BEAM: readonly [number, number] = [START.send + 300, START.send + 500 + 2 * 300 + 1200];

export interface BallotFrame {
  screen: Screen;
  run: readonly boolean[];
  ok: readonly boolean[];
  seg: readonly Seg[];
  tapped: boolean;
  beam: boolean;
  fly: boolean;
}

export function ballotAt(t: number, first: boolean): BallotFrame {
  const left = !first && t < HOLD;
  let screen: Screen = 'home';
  for (const k of STEPS) if (t >= START[k]) screen = k;
  const run = STEPS.map((k) => left || t >= START[k]);
  const ok = STEPS.map((k) => left || t >= START[k] + OK[k]);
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
    tapped: t >= TAP[0] && t < TAP[1],
    beam: t >= BEAM[0] && t < BEAM[1],
    fly: t >= START.send,
  };
}

export const BALLOT_STILL: BallotFrame = {
  screen: 'send',
  run: STEPS.map(() => true),
  ok: STEPS.map(() => true),
  seg: STEPS.map((): Seg => 'done'),
  tapped: false,
  beam: false,
  fly: false,
};

export function frameKey(f: BallotFrame): string {
  return [
    f.screen,
    f.run.map(Number).join(''),
    f.ok.map(Number).join(''),
    f.seg.join(','),
    +f.tapped,
    +f.beam,
    +f.fly,
  ].join('|');
}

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
