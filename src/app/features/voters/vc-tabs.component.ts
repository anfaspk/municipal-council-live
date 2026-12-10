import {
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { name } from '../../domain/format';
import { VtList } from '../../domain/voters/voters';
import { VcTPipe } from './vc-t.pipe';
import { colorOf, VcCategory } from './voters.model';
import { vc } from './voters-strings';

@Component({
  selector: 'div[vcTabs]',
  imports: [VcTPipe],
  host: { class: 'vc-tabs', role: 'tablist', '[attr.aria-label]': 'label' },
  template: `@for (t of tabs(); track t.list) {
    <button type="button" role="tab" class="vc-tab" [class.on]="t.on" [id]="'vc-tab-' + t.list" aria-controls="vc-panel"
      [attr.aria-selected]="t.on" [tabIndex]="t.on ? 0 : -1" (click)="pick.emit(t.list)" (keydown)="key($event)">
      <span class="vc-tab-ic" aria-hidden="true">
        @if (t.list === 'work') {
          <svg viewBox="0 0 24 24"><rect x="3" y="7.5" width="18" height="12" rx="2.5" /><path d="M8.5 7.5V6a2 2 0 0 1 2-2h3a2 2 0 0 1 2 2v1.5M3 12.5h18M10.5 12.5v1.6h3v-1.6" /></svg>
        } @else {
          <svg viewBox="0 0 24 24"><path d="M2.5 9.5 12 5l9.5 4.5L12 14z" /><path d="M6.5 11.4v4.3c0 1.6 2.5 3 5.5 3s5.5-1.4 5.5-3v-4.3M21.5 9.5v5" /></svg>
        }
      </span>
      <span class="vc-tab-tx">
        <b>{{ (t.list === 'work' ? 'vcWork' : 'vcEdu') | vcT }}</b>
        <small>
          <span>{{ 'vcTabN' | vcT: { n: t.n } }}</span>
          @if (t.top) {
            <span class="vc-tab-top">{{ 'vcTabTop' | vcT: { g: t.top } }}</span>
          }
        </small>
      </span>
      <span class="vc-tab-mix" aria-hidden="true">
        @for (s of t.mix; track s.id) {
          <i [style.--k]="s.k" [style.--c]="s.color"></i>
        }
      </span>
    </button>
  }`,
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VcTabsComponent {
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  readonly by = input.required<VtList>();
  readonly work = input<VcCategory | null>(null);
  readonly edu = input<VcCategory | null>(null);
  readonly pick = output<VtList>();

  protected readonly label = vc('vcTabs');
  protected readonly tabs = computed(() =>
    (['work', 'edu'] as const).map((list) => {
      const c = list === 'work' ? this.work() : this.edu(),
        top = c?.groups.find((g) => (g.x ?? 0) > 0);
      return {
        list,
        on: this.by() === list,
        n: c?.groups.length ?? 0,
        top: top ? name(top.type) : '',
        mix: (c?.groups ?? [])
          .filter((g) => (g.part ?? 0) > 0)
          .map((g) => ({ id: g.type.id, k: g.part!, color: colorOf(g.type.id) })),
      };
    }),
  );

  protected key(e: KeyboardEvent): void {
    const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End'];
    if (!keys.includes(e.key)) return;
    e.preventDefault();
    const to: VtList =
      e.key === 'Home' ? 'work' : e.key === 'End' ? 'edu' : this.by() === 'work' ? 'edu' : 'work';
    this.pick.emit(to);
    this.host.querySelector<HTMLElement>('#vc-tab-' + to)?.focus();
  }
}
