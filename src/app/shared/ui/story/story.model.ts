export type StoryStep = 'next' | 'prev';
export type SegState = 'done' | 'on' | 'todo';

export function tapZone(x: number, left: number, width: number, rtl: boolean): StoryStep {
  const endHalf = rtl ? x < left + width / 2 : x >= left + width / 2;
  return endHalf ? 'next' : 'prev';
}

export const segState = (k: number, index: number): SegState =>
  k < index ? 'done' : k === index ? 'on' : 'todo';
