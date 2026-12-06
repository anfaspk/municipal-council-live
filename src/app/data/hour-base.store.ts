import { inject, Injectable, signal } from '@angular/core';
import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { ServerClock } from '../core/clock/server-clock.service';
import { log } from '../core/log/log';
import { CmpRequest } from '../domain/compare/compare';
import { HourVotes, thenHours } from '../domain/stats/hour-race';
import { checkComparison } from '../domain/validate/compare-answers';
import { IssueLog } from './issue-log';

const RETRY = 60 * 1000;

@Injectable({ providedIn: 'root' })
export class HourBaseStore {
  private readonly api = inject(ApiClient);
  private readonly clock = inject(ServerClock);
  private readonly issueLog = new IssueLog('comparison');
  private readonly lists = signal<ReadonlyMap<string, readonly HourVotes[]>>(new Map());
  private readonly asked = new Map<string, number>();

  hours(gov: number | null): readonly HourVotes[] | null {
    return this.lists().get(String(gov)) ?? null;
  }

  want(gov: number | null): void {
    const key = String(gov),
      at = this.asked.get(key);
    if (this.lists().has(key) || (at !== undefined && this.clock.now() - at < RETRY)) return;
    this.asked.set(key, this.clock.now());
    void this.read(gov, key);
  }

  private async read(gov: number | null, key: string): Promise<void> {
    const body: CmpRequest =
      gov === null
        ? { scope: 'overall', elections: ['MC3'] }
        : { scope: 'region', regionId: gov, elections: ['MC3'] };
    try {
      const r = await this.api.get(endpoints.statsComparison(body));
      const { value, issues } = checkComparison(r);
      this.issueLog.report(issues);
      this.lists.update((m) => new Map(m).set(key, thenHours(value)));
    } catch (e) {
      log.warn('statistics/comparison failed', key, e);
    }
  }
}
