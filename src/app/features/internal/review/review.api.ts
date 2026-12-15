import type { Endpoint } from '../../../core/api/endpoints';
import type {
  CandidateReview,
  Kind,
  ReviewApproveRequest,
  ReviewApproveResult,
  ReviewList,
  ReviewListRequest,
  VillageReview,
} from './review.types';

const SEGMENT: Record<Kind, string> = { candidates: 'candidate', villages: 'village' };

const route = <T>(path: string, body: unknown, key: string): Endpoint<T> => ({
  path: 'review/' + path,
  body,
  fresh: true,
  headers: { 'X-Review-Key': key },
});

export const reviewList = <K extends Kind>(
  kind: K,
  key: string,
  body: ReviewListRequest = {},
): Endpoint<ReviewList<K extends 'candidates' ? CandidateReview : VillageReview>> =>
  route(SEGMENT[kind] + '/list', body, key);

export const reviewApprove = (
  kind: Kind,
  key: string,
  body: ReviewApproveRequest,
): Endpoint<ReviewApproveResult> => route(SEGMENT[kind] + '/approve', body, key);

export const LIST_TIMEOUT = 30_000;
export const APPROVE_TIMEOUT = 60_000;
