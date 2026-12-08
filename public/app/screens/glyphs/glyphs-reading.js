/**
 * glyphs-reading.js - what the GLYPHS screen says, as data (no DOM): the charts of the balanced quinary glyphs
 * and the converter from a decimal number to glyphs.
 *
 * Every glyph is a state of model/shim-quinary-glyph.js, which draws it: a SCALAR glyph is a value with no
 * derivative (the undotted state that shows it, `quinaryScalarState`); a PHASE glyph is any state of the cycle,
 * the dot on its falling branch (SPEC 4.1 with base 5: 8 states for one stroke, 48 for two).
 *
 * THE CONVERTER writes a whole number n in glyphs, the most significant first:
 *   scalar  balanced base 5 (one stroke) or 25 (two strokes): digits -2..2 or -12..12, n of either sign,
 *           each digit a scalar glyph; zero is one glyph
 *   phase   base 8 or 48, n from 0 up: each digit a state of the cycle, an odometer as the Sun's (its two
 *           glyphs are base 48)
 * Worked in BigInt, so every number the core's formatters take (int64) is written exactly.
 */
import { quinaryExtreme, quinaryScalarState, quinaryState, quinaryStateCount } from '../../model/shim-quinary-glyph.js';

/** The kinds of glyph the converter writes. */
export const KINDS = Object.freeze(['scalar', 'phase']);
/** The largest magnitude the converter takes: the core formats int64. */
export const LARGEST = 2n ** 63n - 1n;

const SIDE = 5;
const mod = (n, m) => ((n % m) + m) % m;

/**
 * The 5 x 5 chart of two-stroke scalar glyphs in reading order, -12 top left to 12 bottom right: row r has the
 * bottom digit r - 2, column c the top digit c - 2, so value = top + 5 x bottom and 0 is in the middle.
 * @returns {{ value: number, state: number, top: number, bottom: number }[][]}
 */
export function scalarGrid() {
  return Array.from({ length: SIDE }, (_, row) =>
    Array.from({ length: SIDE }, (_, column) => {
      const top = column - 2;
      const bottom = row - 2;
      const value = top + SIDE * bottom;
      return { value, state: quinaryScalarState(value, 2), top, bottom };
    }),
  );
}

/** The five one-stroke scalar glyphs, -2..2: the top digit of every glyph in the grid's column above. */
export function scalarRow() {
  const m = quinaryExtreme(1);
  return Array.from({ length: 2 * m + 1 }, (_, k) => ({ value: k - m, state: quinaryScalarState(k - m, 1) }));
}

/**
 * State `index` of a cycle of `strokes`-stroke glyphs, described: its value, and where the cycle is going.
 * Rising from 0 to the peak, falling (the dot) through the node to the valley, rising again to the end.
 * @returns {{ index: number, count: number, value: number, dotted: boolean, slope: 'rising' | 'peak' | 'falling' | 'valley' }}
 */
export function describeState(index, strokes) {
  const m = quinaryExtreme(strokes);
  const state = quinaryState(index, strokes);
  const slope = state.index === m ? 'peak' : state.index === 3 * m ? 'valley' : state.dotted ? 'falling' : 'rising';
  return { index: state.index, count: 4 * m, value: state.value, dotted: state.dotted, slope };
}

/**
 * The one-stroke state at the same phase as two-stroke state `index`: floor(8 p) from floor(48 p), exactly
 * (48 is 6 x 8, so state 6k..6k+5 of the inner ring lies under state k of the outer one).
 */
export function oneStrokeUnder(index) {
  return Math.floor((index * quinaryStateCount(1)) / quinaryStateCount(2));
}

/**
 * Read a whole number typed in base 10: digits, an optional sign in front (- or + or the minus sign), spaces
 * between groups of digits allowed.
 * @param {string} text
 * @returns {{ ok: true, n: bigint } | { ok: false, why: 'empty' | 'digits' | 'large' }}
 */
export function parseDecimal(text) {
  const plain = text.replace(/\s+/g, '');
  if (plain === '') return { ok: false, why: 'empty' };
  const match = /^([-+−]?)(\d+)$/.exec(plain);
  if (!match) return { ok: false, why: 'digits' };
  const magnitude = BigInt(match[2]);
  if (magnitude > LARGEST) return { ok: false, why: 'large' };
  return { ok: true, n: /[-−]/.test(match[1]) ? -magnitude : magnitude };
}

/**
 * Write n in glyphs (see THE CONVERTER above), the most significant first.
 * @param {bigint} n
 * @param {'scalar' | 'phase'} kind
 * @param {1 | 2} strokes
 * @returns {{ ok: true, base: number, glyphs: { state: number, digit: number, weight: bigint }[] } | { ok: false, why: 'negative' }}
 *   digit: the value a scalar glyph shows, or the state a phase glyph is in; weight: what one of it counts
 */
export function convert(n, kind, strokes) {
  const m = BigInt(quinaryExtreme(strokes));
  const base = kind === 'scalar' ? 2n * m + 1n : 4n * m;
  if (kind === 'phase' && n < 0n) return { ok: false, why: 'negative' };
  const glyphs = [];
  let rest = n;
  let weight = 1n;
  do {
    // balanced digits are taken round -M..M; an odometer's 0..base-1
    const digit = kind === 'scalar' ? mod(rest + m, base) - m : mod(rest, base);
    const value = Number(digit);
    glyphs.unshift({ state: kind === 'scalar' ? quinaryScalarState(value, strokes) : value, digit: value, weight });
    rest = (rest - digit) / base;
    weight *= base;
  } while (rest !== 0n);
  return { ok: true, base: Number(base), glyphs };
}
