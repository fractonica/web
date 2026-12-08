/**
 * model.js - balanced quinary phase glyphs (the owner's design, 2026-12-07):
 * the counting and the outlines, for the lab page and its test. A first
 * experiment with the look; nothing of it is in the SPEC or the core.
 *
 * THE COUNT is SPEC section 4.1 with base 5 in place of 3. A glyph of d
 * strokes holds the values -M..M with
 *
 *     M = (5^d - 1) / 2          d = 1 -> M = 2,   d = 2 -> M = 12,   d = 3 -> M = 62
 *
 * and one cycle has 4M states: 8 for one stroke, 48 = (5^2 - 1) * 2 for two,
 * 248 = (5^3 - 1) * 2 for three.
 * The states rise from 0 to M, fall to -M and rise back to 0; the derivative
 * dot marks the falling branch, and both extrema are bare (as in 4.1):
 *
 *     one stroke    0  1  2  1. 0. -1. -2  -1
 *     two strokes   0 ... 12,  11. ... -11.,  -12,  -11 ... -1
 *
 * A value has d balanced quinary digits q in {-2, -1, 0, 1, 2}, least
 * significant first: v = q0 + 5 q1 + 25 q2.
 *
 * THE STROKES. A digit is drawn where the stem ends:
 *   0        a bar across the stem a little in from its end, so that the
 *            stem's end stands out beyond it: a cross, which shows which
 *            end is which (the owner's fourth round; before, a bar at the
 *            very end). Half as long each way as an arc reaches (the
 *            owner's second round), so as wide as one arc. In the middle of
 *            a three-stroke stem it crosses at the middle;
 *   1 and -1 a CONVEX arc, which bulges away from the glyph (up at the top,
 *            down at the bottom);
 *   2 and -2 a CONCAVE arc, which bulges into the glyph;
 * every arc a half circle from the end of the stem out to one side, so it
 * leaves the stem along it. The side gives the sign: positive arcs on the
 * left, negative on the right (the owner's words; `plus: 'right'` is the
 * mirror, the way the first sketch has it: 1 = r, -1 = 7).
 *
 * SETTLED (the owner, 2026-12-07, from the page's controls): positive arcs on
 * the left, the least significant digit at the top, all heights equal, the
 * middle turning like the top end, facing arcs merged, stems 5 and 7, ink 0.3;
 * then zero a cross, and merging for three strokes only. These are the
 * defaults; the switches stay only to compare.
 *
 * THE GLYPH (the second sketch: simpler than SPEC 9.1, where every trit has
 * its own segment of a long stem). One short stem; one stroke has its digit
 * at the top end; two strokes have one digit at each end, the least
 * significant at the top unless `low: 'bottom'`. So the bottom end is the top
 * end turned upside down: a 1 there is a cup that hangs below the stem.
 *
 * Three strokes (the owner: "same construction rules") put the third digit
 * half way down a longer stem (`stem3` = 7, the owner's), digits in order
 * from the top (least significant first unless `low: 'bottom'`). The middle
 * has no outside of its own, so it turns like one of the ends: `middle:
 * 'top'` (the default, the owner's choice) like the top
 * end; `middle: 'bottom'` like the bottom end, so that the upper half of a
 * three-stroke glyph reads as the two-stroke glyph of its two low digits (the
 * same strokes, exactly so with natural heights and merging off). A middle
 * stroke is never drawn in: only the ends are. At the default stems no two
 * strokes come closer than half a unit.
 *
 * MERGING (the owner's third round, three strokes only). Where two
 * neighbouring arcs on one side face each other, the upper one bulging down
 * onto the lower one, which bulges up (an "x" against the stem), the pair
 * gives way to one stroke: a quarter circle (half an arc) of radius `reach`,
 * so as wide as an arc, that leaves the stem at the lower arc's place along
 * the stem and comes out level at the outer edge, where the upper arc reached.
 * The middle bulges one way only, so a glyph has at most one such pair. With
 * the middle turning like the top end these are the 20 glyphs the owner
 * circled: a top 2 over a middle 1 of the same sign (any bottom digit), and a
 * middle 2 over a bottom 2 of the same sign (any top digit). Where the top
 * arc is the one merged away the stem keeps its full length and its top end
 * is bare (the owner's choice), so every three-stroke glyph stays one height.
 *
 * HEIGHTS. `height: 'equal'` (the default: the owner tried it and chose it,
 * 2026-12-07) gives every glyph the height of a zero to zero glyph: a convex
 * arc is drawn in by its radius, so that its crown lies where the end of a
 * zero's stem or a concave arc's rims would, and the stem between the ends is stem, stem - r
 * or stem - 2r. `height: 'natural'` (kept to compare) has the same stem in
 * every glyph, so a convex arc stands out beyond the others and glyphs differ
 * in height (one radius more for each convex end).
 *
 * Geometry in design units, y down, the top edge of the stem at y = 0:
 *   stem      `stem` = 5 from end to end (the owner's choice); three
 *             strokes `stem3` = 7 (the owner's choice)
 *   arc       a half circle of diameter `reach` = 2, so radius r = 1
 *   bar       from -bar to bar across the stem, `bar` = 1 = reach / 2,
 *             `cross` = 0.75 in from the end
 *   ink       0.3, round caps and joins
 *   dot       radius 0.3 at (0, -1.75), as SPEC 9.1
 * The box of a glyph depends on its strokes and the heights, never on its value.
 */

export const BASE = 5;
/** The constructions drawn here: a digit at the top end; one at each end; and one in the middle as well. */
export const MAX_STROKES = 3;

export const GEOMETRY = Object.freeze({
  stem: 5, //    from end to end
  stem3: 7, //   the same for three strokes
  reach: 2, //   how far an arc reaches from the stem: its diameter
  bar: 1, //     the zero bar's half width: half an arc's reach (the owner's second round)
  cross: 0.75, // how far in from the end of the stem the zero bar crosses it (the owner's fourth round)
  ink: 0.3, //   line width
  dotY: -1.75, // centre of the derivative dot
  dotR: 0.3, //  its radius
});

const mod = (n, m) => ((n % m) + m) % m;

function checkStrokes(strokes) {
  if (!Number.isInteger(strokes) || strokes < 1 || strokes > MAX_STROKES) {
    throw new RangeError(`strokes must be 1..${MAX_STROKES}, not ${strokes}`);
  }
}

/** M, the extreme value of a glyph of `strokes` strokes: 2, 12 or 62. */
export function extreme(strokes) {
  checkStrokes(strokes);
  return (BASE ** strokes - 1) / 2;
}

/** The states in one cycle: 4M, so 8, 48 or 248. */
export function stateCount(strokes) {
  return 4 * extreme(strokes);
}

/**
 * The state `index` of a cycle (taken mod 4M): its value, derivative and dot.
 * @returns {{ index: number, value: number, derivative: -1 | 0 | 1, dotted: boolean }}
 */
export function stateOf(index, strokes) {
  const m = extreme(strokes);
  const i = mod(index, 4 * m);
  if (i < m) return { index: i, value: i, derivative: 1, dotted: false };
  if (i === m) return { index: i, value: m, derivative: 0, dotted: false };
  if (i < 3 * m) return { index: i, value: 2 * m - i, derivative: -1, dotted: true };
  if (i === 3 * m) return { index: i, value: -m, derivative: 0, dotted: false };
  return { index: i, value: i - 4 * m, derivative: 1, dotted: false };
}

/** The balanced quinary digits of `value`, least significant first. */
export function digitsOf(value, strokes) {
  const m = extreme(strokes);
  if (!Number.isInteger(value) || Math.abs(value) > m) throw new RangeError(`value must be -${m}..${m}, not ${value}`);
  const digits = [];
  let rest = value;
  for (let k = 0; k < strokes; k += 1) {
    const digit = mod(rest + 2, BASE) - 2;
    digits.push(digit);
    rest = (rest - digit) / BASE;
  }
  return digits;
}

/** The value of balanced quinary digits, least significant first. */
export function valueOf(digits) {
  return digits.reduce((sum, digit, k) => sum + digit * BASE ** k, 0);
}

/**
 * What is drawn down the stem, top first: a digit at each place, or null for
 * a bare end (the bottom of a one-stroke glyph). Two digits are at the top
 * and the bottom end; three at the top, the middle and the bottom.
 * @param {readonly number[]} digits least significant first
 * @param {{ low?: 'top' | 'bottom' }} [options]
 */
export function endsOf(digits, { low = 'top' } = {}) {
  if (digits.length === 1) return [digits[0], null];
  return low === 'bottom' ? [...digits].reverse() : [...digits];
}

/** The places down the stem of a glyph with `count` places (endsOf's length). */
export const placesOf = (count) => (count === 3 ? ['top', 'middle', 'bottom'] : ['top', 'bottom']);

/** The geometry of a glyph of `strokes` strokes: three have their own, longer stem. */
export function geometryFor(strokes, geometry = GEOMETRY) {
  return strokes === 3 ? { ...geometry, stem: geometry.stem3 ?? geometry.stem } : geometry;
}

/** The side the arc of `digit` is on: -1 left, 1 right (0 for the bar). */
export function sideOf(digit, { plus = 'left' } = {}) {
  return Math.sign(digit) * (plus === 'right' ? 1 : -1);
}

/**
 * Which way the stroke of `digit` at a place bulges on the page: -1 up, 1
 * down, 0 for the bar. Convex is away from the glyph, concave into it; the
 * middle turns like one of the ends.
 * @param {number} digit
 * @param {'top' | 'middle' | 'bottom'} at
 * @param {{ middle?: 'top' | 'bottom' }} [options]
 */
export function bulgeOf(digit, at, { middle = 'top' } = {}) {
  if (digit === 0) return 0;
  const turnsLike = at === 'middle' ? middle : at;
  const outward = turnsLike === 'top' ? -1 : 1; // up at the top, down at the bottom
  return Math.abs(digit) === 1 ? outward : -outward;
}

/**
 * Where two arcs face each other in a three-stroke glyph (see MERGING): the
 * place k of the upper one, so k and k + 1 merge; -1 where none do.
 * @param {readonly (number | null)[]} ends top first, as endsOf gives them
 * @param {{ middle?: 'top' | 'bottom' }} [options]
 */
export function facingOf(ends, options = {}) {
  if (ends.length !== 3) return -1;
  const places = placesOf(3);
  for (let k = 0; k < 2; k += 1) {
    const [upper, lower] = [ends[k], ends[k + 1]];
    if (upper === 0 || lower === 0 || Math.sign(upper) !== Math.sign(lower)) continue;
    if (bulgeOf(upper, places[k], options) === 1 && bulgeOf(lower, places[k + 1], options) === -1) return k;
  }
  return -1;
}

/**
 * Where a place on the stem is (its y), with `digit` drawn there (null: a bare
 * end). Natural: the ends are `stem` apart. Equal: a convex end moves in by
 * the radius, so that its crown is where the other ends are. The middle is
 * half way between the box's edges, and stays there.
 * @param {number | null} digit
 * @param {'top' | 'middle' | 'bottom'} at
 * @param {{ height?: 'natural' | 'equal', geometry?: typeof GEOMETRY }} [options]
 */
export function endLevel(digit, at, { height = 'equal', geometry = GEOMETRY } = {}) {
  if (at === 'middle') return geometry.stem / 2;
  const inward = height === 'equal' && digit !== null && Math.abs(digit) === 1 ? geometry.reach / 2 : 0;
  return at === 'top' ? inward : geometry.stem - inward;
}

/**
 * The stroke of `digit` at a place on the stem, as an SVG path in design units.
 * @param {number} digit -2..2
 * @param {'top' | 'middle' | 'bottom'} at
 * @param {{ plus?: 'left' | 'right', height?: 'natural' | 'equal', middle?: 'bottom' | 'top', geometry?: typeof GEOMETRY }} [options]
 */
export function strokePath(digit, at, { plus = 'left', height = 'equal', middle = 'top', geometry = GEOMETRY } = {}) {
  const { reach, bar } = geometry;
  if (!Number.isInteger(digit) || Math.abs(digit) > 2) throw new RangeError(`a digit is -2..2, not ${digit}`);
  const y = endLevel(digit, at, { height, geometry });
  if (digit === 0) {
    const inward = at === 'top' ? 1 : at === 'bottom' ? -1 : 0; // the middle bar crosses at the middle already
    const at0 = y + inward * (geometry.cross ?? 0);
    return `M ${-bar} ${at0} L ${bar} ${at0}`;
  }
  const side = sideOf(digit, { plus });
  const bulge = bulgeOf(digit, at, { middle });
  // SVG's sweep flag 1 turns clockwise on the screen: going right, that bulges up
  const sweep = side > 0 === bulge < 0 ? 1 : 0;
  const r = reach / 2;
  return `M 0 ${y} A ${r} ${r} 0 0 ${sweep} ${side * reach} ${y}`;
}

/**
 * The stroke that stands for two facing arcs (see MERGING), drawn where the
 * lower one, of `digit` at `at`, was: a quarter circle of radius `reach`
 * from the stem, along it, up and out to come level at the outer edge.
 * The lower of two facing arcs bulges up, so it is never a drawn-in end.
 * @param {number} digit -2..2, not 0
 * @param {'middle' | 'bottom'} at
 * @param {{ plus?: 'left' | 'right', geometry?: typeof GEOMETRY }} [options]
 */
export function mergedPath(digit, at, { plus = 'left', geometry = GEOMETRY } = {}) {
  const { reach } = geometry;
  const y = endLevel(digit, at, { height: 'natural', geometry });
  const side = sideOf(digit, { plus });
  // its centre is level with the stem's end of it, a reach out: going right that is clockwise
  return `M 0 ${y} A ${reach} ${reach} 0 0 ${side > 0 ? 1 : 0} ${side * reach} ${y - reach}`;
}

/**
 * Everything drawn for one state: the lines (stem and strokes) and the dot.
 * @param {{ value: number, dotted: boolean }} state
 * @param {number} strokes 1, 2 or 3
 * Three strokes are drawn with `stem3` and, unless `merge: false`, merge
 * two facing arcs into one stroke (see MERGING); `merged` is then the place
 * of the upper of the two, else -1. The stem keeps its length either way.
 * @param {{ plus?: 'left' | 'right', low?: 'top' | 'bottom', height?: 'natural' | 'equal', middle?: 'top' | 'bottom', merge?: boolean, geometry?: typeof GEOMETRY }} [options]
 * @returns {{ lines: string[], dot: { x: number, y: number, r: number } | null, ends: (number | null)[], merged: number }}
 */
export function glyphOf(state, strokes, options = {}) {
  const geometry = geometryFor(strokes, options.geometry);
  const ends = endsOf(digitsOf(state.value, strokes), options);
  const places = placesOf(ends.length);
  const levels = { height: options.height, geometry };
  const lines = [`M 0 ${endLevel(ends[0], 'top', levels)} L 0 ${endLevel(ends.at(-1), 'bottom', levels)}`];
  const merged = options.merge === false ? -1 : facingOf(ends, options);
  ends.forEach((digit, k) => {
    if (digit === null || k === merged) return;
    const at = places[k];
    lines.push(merged >= 0 && k === merged + 1 ? mergedPath(digit, at, { ...options, geometry }) : strokePath(digit, at, { ...options, geometry }));
  });
  const dot = state.dotted ? { x: 0, y: geometry.dotY, r: geometry.dotR } : null;
  return { lines, dot, ends, merged };
}

/**
 * The box that holds every state of a glyph of `strokes` strokes, ink and dot
 * included; it does not depend on the value.
 * @param {number} strokes
 * @param {typeof GEOMETRY} [geometry]
 * @param {'natural' | 'equal'} [height]
 */
export function boundsOf(strokes, geometry = GEOMETRY, height = 'equal') {
  checkStrokes(strokes);
  const { stem, reach, ink, dotY, dotR } = geometryFor(strokes, geometry);
  const half = ink / 2;
  const crown = height === 'equal' ? 0 : reach / 2; // how far a convex arc stands out
  return {
    minX: -reach - half,
    maxX: reach + half,
    minY: Math.min(dotY - dotR, -crown - half),
    maxY: (strokes >= 2 ? stem + crown : stem) + half,
  };
}
