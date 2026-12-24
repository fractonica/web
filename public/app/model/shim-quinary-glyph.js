/**
 * shim-quinary-glyph.js - TEMPORARY SHIM: the two-stroke balanced QUINARY phase glyph (48 states).
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │ THIS FILE IS A SHIM. The core draws and counts the ternary glyphs of    │
 * │ SPEC 4 and 9 (frc_glyph_*, frc_odometer_at); the owner replaced the pair │
 * │ of two-stroke ternary glyphs (16 x 16 states) with ONE two-stroke       │
 * │ quinary glyph (2026-12-08, settled in web/lab/quinary-glyphs), and the  │
 * │ Sun's three with two of them, which no core function counts or         │
 * │ outlines yet. Requested:                                                │
 * │   frc_status_t frc_glyph5_at(const frc_catalogue_t *, frc_time_t t,     │
 * │       uint8_t level, uint8_t strokes, frc_glyph5_t *out);               │
 * │       // state, value, dot, digits, next_change                          │
 * │   frc_status_t frc_sync_glyph5_odometer(const frc_catalogue_t *,        │
 * │       frc_time_t t, uint8_t strokes, uint8_t digits, frc_odometer_t *); │
 * │   frc_status_t frc_glyph5_odometer_at(const frc_catalogue_t *,          │
 * │       frc_time_t t, uint8_t level, uint8_t strokes, uint8_t digits,     │
 * │       frc_odometer_t *out);          // a cycle's phase as k glyphs      │
 * │   frc_status_t frc_glyph5_path(uint16_t index, uint8_t strokes,         │
 * │       const frc_glyph_style_t *, frc_path_t *out);                      │
 * │ When they exist, delete this file and call them.                        │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * THE COUNT is SPEC 4.1 with base 5: two strokes hold -M..M with
 * M = (5^2 - 1) / 2 = 12, so a cycle has 4M = 48 states, rising 0..12, falling
 * 11. .. -11. (dotted), -12, rising -11 .. -1. The state of a cycle at phase p
 * (the core's frc_frac_t, 0.32 fixed point) is floor(48 p), worked in
 * integers; the next state begins at the first microsecond the core gives
 * for its phase (`cat.timeAtPhase`), the last one at the cycle's end.
 *
 * THE GLYPH (the owner's settled defaults): one stem 5 u long; the least
 * significant digit at its top end, the other at its bottom end; 0 a bar
 * across the stem 0.75 u in from the end (half width 1); 1 / -1 a convex half
 * circle (radius 1, bulging away from the glyph), drawn in by its radius so
 * every glyph has one height; 2 / -2 a concave half circle (bulging into the
 * glyph); positive digits on the left, negative on the right; ink 0.3 u with
 * round caps; the derivative dot (radius 0.3 at y = -1.75) on the falling
 * branch, as SPEC 9.1. Same construction as the iOS app's
 * `ShimCoreGaps.quinaryOutline`.
 *
 * ONE STROKE (the GLYPHS screen only): the same stem with its one digit at
 * the top end and the bottom end bare, as the lab draws it. It holds -2..2,
 * so its cycle has 4 x 2 = 8 states: 0 1 2 1. 0. -1. -2 -1. Every function
 * below takes `strokes` (1 or 2, default 2); the instrument uses two only.
 * A SCALAR glyph is a value with no derivative: the undotted state that
 * shows it (`quinaryScalarState`).
 *
 * Pure-safe: nothing here is an Earth unit.
 */

/** Strokes, the extreme value and the states of the glyph. */
export const QUINARY_STROKES = 2;
const BASE = 5;
/** M, the extreme value of a glyph of `strokes` strokes: 2 for one, 12 for two. */
export function quinaryExtreme(strokes = QUINARY_STROKES) {
  if (strokes !== 1 && strokes !== 2) throw new RangeError(`a quinary glyph has 1 or 2 strokes, not ${strokes}`);
  return (BASE ** strokes - 1) / 2;
}
const M = quinaryExtreme(); // 12
export const QUINARY_STATES = 4 * M; // 48
/** The states of a cycle of glyphs of `strokes` strokes: 8 for one, 48 for two. */
export const quinaryStateCount = (strokes = QUINARY_STROKES) => 4 * quinaryExtreme(strokes);

/** The geometry in design units (y down, the stem's top at y = 0). */
export const QUINARY_GEOMETRY = Object.freeze({ stem: 5, reach: 2, bar: 1, cross: 0.75, ink: 0.3, dotY: -1.75, dotR: 0.3 });

/** The box every state's ink fits in, design units (it does not depend on the state). */
export const QUINARY_BOUNDS = Object.freeze({
  minX: -QUINARY_GEOMETRY.reach - QUINARY_GEOMETRY.ink / 2,
  maxX: QUINARY_GEOMETRY.reach + QUINARY_GEOMETRY.ink / 2,
  minY: QUINARY_GEOMETRY.dotY - QUINARY_GEOMETRY.dotR,
  maxY: QUINARY_GEOMETRY.stem + QUINARY_GEOMETRY.ink / 2,
});

/** Distance from the top of the stem to the vertical centre of the glyph (stem end to the dot's top), design units. */
export const QUINARY_BOX_CENTRE = (QUINARY_GEOMETRY.stem + QUINARY_BOUNDS.minY) / 2;

const PHASE_ONE = 4294967296n; // 2^32: one whole cycle in frc_frac_t
const mod = (n, m) => ((n % m) + m) % m;

/**
 * The quinary state a cycle shows and when the next begins.
 * @param {import('../../lib/fractonica.js').Catalogue} cat
 * @param {number} level
 * @param {{ cycle: bigint, phase: number, end: bigint | null }} cycle the core's cycle at the instant (`cat.cycleAt`)
 * @returns {{ state: number, nextChange: bigint | null }}
 */
export function quinaryAt(cat, level, cycle) {
  const state = Number((BigInt(cycle.phase) * BigInt(QUINARY_STATES)) / PHASE_ONE);
  if (state + 1 >= QUINARY_STATES) return { state, nextChange: cycle.end };
  // the first phase of the next state: ceil((state + 1) / 48 of a cycle)
  const phase = (BigInt(state + 1) * PHASE_ONE + BigInt(QUINARY_STATES) - 1n) / BigInt(QUINARY_STATES);
  return { state, nextChange: cat.timeAtPhase(level, cycle.cycle, Number(phase)) ?? cycle.end };
}

/** Glyphs of the Sun's quinary odometer: 48 x 48 = 2304 states of a sync (about 2.5 minutes each). */
export const SUN_QUINARY_DIGITS = 2;

/**
 * The sync's phase as an odometer of `digits` two-stroke quinary glyphs (SPEC 7.3's sync odometer, base 48 in
 * place of the ternary glyphs' 16; requested: `frc_sync_glyph5_odometer`). The state is floor(48^digits x phase),
 * worked in integers from the core's sync phase; the digits are its base-48 digits, coarsest first, as the core's
 * odometers give them; the next state begins at the core's first microsecond of its phase
 * (`cat.timeAtSyncPhase`), the last one at the sync's end.
 * @param {import('../../lib/fractonica.js').Catalogue} cat
 * @param {{ sync: number, phase: number, end: bigint | null }} sync the core's sync at the instant (`cat.syncAt`)
 * @param {number} [digits]
 * @returns {{ digits: number[], nextChange: bigint | null }}
 */
export function quinarySyncOdometer(cat, sync, digits = SUN_QUINARY_DIGITS) {
  const base = BigInt(QUINARY_STATES);
  const states = base ** BigInt(digits);
  const state = (BigInt(sync.phase) * states) / PHASE_ONE;
  const shown = [];
  for (let k = 0, rest = state; k < digits; k += 1, rest /= base) shown.unshift(Number(rest % base));
  if (state + 1n >= states) return { digits: shown, nextChange: sync.end };
  const phase = ((state + 1n) * PHASE_ONE + states - 1n) / states;
  return { digits: shown, nextChange: cat.timeAtSyncPhase(sync.sync, Number(phase)) ?? sync.end };
}

/**
 * A cycle's phase as an odometer of `digits` two-stroke quinary glyphs (SPEC 5 with base 48 in place of the
 * ternary glyphs' 16; requested: `frc_glyph5_odometer_at`): the state is floor(48^digits x phase), worked in
 * integers from the core's phase; the digits are its base-48 digits, coarsest first, so the first is the
 * single glyph of `quinaryAt`. The DIARY's Pentad pages show the Delta's phase this way (the owner, 2026-12-14:
 * "Delta phase glyph using 2 double stroke digits").
 * @param {import('../../lib/fractonica.js').Catalogue} cat
 * @param {number} level
 * @param {{ cycle: bigint, phase: number, end: bigint | null }} cycle the core's cycle at the instant (`cat.cycleAt`)
 * @param {number} [digits]
 * @returns {{ digits: number[], nextChange: bigint | null }}
 */
export function quinaryOdometer(cat, level, cycle, digits = 2) {
  const base = BigInt(QUINARY_STATES);
  const states = base ** BigInt(digits);
  const state = (BigInt(cycle.phase) * states) / PHASE_ONE;
  const shown = [];
  for (let k = 0, rest = state; k < digits; k += 1, rest /= base) shown.unshift(Number(rest % base));
  if (state + 1n >= states) return { digits: shown, nextChange: cycle.end };
  const phase = ((state + 1n) * PHASE_ONE + states - 1n) / states;
  return { digits: shown, nextChange: cat.timeAtPhase(level, cycle.cycle, Number(phase)) ?? cycle.end };
}

/**
 * The state a cycle shows from the threshold that ends `quarter` on (the core's Quarter: PEAK 0, NODE 1, VALLEY 2,
 * END 3): 12, 24, 36, 0, as `frc.glyphAtQuarter` gives M, 2M, 3M, 0 for the ternary glyphs.
 */
export function quinaryAtQuarter(quarter) {
  return mod((quarter + 1) * M, QUINARY_STATES);
}

/**
 * State `index` (taken mod 48, or mod 8 for one stroke): its value (-12..12, or -2..2) and whether it carries
 * the dot (the falling branch).
 */
export function quinaryState(index, strokes = QUINARY_STROKES) {
  const m = quinaryExtreme(strokes);
  const i = mod(index, 4 * m);
  if (i <= m) return { index: i, value: i, dotted: false };
  if (i < 3 * m) return { index: i, value: 2 * m - i, dotted: true };
  return { index: i, value: i - 4 * m, dotted: false };
}

/** The state that shows `value` (-M..M) with no dot: the scalar glyph of a value (0..M rising, -M..-1 after the valley). */
export function quinaryScalarState(value, strokes = QUINARY_STROKES) {
  const m = quinaryExtreme(strokes);
  if (!Number.isInteger(value) || Math.abs(value) > m) throw new RangeError(`a ${strokes}-stroke glyph shows -${m}..${m}, not ${value}`);
  return mod(value, 4 * m);
}

/** The balanced quinary digits (-2..2) of `value`, least significant first, one per stroke. */
export function quinaryDigits(value, strokes = QUINARY_STROKES) {
  const digits = [];
  let rest = value;
  for (let k = 0; k < strokes; k += 1) {
    const digit = mod(rest + 2, BASE) - 2;
    digits.push(digit);
    rest = (rest - digit) / BASE;
  }
  return digits;
}

const n = (value) => Number(value.toFixed(4));

/** The stroke of `digit` at the top or bottom end, an SVG path in px (`u` px per unit, the stem's top at y0). */
function endStroke(digit, at, u, x0, y0) {
  const { stem, reach, bar, cross } = QUINARY_GEOMETRY;
  const r = reach / 2;
  const convex = Math.abs(digit) === 1;
  const y = at === 'top' ? (convex ? r : 0) : convex ? stem - r : stem;
  if (digit === 0) {
    const across = at === 'top' ? y + cross : y - cross;
    return `M ${n(x0 - bar * u)} ${n(y0 + across * u)} L ${n(x0 + bar * u)} ${n(y0 + across * u)}`;
  }
  const side = digit > 0 ? -1 : 1; // positive arcs on the left
  const outward = at === 'top' ? -1 : 1; // convex bulges away from the glyph: up at the top, down at the bottom
  const bulge = convex ? outward : -outward;
  // SVG's sweep flag 1 turns clockwise on the screen: going right, that bulges up
  const sweep = side > 0 === bulge < 0 ? 1 : 0;
  return `M ${n(x0)} ${n(y0 + y * u)} A ${n(r * u)} ${n(r * u)} 0 0 ${sweep} ${n(x0 + side * reach * u)} ${n(y0 + y * u)}`;
}

/**
 * What is drawn for state `index`: the stem and the end strokes as one SVG path, the dot (or null), the ink width.
 * One stroke has its digit at the top end and a bare bottom end.
 * @param {number} index state 0..47 (taken mod 48; one stroke: 0..7, mod 8)
 * @param {{ u: number, x?: number, y?: number }} place px per design unit; (x, y) the top of the stem in px
 * @param {1 | 2} [strokes]
 * @returns {{ stroke: string, dot: { x: number, y: number, r: number } | null, lineWidth: number, value: number, dotted: boolean }}
 */
export function quinaryOutline(index, { u, x = 0, y = 0 }, strokes = QUINARY_STROKES) {
  const state = quinaryState(index, strokes);
  const [low, high = null] = quinaryDigits(state.value, strokes);
  const { stem, reach, ink, dotY, dotR } = QUINARY_GEOMETRY;
  const r = reach / 2;
  const top = Math.abs(low) === 1 ? r : 0;
  const bottom = high !== null && Math.abs(high) === 1 ? stem - r : stem;
  const path = [`M ${n(x)} ${n(y + top * u)} L ${n(x)} ${n(y + bottom * u)}`, endStroke(low, 'top', u, x, y)];
  if (high !== null) path.push(endStroke(high, 'bottom', u, x, y));
  return {
    stroke: path.join(' '),
    dot: state.dotted ? { x, y: y + dotY * u, r: dotR * u } : null,
    lineWidth: ink * u,
    value: state.value,
    dotted: state.dotted,
  };
}
