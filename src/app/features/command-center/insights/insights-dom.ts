import { reducedMotion } from '../../../shared/motion/reduced-motion';
import { flushStyle } from '../../../shared/motion/restart-animation';

const INK = 'transform .62s cubic-bezier(.7,0,.25,1) ';
export function moveInk(dock: HTMLElement, tb: HTMLElement, instant: boolean): void {
  const pills = [...dock.querySelectorAll<HTMLElement>('.ix-ink')],
    d0 = dock.querySelector<HTMLElement>('.ix-drop.d1')!,
    d1 = dock.querySelector<HTMLElement>('.ix-drop.d2')!,
    all = [...pills, d0, d1];
  const l = tb.offsetLeft,
    w = tb.offsetWidth,
    cx = l + w / 2,
    still = instant || reducedMotion();
  if (still) all.forEach((e) => (e.style.transition = 'none'));
  else {
    pills.forEach((e, i) => (e.style.transition = INK + i * 0.07 + 's'));
    d0.style.transition = 'transform .8s cubic-bezier(.6,0,.2,1) .06s';
    d1.style.transition = 'transform .95s cubic-bezier(.6,0,.2,1) .12s';
  }
  pills.forEach((e) => {
    e.style.width = w + 'px';
    e.style.transform = `translateX(${l}px)`;
  });
  d0.style.transform = `translateX(${cx - 7}px)`;
  d1.style.transform = `translateX(${cx - 5}px)`;
  if (still) {
    flushStyle(dock);
    all.forEach((e) => (e.style.transition = ''));
  }
}

export function replayAges(age: HTMLElement): void {
  age.classList.remove('ix-ain');
  flushStyle(age.querySelector('.ix-abar') ?? age);
  age.classList.add('ix-ain');
}
