import { computed, inject, Injectable, linkedSignal, signal, untracked } from '@angular/core';
import { InterimStore } from '../../data/interim.store';
import { TurnoutStore } from '../../data/turnout.store';
import type { ScreenComp } from '../../core/screen/layout.model';
import { timeLeft } from '../../domain/interim/interim';
import { band, turnout } from '../../domain/stats/turnout';
import { againstNation, phoneCountry, phoneRegion } from './flow/tv-flow.model';
import { interimGov, InterimRow } from './tv-interim.model';
import type { TvSlide } from './tv-slide.model';
import { name } from '../../domain/format';

@Injectable()
export class TvView {
  private readonly stats = inject(TurnoutStore);
  private readonly interim = inject(InterimStore);

  readonly slide = signal<TvSlide | null>(null);
  readonly litId = signal<number | null>(null);
  readonly comp = signal<ScreenComp>('phone');
  readonly wide = computed(() => this.comp() !== 'phone');

  readonly nat = computed(() => {
    const s = this.slide();
    return s?.kind === 'nat' ? s : null;
  });
  readonly gov = computed(() => {
    const s = this.slide();
    return s?.kind === 'gov' ? s : null;
  });
  readonly staleAt = this.stats.staleAt;
  readonly phase = this.interim.phase;
  readonly inter = computed(() => this.phase() === 'open');
  readonly fromAt = this.interim.fromAt;
  readonly toAt = this.interim.toAt;
  readonly left = computed(() => {
    const l = this.interim.left();
    return l === null ? null : timeLeft(l);
  });

  readonly ranking = computed(() => {
    const index = this.stats.index();
    return index.ranked.map((g) => {
      const t = turnout(g);
      return {
        id: g.id,
        rank: index.rankOf(g.id),
        name: name(g),
        t,
        band: band(t),
        voted: g.voted,
      };
    });
  });
  readonly country = computed(() => {
    const n = this.nat();
    if (!n) return null;
    return phoneCountry(
      n,
      this.wide() ? new Map(this.ranking().map((r) => [r.id, r.rank])) : undefined,
    );
  });
  readonly region = computed(() => {
    const g = this.gov();
    return g ? phoneRegion(g) : null;
  });
  readonly cmp = computed(() => {
    const g = this.gov();
    return g ? againstNation(g.delta) : null;
  });
  readonly top = computed(() => this.gov()?.wilayat.slice(0, this.wide() ? undefined : 5) ?? []);

  readonly early = signal(false);
  private readonly first = linkedSignal({
    source: () => (this.early() ? null : this.slide()?.uid),
    computation: (uid) => (uid == null ? null : (untracked(this.gov)?.wilayat[0]?.id ?? null)),
  });
  readonly featuredId = computed(() => this.litId() ?? this.first());
  readonly results = computed(() => {
    const g = this.gov();
    return g && this.inter() ? interimGov(g.wilayat, this.interim.results()) : null;
  });
  readonly featured = computed((): InterimRow | null => {
    const id = this.featuredId();
    return this.results()?.rows.find((x) => x.id === id) ?? null;
  });
  readonly lit = computed(() => {
    const id = this.inter() ? this.featuredId() : this.litId();
    return this.gov()?.wilayat.findIndex((w) => w.id === id) ?? -1;
  });
}
