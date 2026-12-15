import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { loadTheme, saveTheme, type Theme } from '../../command-center/theme-pref';
import { IconComponent, IconSpriteComponent } from '../../../shared/ui/icon.component';
import { LangSwitchComponent } from '../../../shared/ui/lang-switch.component';
import { CandidatesComponent } from './candidates.component';
import { ConfirmComponent } from './confirm.component';
import { DetailComponent } from './detail.component';
import { FailComponent, OutcomeComponent } from './outcome.component';
import { rvT, RvTPipe } from './review-strings';
import { ReviewStore } from './review.store';
import type { Kind } from './review.types';
import { ReviewView } from './review.view';
import { VillagesComponent } from './villages.component';

@Component({
  selector: 'app-root',
  imports: [
    IconSpriteComponent,
    IconComponent,
    LangSwitchComponent,
    RvTPipe,
    CandidatesComponent,
    VillagesComponent,
    OutcomeComponent,
    FailComponent,
    DetailComponent,
    ConfirmComponent,
  ],
  templateUrl: './review.component.html',
  styleUrl: './review.scss',
  host: { class: 'mj-root rv-root' },
  encapsulation: ViewEncapsulation.None,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReviewComponent {
  protected readonly store = inject(ReviewStore);
  protected readonly view = inject(ReviewView);
  protected readonly theme = signal<Theme>(loadTheme() ?? this.pageTheme());
  protected readonly tabs: readonly { kind: Kind; key: string }[] = [
    { kind: 'candidates', key: 'rvTabCand' },
    { kind: 'villages', key: 'rvTabVill' },
  ];
  protected readonly langKey = computed(() => [{ l: this.view.lang() }]);
  protected readonly data = computed(() => this.store.tab(this.view.tab()));

  constructor() {
    effect(() => document.documentElement.setAttribute('data-theme', this.theme()));
    effect(() => {
      this.view.lang();
      document.title = rvT('rvTitle');
    });
  }

  private pageTheme(): Theme {
    return document.documentElement.getAttribute('data-theme') === 'daylight'
      ? 'daylight'
      : 'night';
  }

  protected toggleTheme(): void {
    const next: Theme = this.theme() === 'night' ? 'daylight' : 'night';
    this.theme.set(next);
    saveTheme(next);
  }

  protected unlock(e: Event, input: HTMLInputElement): void {
    e.preventDefault();
    const key = input.value;
    input.value = '';
    this.store.unlock(key);
  }

  protected show(kind: Kind): void {
    this.view.tab.set(kind);
    this.view.open.set(null);
  }

  protected tabKey(e: KeyboardEvent): void {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight' && e.key !== 'Home' && e.key !== 'End')
      return;
    e.preventDefault();
    const other: Kind = this.view.tab() === 'candidates' ? 'villages' : 'candidates';
    const to: Kind = e.key === 'Home' ? 'candidates' : e.key === 'End' ? 'villages' : other;
    this.show(to);
    document.getElementById('rv-tab-' + to)?.focus();
  }
}
