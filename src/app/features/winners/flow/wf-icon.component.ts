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
  list: 'M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01',
  share: 'M12 4v11M7 9l5-5 5 5M5 14v6h14v-6',
  search: 'M11 5a6 6 0 1 1 0 12a6 6 0 0 1 0-12zM16 16l4 4',
  down: 'M6 9l6 6 6-6',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  sun: 'M12 8a4 4 0 1 1 0 8a4 4 0 0 1 0-8zM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4',
  moon: 'M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z',
  globe:
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3.5 9h17M3.5 15h17M12 3c-2.4 2.5-3.6 5.5-3.6 9s1.2 6.5 3.6 9M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  unfull: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  tv: 'M3 6h18v11H3zM8 21h8M12 17v4',
  box: 'M4 9h16v11H4zM8 9V5h8v4M10 13h4',
  cup: 'M7 4h10v6a5 5 0 0 1-10 0zM7 6H4c0 3 1 5 3.4 5M17 6h3c0 3-1 5-3.4 5M12 15v3M8.5 20h7M10 18h4',
  medal:
    'M8 2.5l2.6 6M16 2.5l-2.6 6M12 9a5.5 5.5 0 1 1 0 11a5.5 5.5 0 0 1 0-11zM9.6 14.6l1.7 1.7 3.2-3.3',
  warn: 'M12 7v6M12 17h.01M12 3a9 9 0 1 1 0 18a9 9 0 0 1 0-18z',
} as const;
export type WfIconName = keyof typeof PATHS;
const TURN: ReadonlySet<WfIconName> = new Set(['back', 'go']);
const FILLED: ReadonlySet<WfIconName> = new Set(['play']);

@Component({
  selector: 'svg[wfIcon]',
  host: {
    class: 'wf-ic',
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
export class WfIconComponent {
  readonly wfIcon = input.required<WfIconName>();
  protected readonly turn = computed(() => TURN.has(this.wfIcon()));
  protected readonly d = computed(() => PATHS[this.wfIcon()]);
  protected readonly filled = computed(() => FILLED.has(this.wfIcon()));
}
