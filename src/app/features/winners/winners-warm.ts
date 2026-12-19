import type { Photos } from '../../core/photo/photos.service';
import { WWil } from '../../domain/winners/winners';
import { cardFaces } from './winners.model';

export function warmWinners(photos: Photos, wils: readonly (WWil | null | undefined)[]): void {
  photos.warmFaces(cardFaces(wils));
}
