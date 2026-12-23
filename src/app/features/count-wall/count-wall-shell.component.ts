import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  ViewEncapsulation,
} from '@angular/core';
import { ct } from '../../core/i18n/count-strings';
import { t } from '../../core/i18n/i18n';
import { Fullscreen } from '../../core/screen/fullscreen';
import { CountStore } from '../../data/count.store';
import { publishedCount } from '../../domain/count/diff';
import { LOGO, LOGO_DARK, MOI_LOGO, MOI_LOGO_DARK } from '../../shared/ui/brand';
import { HorizonComponent } from '../../shared/ui/horizon.component';
import { IconComponent } from '../../shared/ui/icon.component';
import { LatticeComponent } from '../../shared/ui/lattice.component';
import { SegComponent } from '../../shared/ui/seg.component';
import { COUNT_TV_PREFS } from '../../shared/ui/tv-prefs';
import { uid } from '../../shared/ui/uid';
import { LangSwitchComponent } from '../../shared/ui/lang-switch.component';
import { RegionPick } from '../../shared/ui/region-pick.component';

export interface CountShellView {
  names: string[];
  ids: string[];
  index: number;
  results: boolean;
  theme: string;
  paused: boolean;
  still: boolean;
  osMotion: boolean;
  seconds: number;
  next: string;
}
export type CountShellAction =
  | {
      type: 'close' | 'theme' | 'fullscreen' | 'pause' | 'previous' | 'next' | 'motion' | 'winners';
    }
  | { type: 'slide'; index: number }
  | { type: 'seconds'; value: number };

@Component({
  selector: 'div.ct-tv',
  templateUrl: './count-wall-shell.component.html',
  imports: [
    HorizonComponent,
    IconComponent,
    LatticeComponent,
    SegComponent,
    LangSwitchComponent,
    RegionPick,
  ],
  host: { role: 'region', '[attr.aria-label]': "text('tv')" },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountWallShell {
  readonly view = input.required<CountShellView>();
  readonly action = output<CountShellAction>();
  protected readonly text = ct;
  protected readonly title = t('title');
  private readonly feed = inject(CountStore);
  protected readonly staleAt = this.feed.staleAt;
  protected readonly published = computed(() => {
    const v = this.view(),
      key = v.ids[v.index];
    if (!key || !this.feed.ready()) return false;
    return publishedCount(key === 'nat' ? this.feed.govs : [this.feed.gov(key)]) > 0;
  });
  protected readonly full = inject(Fullscreen);
  protected readonly logo = LOGO;
  protected readonly darkLogo = LOGO_DARK;
  protected readonly moi = MOI_LOGO;
  protected readonly moiDark = MOI_LOGO_DARK;
  protected readonly timeId = uid('ctva');
  protected readonly regions = computed(() =>
    this.view().names.map((name, i) => ({ id: this.view().ids[i] ?? String(i), name })),
  );
  protected readonly seconds = COUNT_TV_PREFS.seconds.map((n) => ({
    v: String(n),
    label: ct('tvSec', { n }),
  }));
  protected pick(index: number): void {
    this.action.emit({ type: 'slide', index });
  }
  protected secondsChanged(value: string): void {
    this.action.emit({ type: 'seconds', value: +value });
  }
}
