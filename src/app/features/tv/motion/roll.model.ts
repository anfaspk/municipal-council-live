
export interface Piece {
  key: string;
  text: string;
  at: number;
  digit: boolean;
  num: number;
}

export interface RollCell {
  key: string;
  lines: string[];
  from: number;
  to: number;
  was: Piece | null;
  now: Piece | null;
}

const NUM = /[0-9\u0660-\u0669](?:[.,\u066B\u066C]?[0-9\u0660-\u0669])*/g;
const DIGIT = /[0-9\u0660-\u0669]/;
const POINT = /[.\u066B]/;
const MARKS = /[\u061C\u200E\u200F\u2066-\u2069]/g;
const valueOf = (d: string): number => d.charCodeAt(0) & 0xf;
const digitLike = (d: string, v: number): string =>
  String.fromCharCode(d.charCodeAt(0) - valueOf(d) + v);

export function piecesOf(s: string): Piece[] {
  const out: Piece[] = [];
  let end = 0,
    num = 0;
  const words = (from: number, to: number) => {
    const raw = s.slice(from, to),
      text = raw.trim();
    if (text.replace(MARKS, ''))
      out.push({ key: 'w' + num, text, at: from + raw.indexOf(text), digit: false, num: -1 });
  };
  for (const m of s.matchAll(NUM)) {
    const n = m[0],
      point = n.search(POINT),
      whole = point < 0 ? n.length : point;
    words(end, m.index);
    let left = n.slice(0, whole).replace(/[^0-9\u0660-\u0669]/g, '').length;
    for (let i = 0; i < n.length; i++) {
      const c = n[i]!,
        digit = DIGIT.test(c),
        place = i > point && point >= 0 ? 'f' + (i - point) : digit ? 'i' + --left : 's' + left;
      out.push({
        key: num + (i === point ? 'p' : place),
        text: c,
        at: m.index + i,
        digit,
        num,
      });
    }
    end = m.index + n.length;
    num++;
  }
  words(end, s.length);
  return out;
}

const numbersOf = (s: string): number[] =>
  (s.match(NUM) ?? []).map(
    (n) =>
      +n.replace(/[,\u066C]/g, '').replace(/./g, (c) => (DIGIT.test(c) ? '' + valueOf(c) : '.')),
  );

export function rollCells(a: string, b: string): RollCell[] {
  const was = new Map(piecesOf(a).map((p) => [p.key, p])),
    now = piecesOf(b),
    va = numbersOf(a),
    vb = numbersOf(b),
    cells = now.map((n): RollCell => {
      const w = was.get(n.key) ?? null,
        base = { key: n.key, was: w, now: n };
      was.delete(n.key);
      if (!w || w.text === n.text) return { ...base, lines: [n.text], from: 0, to: 0 };
      const up = (vb[n.num] ?? 0) >= (va[n.num] ?? 0);
      let lines = [w.text, n.text];
      if (w.digit && n.digit) {
        const x = valueOf(w.text),
          steps = (up ? valueOf(n.text) - x + 10 : x - valueOf(n.text) + 10) % 10;
        lines = Array.from({ length: steps + 1 }, (_, i) =>
          digitLike(n.text, (x + (up ? i : -i) + 10) % 10),
        );
      }
      return up
        ? { ...base, lines, from: 0, to: lines.length - 1 }
        : { ...base, lines: lines.reverse(), from: lines.length - 1, to: 0 };
    });
  was.forEach((w) =>
    cells.push({ key: w.key, was: w, now: null, lines: [w.text], from: 0, to: 0 }),
  );
  return cells;
}
