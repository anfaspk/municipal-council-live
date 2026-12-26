import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  ViewEncapsulation,
} from '@angular/core';

const PATHS = {
  dashboard: 'M4 4h7v16H4zM14 4h6v7h-6zM14 14h6v6h-6z',
  stats: 'M4 17l5-6 4 3 6-7M9 11h.01M13 14h.01M18 3l.7 1.8 1.8.7-1.8.7L18 8l-.7-1.8-1.8-.7 1.8-.7z',
  wall: 'M4 4h16v16H4zM7 8.5h3v2.5H7zM7 14h3v2.5H7zM13 9h4M13 12h2M13 14.5h4M13 17h2',
  interim: 'M7 3h10M7 21h10M8 3v4l4 5 4-5V3M8 21v-4l4-5 4 5v4M10 18.5h4',
  winners:
    'M12 3a6 6 0 1 0 0 12a6 6 0 1 0 0-12M8.5 14L7 21l5-2.5L17 21l-1.5-7M12 6.5l.8 1.7 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2z',
  compare: 'M21 8h-7M16.5 5.5L14 8l2.5 2.5M3 16h7M7.5 13.5L10 16l-2.5 2.5',
  voters: 'M4 14l2-3h1.5M20 14l-2-3h-1.5M4 14h16v6H4zM8.5 9.5L13 4l4 3.5L12.5 13zM10.8 13h2.4',
  back: 'M9 5l7 7-7 7',
  refresh: 'M19.5 12a7.5 7.5 0 1 1-2.2-5.3L20 9.4M20 4.5v4.9h-4.9',
  menu: 'M4 7h16M4 12h16M4 17h16',
  globe:
    'M12 3a9 9 0 1 0 0 18a9 9 0 1 0 0-18M3.5 9h17M3.5 15h17M12 3c-2.4 2.5-3.6 5.5-3.6 9s1.2 6.5 3.6 9M12 3c2.4 2.5 3.6 5.5 3.6 9s-1.2 6.5-3.6 9',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  unfull: 'M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5',
  install: 'M12 4v10M8 10.5l4 4 4-4M4 19h16',
  share: 'M12 15V4M8.5 7L12 3.5 15.5 7M6 11H5v9h14v-9h-1',
  star: 'M12 4l2.4 5 5.6.8-4 4 1 5.6L12 17l-5 2.4 1-5.6-4-4 5.6-.8z',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 20.5h4',
  tv: 'M3 5h18v12H3zM8 21h8M12 17v4',
  play: 'M8 5l11 7-11 7z',
  people:
    'M9 5a3 3 0 1 0 0 6a3 3 0 1 0 0-6M3 19c.6-3.4 3-5 6-5s5.4 1.6 6 5M16 5.6a2.7 2.7 0 0 1 0 5M17.5 14.4c2 .7 3.2 2.2 3.5 4.6',
  reg: 'M10 4.5a3.4 3.4 0 1 0 0 6.8a3.4 3.4 0 1 0 0-6.8M3.5 19.5c.5-3.7 3-5.5 6.5-5.5 1 0 2 .2 2.8.5M14.5 18l2.2 2.2 4.3-4.5',
  unreg:
    'M9 5.6a3.4 3.4 0 0 1 4.9 4.6M8.6 8.3A3.4 3.4 0 0 0 11.6 11M4.5 19.5c.5-3.7 3.4-5.3 7-5.5l5.5 5.5zM4 4l16 16',
  ballot: 'M4 13l2-3M20 13l-2-3M4 13h16v7H4zM9 9l4-5 4 3.5-4.5 5.5M8.5 16.5h7',
  chart: 'M4 4h16v16H4zM8 16v-4M12 16V8M16 16v-6',
  bars: 'M6 20v-8M12 20V5M18 20v-5',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17M12 7.5V12l3 2',
  rows: 'M4 7h16M4 12h16M4 17h16',
  map: 'M9 4L3.5 6v14L9 18l6 2 5.5-2V4L15 6zM9 4v14M15 6v14',
  pin: 'M12 21c4.5-5 7-8.3 7-11.5a7 7 0 1 0-14 0C5 12.7 7.5 16 12 21zM12 7a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5',
  town: 'M4 20V9h6v11M10 20V4h6v16M16 11h4v9M3 20h18M6.5 12.5h1M6.5 16h1M12.5 8h1M12.5 12h1M12.5 16h1',
  down: 'M7 10l5 5 5-5',
  go: 'M14.5 6.5L9 12l5.5 5.5',
  search: 'M10.5 4.5a6 6 0 1 0 0 12a6 6 0 1 0 0-12M15 15l5 5',
  checks: 'M2.5 13l4 4L15 7.5M11.5 16l1 1L21.5 7.5',
  funnel: 'M4 5h16l-6 7.5V19l-4-2v-4.5z',
  grid: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM13.5 13.5h6v6h-6z',
  row: 'M8.5 6h7v12h-7zM5 8v8M19 8v8',
  gridplus: 'M4.5 4.5h6v6h-6zM13.5 4.5h6v6h-6zM4.5 13.5h6v6h-6zM16.5 13.5v6M13.5 16.5h6',
} as const;
export type PhIconName = keyof typeof PATHS;
const TURN: ReadonlySet<PhIconName> = new Set(['back', 'go']);

@Component({
  selector: 'svg[mjPhIcon]',
  host: {
    class: 'mj-phi',
    '[class.mj-turn]': 'turn()',
    viewBox: '0 0 24 24',
    'aria-hidden': 'true',
    focusable: 'false',
  },
  template: `<svg:path [attr.d]="d()" />`,
  styleUrl: './ph-icon.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PhIconComponent {
  readonly icon = input.required<PhIconName>({ alias: 'mjPhIcon' });
  protected readonly turn = computed(() => TURN.has(this.icon()));
  protected readonly d = computed(() => PATHS[this.icon()]);
}
