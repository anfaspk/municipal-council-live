import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { CWil, countRace, leftOf } from '../../../domain/count/count';
import { ct } from '../../../core/i18n/count-strings';
import { fmt, pct } from '../../../domain/format';
import { IconComponent } from '../../../shared/ui/icon.component';
import { CountAvatar, CountStatus } from './panel-parts';
import { NamePipe } from '../../../shared/ui/format.pipes';
@Component({
  selector: 'button[countWilayatRow]',
  templateUrl: './wilayat-row.component.html',
  imports: [NamePipe, IconComponent, CountAvatar, CountStatus],
  host: { '[class.tie]': '!!current().conflict' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WilayatRow {
  readonly wilayat = input.required<CWil>({ alias: 'countWilayatRow' });
  readonly live = signal<CWil | null>(null);
  readonly revision = signal(0);
  protected readonly current = computed(() => this.live() ?? this.wilayat());
  protected readonly lead = computed(() => countRace(this.current()).top[0]);
  protected readonly left = leftOf;
  protected readonly text = ct;
  protected readonly percent = pct;
  protected readonly share = computed(() => {
    const w = this.current();
    return w.cast ? (w.counted / w.cast) * 100 : 0;
  });
  protected num(n: number): string {
    return this.current().unread ? '—' : fmt(n);
  }
  protected readonly decimal = (n: number) => n.toFixed(1);
  update(w: CWil, again = true): void {
    const old = this.current();
    this.live.set(w);
    if (again || old.st !== w.st || old.unread !== w.unread) this.revision.update((n) => n + 1);
  }
}
