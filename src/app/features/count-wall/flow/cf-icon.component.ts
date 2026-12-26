import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';

const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  pause: 'M8 5v14M16 5v14',
  play: 'M8 5l11 7-11 7z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  back: 'M9 6l6 6-6 6',
  go: 'M15 6l-6 6 6 6',
  share: 'M12 4v11M7 9l5-5 5 5M5 14v6h14v-6',
  globe:
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3.5 9h17M3.5 15h17M12 3c-2.4 2.5-3.6 5.5-3.6 9s1.2 6.5 3.6 9M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  unfull: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  tv: 'M3 6h18v11H3zM8 21h8M12 17v4',
  box: 'M4 9h16v11H4zM8 9V5h8v4M10 13h4',
  medal:
    'M8 2.5l2.6 6M16 2.5l-2.6 6M12 9a5.5 5.5 0 1 1 0 11a5.5 5.5 0 0 1 0-11zM9.6 14.6l1.7 1.7 3.2-3.3',
  check: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17M8.3 12.2l2.6 2.6 4.8-5.2',
  star: 'M12 4l2.4 5 5.6.8-4 4 1 5.6L12 17l-5 2.4 1-5.6-4-4 5.6-.8z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20h4',
  moon: 'M20 14A8 8 0 0 1 10 4a8 8 0 1 0 10 10z',
  sun: 'M12 8a4 4 0 1 1 0 8a4 4 0 0 1 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
} as const;
export type CfIconName = keyof typeof PATHS;
const TURN: ReadonlySet<CfIconName> = new Set(['back', 'go']);
const FILLED: ReadonlySet<CfIconName> = new Set(['play']);

@Component({
  selector: 'svg[cfIcon]',
  host: {
    class: 'cf-ic',
    '[class.mj-turn]': 'turn()',
    '[class.fill]': 'filled()',
    viewBox: '0 0 24 24',
    'aria-hidden': 'true',
    focusable: 'false',
  },
  template: `<svg:path [attr.d]="d()" />`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CfIconComponent {
  readonly cfIcon = input.required<CfIconName>();
  protected readonly turn = computed(() => TURN.has(this.cfIcon()));
  protected readonly d = computed(() => PATHS[this.cfIcon()]);
  protected readonly filled = computed(() => FILLED.has(this.cfIcon()));
}
