import { t, TextPart, tParts } from '../../../core/i18n/i18n';
import type { Tick } from '../../../data/ticker.store';
import { fmt, hourStr, pct } from '../../../domain/format';

export function tickWords(tick: Tick): TextPart[] {
  if (tick.kind === 'counted') return tParts('counted', { g: tick.gov, v: fmt(tick.votes) }, ['v']);
  if (tick.kind === 'passes') return tParts('passes', { g: tick.gov, p: pct(tick.p) }, ['g']);
  if (tick.kind === 'hour') {
    const a = hourStr(tick.from),
      b = hourStr(tick.from + 1);
    return tick.win === 'level'
      ? tParts('ixHrsTickEq', { a, b, y: tick.y, o: tick.o }, ['y'])
      : tParts('ixHrsTick', { a, b, y: tick.y, n: fmt(tick.n) }, ['y']);
  }
  return [
    { text: t('finalCount'), bold: true },
    { text: ' · ' + pct(tick.turnout), bold: false },
  ];
}
