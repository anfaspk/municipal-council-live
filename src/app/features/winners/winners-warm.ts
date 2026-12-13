import type { Photos } from '../../core/photo/photos.service';
import { WWil } from '../../domain/winners/winners';
import { cardFaces, SCENE_IMG } from './winners.model';

let held: HTMLImageElement | null = null;

export function preloadScene(): void {
  if (held || typeof Image === 'undefined') return;
  const img = new Image();
  img.decoding = 'async';
  img.src = SCENE_IMG;
  held = img;
  img.decode().catch(() => {
    if (held === img) held = null;
  });
}

export function warmWinners(
  photos: Photos,
  scene: boolean,
  wils: readonly (WWil | null | undefined)[],
): void {
  if (scene) preloadScene();
  photos.warmFaces(cardFaces(wils));
}
