import { ct } from '../../core/i18n/count-strings';
import { CGov, CNat, CWil } from '../../domain/count/count';
import { name } from '../../domain/format';
import { bareGov } from '../../domain/places/places';
import { CountShellView } from './count-wall-shell.component';

export interface CountWallState {
  theme: string;
  done: boolean;
  res: boolean;
  mode: 'nat' | 'gov' | null;
  gov: string | null;
  wil: string | null;
  pendWil: string | null;
  natHot: string | null;
  onFly?: (ms: number | null) => void;
}

export interface PanelView {
  key: number;
  kind: 'national' | 'governorate' | 'wilayat';
  national?: CNat;
  governors?: CGov[];
  governorate?: CGov | undefined;
  wilayat?: CWil | undefined;
  results: boolean;
}

export const CHROME0: CountShellView = {
  names: [],
  ids: [],
  index: 0,
  results: false,
  theme: 'night',
  paused: false,
  still: false,
  osMotion: false,
  seconds: 10,
  next: '',
};

export const screenLabel = (i: number, n: number, g: CGov | null): string =>
  ct('tvGoTo', { n: i + 1, m: n, name: g ? name(g) : ct('cxOman') });

export function chromeOf(
  list: readonly string[],
  k: number,
  s: CountWallState,
  play: { paused: boolean; still: boolean; sec: number },
  gov: (i: number) => CGov | null,
  o: { os: boolean; next: string | undefined },
): CountShellView {
  return {
    names: list.map((_, i) => {
      const g = gov(i);
      return g ? bareGov(name(g)) : ct('cxOman');
    }),
    ids: list.slice(),
    index: k,
    results: s.res,
    theme: s.theme,
    paused: play.paused,
    still: play.still,
    osMotion: o.os,
    seconds: play.sec,
    next: o.next ?? ct('cTvNat'),
  };
}
