import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DOCUMENT,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { fmt } from '../../../domain/format';
import { IconSpriteComponent } from '../icon.component';
import { SegComponent } from '../seg.component';
import { shareLink, type Shared } from '../share';
import { SheetComponent } from '../sheet/sheet.component';
import type { Detent } from '../sheet/sheet-detent.model';
import { GOVS, KIT, SIZES, WEIGHTS } from './kit-data';
import { dirOf, lang } from '../../../domain/locale';

@Component({
  selector: 'app-root',
  imports: [IconSpriteComponent, SegComponent, SheetComponent],
  host: {
    class: 'mj-root mj-kit-page',
    'data-theme': 'night',
    '[attr.dir]': 'pageDir',
    '[attr.lang]': 'pageLang',
  },
  templateUrl: './kit.component.html',
  styleUrl: './kit.scss',
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KitComponent {
  protected readonly pageDir = dirOf();
  protected readonly pageLang = lang();
  protected readonly k = KIT;
  protected readonly govs = GOVS;
  protected readonly sizes = SIZES;
  protected readonly weights = WEIGHTS;
  protected readonly view = signal('list');
  protected readonly views = [
    { v: 'list', label: KIT.list },
    { v: 'map', label: KIT.map },
  ];
  protected readonly sheetOpen = signal(false);
  protected readonly detentOpen = signal(false);
  protected readonly detent = signal<Detent>('peek');
  protected readonly shared = signal<Shared | null>(null);
  protected readonly live = signal(51111);
  protected readonly liveText = computed(() => fmt(this.live()));
  protected readonly rounds = [1, 2, 3, 4];

  constructor() {
    const doc = inject(DOCUMENT);
    doc.title = KIT.title;
    doc.documentElement.setAttribute('data-theme', 'night');
    doc.documentElement.setAttribute('data-form', 'flow');
  }

  protected openDetents(): void {
    this.detent.set('peek');
    this.detentOpen.set(true);
  }
  protected async share(): Promise<void> {
    this.shared.set(await shareLink({ title: KIT.heading, text: KIT.title, url: location.href }));
  }
  protected bump(): void {
    this.live.set(this.live() === 51111 ? 88888 : 51111);
  }
}
