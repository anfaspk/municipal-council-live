import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  computed,
  ElementRef,
  inject,
  Injector,
  input,
  output,
  signal,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { t } from '../../core/i18n/i18n';
import { uid } from './uid';

export interface RegionItem {
  id: string;
  name: string;
}

@Component({
  selector: 'div[ctvRegion]',
  templateUrl: './region-pick.component.html',
  styleUrls: ['./region-pick.scss'],
  host: {
    class: 'ctv-rgn',
    '[class.open]': 'open()',
    '[attr.data-k]': 'index()',
    '(document:pointerdown)': 'outside($event)',
  },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegionPick {
  readonly items = input.required<readonly RegionItem[]>({ alias: 'ctvRegion' });
  readonly index = input.required<number>();
  readonly pick = output<number>();
  protected readonly open = signal(false);
  protected readonly active = signal(0);
  protected readonly here = t('scrHere');
  protected readonly listId = uid('ctvr');
  protected readonly current = computed(() => this.items()[this.index()]);
  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private readonly btn = viewChild.required<ElementRef<HTMLButtonElement>>('btn');
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  protected swatch(id: string | undefined): string {
    return !id || id === 'nat' ? 'var(--gold)' : 'var(--gov-' + id + ')';
  }
  protected toggle(): void {
    if (this.open()) this.close(true);
    else this.show();
  }
  private show(): void {
    this.active.set(this.index());
    this.open.set(true);
    afterNextRender(() => this.list()?.nativeElement.focus(), { injector: this.injector });
  }
  private close(focus: boolean): void {
    this.open.set(false);
    if (focus) this.btn().nativeElement.focus();
  }
  protected choose(i: number): void {
    this.close(true);
    if (i !== this.index()) this.pick.emit(i);
  }
  private at(e: Event): number | null {
    const o = (e.target as Element).closest?.('[data-i]');
    return o ? +o.getAttribute('data-i')! : null;
  }
  protected clickAt(e: MouseEvent): void {
    const i = this.at(e);
    if (i !== null) this.choose(i);
  }
  protected hoverAt(e: PointerEvent): void {
    const i = this.at(e);
    if (i !== null && i !== this.active()) this.active.set(i);
  }
  protected outside(e: PointerEvent): void {
    if (this.open() && !this.host.contains(e.target as Node)) this.close(false);
  }
  protected btnKey(e: KeyboardEvent): void {
    if (e.key === 'Escape' && this.open()) {
      e.preventDefault();
      e.stopPropagation();
      return this.close(true);
    }
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return;
    e.preventDefault();
    e.stopPropagation();
    this.show();
  }
  protected listKey(e: KeyboardEvent): void {
    const n = this.items().length,
      at = this.active();
    const go = (i: number) => {
      e.preventDefault();
      e.stopPropagation();
      this.active.set((i + n) % n);
      this.list()
        ?.nativeElement.querySelector('#' + this.listId + '-' + this.active())
        ?.scrollIntoView({ block: 'nearest' });
    };
    switch (e.key) {
      case 'ArrowDown':
        return go(at + 1);
      case 'ArrowUp':
        return go(at - 1);
      case 'Home':
        return go(0);
      case 'End':
        return go(n - 1);
      case 'Enter':
      case ' ':
        e.preventDefault();
        e.stopPropagation();
        return this.choose(at);
      case 'Escape':
        e.preventDefault();
        e.stopPropagation();
        return this.close(true);
      case 'Tab':
        return this.close(true);
      default:
        e.stopPropagation();
    }
  }
}
