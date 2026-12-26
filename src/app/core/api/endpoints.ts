import { AcceptLink } from '../../domain/conflict/accept';
import { BroadcastWire } from '../../domain/stream';
import { CmpRequest, CmpResp } from '../../domain/compare/compare';
import { VtRequest, VtResp } from '../../domain/voters/voters';
import { ConflictInfoResp } from '../../domain/conflict/conflict';
import { CountRegionsResp, CountWilayatResp } from '../../domain/count/count';
import { InterimResp } from '../../domain/interim/interim';
import { WinnerResp } from '../../domain/winners/winners';
import {
  OverallResp,
  RegionResp,
  RegionsResp,
  VillageResp,
  WilayatResp,
} from '../../domain/stats/stats';

export interface Endpoint<T> {
  readonly path: string;
  readonly base?: string;
  readonly fresh?: boolean;
  readonly body?: unknown;
  readonly bare?: boolean;
  readonly list?: boolean;
  readonly headers?: Readonly<Record<string, string>>;
  readonly payload?: T;
}

export interface ElectionDetail {
  gVS?: string;
  gVF?: string;
  vCS?: string;
  sT?: string;
  iRF?: string | null;
  iRT?: string | null;
  dRS?: number | null;
  sRS?: number | null;
  cRS?: number | null;
  /** asset base url of the candidate photos: url of a path "<size>/<guid>.png" = cIB + '/' + path */
  cIB?: string | null;
  /** CDN base url of the candidate photos: url of a path "<guid>/<1|10|11>/photo-<size>.png" = cCB + '/' + path */
  cCB?: string | null;
  aSL?: readonly BroadcastWire[] | null;
  aPU?: string | null;
}

const at = <T>(path: string): Endpoint<T> => ({ path });

export const endpoints = {
  electionDetail: at<ElectionDetail>('election/detail'),
  statsOverall: at<OverallResp>('statistics/overall'),
  statsRegions: { path: 'statistics/region/all?hPSL=true', list: true } as Endpoint<RegionsResp>,
  statsRegion: (id: number) => at<RegionResp>('statistics/region/' + id),
  statsWilayat: (id: number) => at<WilayatResp>('statistics/wilayat/' + id),
  statsVillage: (id: number) => at<VillageResp>('statistics/village/' + id),
  /* every governorate's counting/region answer in one call (backend 2026-12-01; frontend guide): the filters fill the
     region rows' top m (lCL, not yet published) and winners (wCL, published), as counting/region/{id} sends them */
  countRegions: {
    path: 'counting/region/overall?lCL=true&wCL=true',
    list: true,
  } as Endpoint<CountRegionsResp>,
  countWilayat: (id: number) => at<CountWilayatResp>('counting/wilayat/' + id),
  interimWilayat: (id: number) => at<InterimResp>('intermediate/result/get/wilayat/' + id),
  conflictInfo: (id: number) => at<ConflictInfoResp>('conflict/get/info/wilayat/' + id),
  /* accepting changes data, so the API takes it as POST only (VAPT M002; a GET of this url answers 405).
     The empty body only makes ApiClient send POST: every value is in the path, as before. */
  conflictAccept: (l: AcceptLink): Endpoint<{ s?: number; m?: string }> => ({
    path: `conflict/c/${l.cid}/w/${l.wid}/cc/${l.ccid}/n/${l.nid}/s/${encodeURIComponent(l.sec)}`,
    body: {},
    fresh: true,
    bare: true,
  }),
  winners: (regionId: number, wilayatId: number): Endpoint<WinnerResp> => ({
    path: 'result/get/winner',
    body: { regionId, wilayatId },
  }),
  statsComparison: (body: CmpRequest): Endpoint<CmpResp> => ({
    path: 'statistics/comparison',
    body,
  }),
  voterTypes: (body: VtRequest): Endpoint<VtResp> => ({
    path: 'statistics/voter/type',
    body,
  }),
};
