import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { num } from '../domain/stats/stats';
import { TurnoutStore } from './turnout.store';

export class CountRegistered {
  n = 0;
  private asked = false;
  constructor(
    private readonly turnout: TurnoutStore,
    private readonly api: ApiClient,
  ) {}

  ask(signal: AbortSignal): void {
    const t = this.turnout.national();
    if (!this.n && this.turnout.ready() && !t.unread.includes('registered')) this.n = t.registered;
    if (this.n || this.asked) return;
    this.api.get(endpoints.statsOverall, { signal }).then(
      (o) => {
        this.asked = true;
        this.n = num(o.r?.t) ?? 0;
      },
      () => {
      },
    );
  }
}
