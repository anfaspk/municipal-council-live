import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { toneOf } from './ds-charts';
import { rowTip } from './ds-tips';
import { rowsOf } from './ds.view';
import { StTipComponent } from './st-tip.component';
import { stT, StTPipe } from './stats-strings';
import { StatsState } from './stats.state';

@Component({
  selector: 'section[stList]',
  imports: [StTipComponent, StTPipe],
  host: { class: 'st-card st-list', '[attr.aria-label]': 'title()' },
  template: `@let isDis = state.tab() === 'dis';
    <header class="st-ch">
      <h3>{{ title() }}</h3>
      <ul class="st-key" aria-hidden="true">
        @if (isDis) {
          <li class="b"><i></i>{{ 'stC' | stT }}</li>
        }
        <li class="r"><i></i>{{ 'stR' | stT }}</li>
        <li class="v"><i></i>{{ 'stV' | stT }}</li>
      </ul>
    </header>
    <div class="st-cols" aria-hidden="true">
      <span>{{ (isDis ? 'stTabDis' : 'stTabYear') | stT }}</span>
      <span>{{ 'stV' | stT }} / {{ (isDis ? 'stC' : 'stR') | stT }}</span>
      <span>{{ 'stTurn' | stT }}</span>
    </div>
    <ol class="st-rows" (pointerleave)="out()" (scroll)="out()">
      @for (r of rows(); track r.id; let i = $index) {
        <li>
          <button
            type="button"
            class="st-row"
            [class.on]="state.litOn() === r.id"
            [class.top]="r.top"
            [attr.aria-pressed]="state.litOn() === r.id"
            [attr.aria-label]="r.aria"
            [style.--j]="i"
            (click)="state.pick(r.id)"
            (pointerenter)="into($event, r.id)"
            (focus)="into($event, r.id)"
            (blur)="out()"
          >
            <span class="n"><i [class]="tones()[i]" aria-hidden="true"></i>{{ r.name }}</span>
            <span class="fig mj-num" aria-hidden="true">
              <b [attr.data-fig]="'ds.' + state.tab() + '.' + r.id + '.v'">{{ r.v }}</b>
              <span>/ {{ isDis ? r.c : r.r }}</span>
            </span>
            <span class="pc mj-num" aria-hidden="true">{{ r.turn }}</span>
            <span class="bar" aria-hidden="true">
              @if (isDis) {
                <i class="b" [style.--k]="r.kb"></i>
              }
              <i class="r" [style.--k]="r.kr"></i><i class="v" [style.--k]="r.kv"></i>
            </span>
          </button>
        </li>
      } @empty {
        <li class="st-none">{{ 'stNone' | stT }}</li>
      }
    </ol>
    @if (tip(); as t) {
      <div stTip class="row" [class.up]="row()?.up" [style.--y]="(row()?.y ?? 0) + 'px'" [tip]="t"></div>
    }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StListComponent {
  protected readonly state = inject(StatsState);
  protected readonly title = computed(() =>
    stT(this.state.tab() === 'dis' ? 'stListDis' : 'stListYear'),
  );
  protected readonly rows = computed(() => {
    const d = this.state.data();
    return d ? rowsOf(d, 'all') : [];
  });
  protected readonly tones = computed(() => {
    const d = this.state.data();
    return d ? d.items.map((_, i) => toneOf(d.tab, d.items, i)) : [];
  });
  protected readonly row = signal<{ id: number; y: number; up: boolean } | null>(null);
  protected readonly tip = computed(() => {
    const d = this.state.data(),
      r = this.row();
    return d && r ? rowTip(d, 'all', r.id) : null;
  });
  protected into(e: Event, id: number): void {
    const el = e.currentTarget as HTMLElement,
      box = el.closest('.st-list')?.getBoundingClientRect(),
      r = el.getBoundingClientRect();
    if (!box) return;
    const up = r.top - box.top > box.height * 0.55;
    this.row.set({ id, y: up ? r.top - box.top : r.bottom - box.top, up });
  }
  protected out(): void {
    this.row.set(null);
  }
}
