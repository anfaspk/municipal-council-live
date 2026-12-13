import { PhotoSize } from './photo-path';

export const APP_PHOTO_SET = '2026v1';
export const APP_PHOTO_DIR = 'assets/CandidateImages/' + APP_PHOTO_SET;
export const CDN_TYPE: Readonly<Record<PhotoSize, string>> = Object.freeze({
  sm: '11',
  md: '10',
  lg: '1',
});
