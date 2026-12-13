import { inject, Injectable, signal } from '@angular/core';
import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { log } from '../core/log/log';
import { govFromRegion, wilRowFrom, withFocus } from '../domain/stats/focus';
import { relabelGov, relabelRow } from '../domain/stats/relabel';
import { WilayatDetail } from '../domain/stats/place';
import { Gov, RegionResp, WilRow } from '../domain/stats/stats';
import { checkRegion } from '../domain/validate/answers';
import { IssueLog } from './issue-log';

@Injectable({ providedIn: 'root' })
export class OwnFigures {
  private readonly api = inject(ApiClient);
  private readonly govs = signal<ReadonlyMap<string, Gov>>(new Map());
  private readonly rows = signal<ReadonlyMap<number, WilRow>>(new Map());
  private readonly issues = new IssueLog('statistics');

  async read(id: number, signal: AbortSignal, shown: () => Gov[]): Promise<boolean> {
    try {
      const c = checkRegion(id, await this.api.get(endpoints.statsRegion(id), { signal }));
      if (signal.aborted) return false;
      this.issues.report(c.issues);
      const g = shown().find((x) => x.apiId === id);
      if (g) this.region(g, c.value);
      return true;
    } catch (e) {
      if (!signal.aborted) log.warn('statistics/region failed', e);
      return false;
    }
  }

  lay(govs: Gov[]): Gov[] {
    return withFocus(govs, this.govs(), this.rows());
  }
  relabel(): void {
    const govs = this.govs(),
      rows = this.rows();
    if ([...govs.values()].some((g) => relabelGov(g) !== g))
      this.govs.set(new Map([...govs].map(([id, g]) => [id, relabelGov(g)])));
    if ([...rows.values()].some((w) => relabelRow(w) !== w))
      this.rows.set(new Map([...rows].map(([id, w]) => [id, relabelRow(w)])));
  }
  clear(): void {
    if (this.govs().size) this.govs.set(new Map());
    if (this.rows().size) this.rows.set(new Map());
  }
  region(g: Gov, r: RegionResp): void {
    const prev = this.govs().get(g.id),
      next = govFromRegion(g, r, prev),
      ids = new Set(next.wils.map((w) => w.id)),
      rows = this.rows();
    if ([...rows.keys()].some((id) => ids.has(id)))
      this.rows.set(new Map([...rows].filter(([id]) => !ids.has(id))));
    if (next !== prev) this.govs.update((m) => new Map(m).set(g.id, next));
  }
  wilayat(row: WilRow, d: WilayatDetail): void {
    const next = wilRowFrom(row.id, d, row);
    if (next !== row) this.rows.update((m) => new Map(m).set(row.id, next));
  }
}
