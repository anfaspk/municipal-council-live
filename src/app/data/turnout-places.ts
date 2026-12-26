import { Subject } from 'rxjs';
import { ApiClient } from '../core/api/api-client';
import { endpoints } from '../core/api/endpoints';
import { checkAges, checkVillageAges, Issue } from '../domain/stats/check';
import { VillageDetail, villageDetail, WilayatDetail, wilayatDetail } from '../domain/stats/place';
import { Village, villagesOf } from '../domain/stats/stats';
import { checkVillage, checkWilayat } from '../domain/validate/answers';
import { IssueLog } from './issue-log';
import { PlaceSlots, type Slot } from './place-slots';
import type { TurnoutEvent } from './turnout-events';

export class TurnoutPlaces {
  private wid: number | null = null;
  private vid: number | null = null;
  private once = false;
  private got = false;
  private readonly vil = new Map<number, Village[]>();
  private readonly wd = new Map<number, WilayatDetail>();
  private readonly vd = new Map<number, VillageDetail>();
  private readonly wAt = new Map<number, number>();
  private readonly vAt = new Map<number, number>();
  private readonly slots = new PlaceSlots();
  private readonly slotIssues = { w: new IssueLog('statistics'), v: new IssueLog('statistics') };

  constructor(
    private readonly api: ApiClient,
    private readonly events: Subject<TurnoutEvent>,
    private readonly onWilayat: (wid: number, d: WilayatDetail) => void,
    private readonly now: () => number,
  ) {}

  watchWilayat(wid: number | null, once = false): void {
    this.once = once;
    if (wid === this.wid) return;
    this.wid = wid;
    this.got = false;
    if (wid === null) this.slots.cancel('w');
    else void this.loadWilayat(wid);
  }
  watchVillage(vid: number | null): void {
    if (vid === this.vid) return;
    this.vid = vid;
    if (vid === null) this.slots.cancel('v');
    else void this.loadVillage(vid);
  }
  villages(wid: number): Village[] | undefined {
    return this.vil.get(wid);
  }
  wilayat(wid: number): WilayatDetail | undefined {
    return this.wd.get(wid);
  }
  villageDetail(vid: number): VillageDetail | undefined {
    return this.vd.get(vid);
  }
  at(kind: 'wil' | 'vil', id: number): number | null {
    return (kind === 'wil' ? this.wAt : this.vAt).get(id) ?? null;
  }

  first(): void {
    if (this.wid !== null && !this.got) void this.loadWilayat(this.wid);
  }

  beat(): Promise<unknown> {
    return Promise.all([
      this.wid !== null && !(this.once && this.got) ? this.loadWilayat(this.wid) : null,
      this.vid !== null ? this.loadVillage(this.vid) : null,
    ]);
  }

  loadWilayat(wid: number): Promise<boolean> {
    return this.slots.load('w', wid, 'statistics/wilayat', async (signal) => {
      const r = checkWilayat(
        wid,
        await this.api.get(endpoints.statsWilayat(wid), { signal }),
      ).value;
      return () => {
        if (wid === this.wid) this.got = true;
        this.wAt.set(wid, this.now());
        this.vil.set(wid, villagesOf(r, this.vil.get(wid)));
        const d = wilayatDetail(wid, r, this.wd.get(wid));
        this.wd.set(wid, d);
        this.check('w', (out) =>
          checkAges(out, 'statistics/wilayat/' + wid + ' hours', r.hPSL || []),
        );
        this.onWilayat(wid, d);
        this.events.next({ type: 'villages', wid });
      };
    });
  }
  loadVillage(vid: number): Promise<boolean> {
    return this.slots.load('v', vid, 'statistics/village', async (signal) => {
      const r = checkVillage(
        vid,
        await this.api.get(endpoints.statsVillage(vid), { signal }),
      ).value;
      return () => {
        this.vAt.set(vid, this.now());
        this.vd.set(vid, villageDetail(vid, r, this.vd.get(vid)));
        this.check('v', (out) => out.push(...checkVillageAges(vid, r)));
        this.events.next({ type: 'village', vid });
      };
    });
  }
  private check(slot: Slot, run: (out: Issue[]) => void): void {
    const out: Issue[] = [];
    run(out);
    this.slotIssues[slot].report(out);
  }
}
