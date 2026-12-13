import {
  computed,
  DestroyRef,
  effect,
  inject,
  Injectable,
  linkedSignal,
  signal,
  untracked,
} from '@angular/core';
import { Subject } from 'rxjs';
import { LangState } from '../../core/i18n/lang.state';
import { ViewportState } from '../../core/screen/viewport.state';
import { TurnoutStore } from '../../data/turnout.store';
import { shownWil } from '../../domain/places/places';
import type { StreamResume } from '../../domain/stream';
import type { Detent } from '../../shared/ui/sheet/sheet-detent.model';
import type { Tab } from './drawer/drawer.model';
import { loadTheme, saveTheme, themeOf, type Theme } from './theme-pref';

export type { Theme } from './theme-pref';

@Injectable()
export class CommandCenterState {
  private readonly stats = inject(TurnoutStore);
  private readonly viewport = inject(ViewportState);
  private readonly savedTheme = signal<Theme | null>(loadTheme());
  readonly rebuilt = inject(LangState).switched;

  readonly theme = linkedSignal<Theme>(() =>
    themeOf(this.savedTheme(), this.viewport.form(), this.viewport.scheme()),
  );
  readonly hot = signal<string | null>(null);
  readonly pinned = signal<string | null>(null);
  readonly focus = computed(() => this.hot() ?? this.pinned());
  readonly drilled = computed(() => this.pinned() !== null);
  readonly pane = signal<Tab>('ov');
  readonly detent = signal<Detent>('peek');
  readonly side = signal<string | null>(null);
  readonly wilHot = signal<string | null>(null);
  readonly wilSel = signal<string | null>(null);
  readonly vilOpen = signal<number | null>(null);
  readonly wilPicked = new Subject<string>();
  readonly held = signal(false);
  readonly ixSlide = signal(0);
  readonly streamOpen = signal<StreamResume | null>(null);
  readonly streamCinema = signal<'off' | 'own' | 'kept'>('off');

  private sideKey: string | null = null;
  private sideTimer?: ReturnType<typeof setTimeout>;

  constructor() {
    effect(() => {
      const k = this.focus();
      untracked(() => this.follow(k));
    });
    inject(DestroyRef).onDestroy(() => clearTimeout(this.sideTimer));
    inject(LangState).follow(() => {
      const n = this.wilSel(),
        w = this.stats
          .gov(this.pinned() ?? '')
          ?.wils.find((r) => [r.name, r.ar, r.en].includes(n!));
      this.wilHot.set(null);
      this.wilSel.set(w ? shownWil(w.id, w.ar) : null);
    });
  }

  setHot(id: string | null): void {
    this.hot.set(id);
  }
  open(id: string): void {
    if (this.pinned() === id || !this.stats.gov(id)) return;
    this.pinned.set(id);
    this.hot.set(null);
    this.wilHot.set(null);
    this.wilSel.set(null);
    this.vilOpen.set(null);
  }
  close(): void {
    if (this.pinned() === null) return;
    this.pinned.set(null);
    this.pane.set('ov');
    this.hot.set(null);
    this.wilHot.set(null);
    this.wilSel.set(null);
    this.vilOpen.set(null);
  }
  pickWil(name: string): void {
    this.wilPicked.next(name);
  }
  toggleTheme(): void {
    this.setTheme(this.theme() === 'night' ? 'daylight' : 'night');
  }
  setTheme(t: Theme): void {
    saveTheme(t);
    this.savedTheme.set(t);
    this.theme.set(t);
  }

  private follow(k: string | null): void {
    if (k === this.sideKey) return;
    this.sideKey = k;
    clearTimeout(this.sideTimer);
    this.sideTimer = setTimeout(() => this.side.set(this.sideKey), 140);
  }
}
