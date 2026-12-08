/**
 * model.js - the Nuclide phase diagram as numbers: where a moment stands in
 * the diagram's cycle, and the shapes that show it. No DOM, no canvas.
 *
 * THE DIAGRAM (the owner's design, 2026-12-07). A figure carries 13 stops,
 * numbered clockwise from the top. It shows five counts of the factor sequence
 * 5, 5, 5, 13, 7, 11, 9, 4 at once:
 *
 *   13  the TICK outside the figure stands at one stop for a whole Nuclide
 *       (13 Nuclides in a Delta) and then moves on one stop.
 *    7  the ANCHOR starts at the tick's stop and moves on two stops at each
 *       step (7 steps in a Nuclide, the Nuclide's seven zeta). After the
 *       seventh it would stand 14 = 13 + 1 stops on: the next tick.
 *   11  from the anchor a fan of 11 regions is cut (11 Helions in a zeta).
 *       They are taken counter-clockwise, the one next to the anchor first.
 *  9x4  each region is cut into 36 bins of equal area (9 theta x 4 Preons in
 *       a Helion), taken from the anchor outward.
 *
 * On an even step (the first, third ...) the bins are FILLED one by one, each
 * region from the anchor outward, until the whole figure is lit; on an odd
 * step they are CLEARED from the new anchor's fan: the regions in the same
 * order, each of them from its far end back to the anchor.
 *
 * THE FACES. The figure is drawn two ways: THE FLOWER (the owner's fifth to
 * seventh rounds) and THE CIRCLE (the second round).
 *
 * THE FLOWER. Every line of it is an arc of a circle; there are four kinds.
 *
 *   the RIM     the circle of radius 1. It carries the 13 stops, the anchor
 *               one of them.
 *   a RIB       from the anchor to another point of the rim: the circle
 *               through both that crosses the rim at right angles (its arc
 *               inside the rim). All the ribs leave the anchor along the
 *               diameter, as one stem, and spread. There are 12: to every
 *               other point.
 *   a PETAL     on a step of the rim, outside it: the circle through the
 *               step's two points that crosses the rim at right angles (its
 *               outer arc). Two neighbouring petals and the rib that arrives
 *               between them touch one another there. There are 11: the two
 *               steps beside the anchor have none.
 *   a FRONT     where the light stands in a region. Inside the rim it is a
 *               circle that touches the rim at the anchor (it crosses every
 *               rib at right angles), growing until it is the rim itself;
 *               then, in the petal, a circle through the petal's two ends,
 *               swelling from the rim to the petal's own outline.
 *
 * Two neighbouring ribs have a CELL between them, and a cell has the petal on
 * its step of the rim: cell k (1 .. 11) lies between ribs k and k + 1 and has
 * the petal on the step from point k to point k + 1. A region of the fan is a
 * cell, and its 36 bins are the bands between 37 fronts set so that the bands
 * are equal in area.
 *
 * The flower is the 11 cells and nothing else. The first rib and the last
 * (to the anchor's two neighbours) are therefore its OUTLINE beside the
 * anchor: from the anchor the outline runs in along the first rib to the
 * neighbouring point and only there out round the first petal, so the flower
 * is notched on either side of the anchor and the anchor is the tip between
 * the notches. The sliver between such a rib and the rim is no part of it,
 * and the rim is not drawn there.
 *
 * Tried and dropped on the way: a rim of 11 points with a petal on every step
 * (the owner's sketch; the 13 stops were then a ring outside); petals on the
 * two steps beside the anchor, each of which made a whole small circle with
 * the rib under it, a circle no region owned; and no ribs to the anchor's
 * neighbours at all, the first and the last region reaching round to the
 * anchor along the bare rim (the sixth round; the owner drew the rib back).
 *
 * THE CIRCLE. A region is a triangle of the fan (anchor 0 gives 0-12-11,
 * 0-11-10 ... 0-2-1) ROUNDED: it runs out to the circle, so the first and the
 * last take in the caps beside the anchor and the eleven make up the disc.
 * Everything is said from the anchor, a point ON the circle of radius 1: a
 * direction is the angle psi from the anchor's ray to the centre (-pi/2 and
 * +pi/2 are the tangent), a distance is rho. The ray at psi leaves the disc
 * at rho = 2 cos(psi). The ray to the vertex m places clockwise of the anchor
 * stands at psi = pi m / 13 - pi/2 (the inscribed angle), so every region
 * between two neighbouring vertices has the same angle at the anchor, pi/13.
 * A bin is the part of a region between two distances from the anchor
 * ('out') or between two directions ('across').
 *
 * This file is a prototype (web/lab is not part of the site). The counting
 * here is the diagram's own; in the app every one of these numbers will come
 * from the core.
 */

export const VERTICES = 13; //  Nuclides in a Delta: the stops of the tick
export const STEPS = 7; //      zeta in a Nuclide: the stops of the anchor
export const STRIDE = 2; //     vertices the anchor moves at each step
export const TRIANGLES = 11; // Helions in a zeta: the fan
export const SLIVERS = 9; //    theta in a Helion
export const CELLS = 4; //      Preons in a theta
export const BINS = SLIVERS * CELLS; // 36 Preons in a Helion

export const BINS_PER_STEP = TRIANGLES * BINS; //        396
export const BINS_PER_NUCLIDE = STEPS * BINS_PER_STEP; // 2 772
export const BINS_PER_DELTA = VERTICES * BINS_PER_NUCLIDE; // 36 036

/**
 * The periods the figure shows, largest first (the factor sequence after
 * 5 5 5): how many of a unit make one round of it, the bins in that round,
 * and the letter of the level whose units it counts (the reading's rows).
 */
export const PERIODS = Object.freeze([
  Object.freeze({ length: VERTICES, bins: BINS_PER_DELTA, letter: 'ε' }), //  13 Nuclides: a Delta
  Object.freeze({ length: STEPS, bins: BINS_PER_NUCLIDE, letter: 'ζ' }), //    7 zeta: a Nuclide
  Object.freeze({ length: TRIANGLES, bins: BINS_PER_STEP, letter: 'η' }), //  11 Helions: a zeta
  Object.freeze({ length: SLIVERS, bins: BINS, letter: 'θ' }), //              9 theta: a Helion
  Object.freeze({ length: CELLS, bins: CELLS, letter: 'ι' }), //               4 Preons: a theta
]);

/**
 * THE PHASE GLYPH (the owner, 2026-12-07): beside the flower a two-stroke
 * balanced quinary glyph with the derivative (lab/quinary-glyphs, 48 states)
 * shows the phase of the period a person has picked: how far a count has got
 * through the round of that period it is in, from 0 up to (not) 1, remapped
 * to the glyph's 48 states. A quarter of the round is the top (12), half way
 * is 0 falling, three quarters the bottom (-12).
 * @param {number} count bins since some Delta began, fraction included
 * @param {{ bins: number }} period one of PERIODS
 */
export function phaseOf(count, period) {
  return mod(count, period.bins) / period.bins;
}

/** A phase (0 up to 1) as one of `states` equal steps: 0 .. states - 1. */
export function stateAt(phase, states) {
  return Math.min(states - 1, Math.floor(phase * states));
}

/** The circle: how a region is cut into its 36 bins. */
export const STYLES = Object.freeze({
  out: 'out', //       by distance from the anchor: the bins grow outward along the rays
  across: 'across', // by direction from the anchor: the bins sweep from one ray to the next
});

const mod = (n, m) => ((n % m) + m) % m;

/**
 * Where a count of bins stands in the diagram's cycle.
 * @param {number} count bins since the start of a Delta; its fractional part is how far the running bin has got
 * @returns {{ tick: number, step: number, triangle: number, bin: number, fraction: number, turn: number }}
 *   all from 0; `turn` counts whole Deltas (a count past 36 036 goes round again)
 */
export function placeOf(count) {
  const whole = Math.floor(count);
  const inDelta = mod(whole, BINS_PER_DELTA);
  return {
    tick: Math.floor(inDelta / BINS_PER_NUCLIDE),
    step: Math.floor(inDelta / BINS_PER_STEP) % STEPS,
    triangle: Math.floor(inDelta / BINS) % TRIANGLES,
    bin: inDelta % BINS,
    fraction: count - whole,
    turn: Math.floor(whole / BINS_PER_DELTA),
  };
}

/** The count of bins at the start of the bin a place names (the inverse of `placeOf`, without the fraction). */
export function countOf({ tick, step, triangle, bin, turn = 0 }) {
  return turn * BINS_PER_DELTA + tick * BINS_PER_NUCLIDE + step * BINS_PER_STEP + triangle * BINS + bin;
}

/** The vertex the fan is drawn from: the tick's, moved on two vertices at each step. */
export function anchorOf({ tick, step }) {
  return mod(tick + STRIDE * step, VERTICES);
}

/**
 * Whether the bins are being cleared (true) or filled (false) at a place.
 *
 *   'restart'    every Nuclide begins empty and fills first: steps 1 3 5 7 fill,
 *                2 4 6 clear. The seventh step ends full, so the figure goes
 *                dark at once when the tick moves. The same phase of every
 *                Nuclide looks the same.
 *   'alternate'  filling and clearing take turns without end, across Nuclides:
 *                no jump, but one Nuclide runs fill-first and the next
 *                clear-first. `steps` is then the count of steps since some
 *                fixed beginning (in the clock: the global index of the zeta).
 *
 * @param {{ tick: number, step: number, turn?: number }} place
 * @param {'restart' | 'alternate'} [rule]
 * @param {number} [steps] 'alternate' only: steps since the beginning; by default counted from this place
 */
export function isClearing(place, rule = 'restart', steps) {
  if (rule === 'restart') return place.step % 2 === 1;
  const all = steps ?? ((place.turn ?? 0) * VERTICES + place.tick) * STEPS + place.step;
  return mod(all, 2) === 1;
}

/**
 * The three vertices of triangle `j` (0..10) of the fan from `anchor`:
 * the anchor first, then the two others in the order of the sweep.
 */
export function triangleOf(anchor, j) {
  return [mod(anchor, VERTICES), mod(anchor - 1 - j, VERTICES), mod(anchor - 2 - j, VERTICES)];
}

/**
 * Vertex `k` on a circle: 0 at the top, then clockwise on the screen (y down).
 * @param {number} k
 * @param {{ cx: number, cy: number, r: number }} circle
 * @returns {{ x: number, y: number }}
 */
export function vertex(k, { cx, cy, r }) {
  const angle = (2 * Math.PI * k) / VERTICES;
  return { x: cx + r * Math.sin(angle), y: cy - r * Math.cos(angle) };
}

/* ---- the circle ------------------------------------------------------------ */

/** The canvas angle of the anchor's ray to the centre: a direction psi from the anchor is drawn at this plus psi. */
export function bearing(anchor) {
  return (2 * Math.PI * anchor) / VERTICES + Math.PI / 2;
}

/**
 * The 12 directions that bound the 11 regions of a fan, in the order of the
 * sweep (psi falls): the tangent on the counter-clockwise side, the rays to
 * the vertices 2, 3 ... 11 places counter-clockwise of the anchor, the other
 * tangent. The same for every anchor.
 */
export function edgeAngle(i) {
  if (i <= 0) return Math.PI / 2;
  if (i >= TRIANGLES) return -Math.PI / 2;
  return (Math.PI * (VERTICES - 1 - i)) / VERTICES - Math.PI / 2;
}

/** Region `j` (0..10) of a fan as the directions it lies between: `lo` < `hi`, swept from `hi` to `lo`. */
export function regionOf(j) {
  return { lo: edgeAngle(j + 1), hi: edgeAngle(j) };
}

/** The area of the disc (radius 1) between the directions 0 and psi, seen from a point on its circle. */
const swept = (psi) => psi + Math.sin(2 * psi) / 2;

/** The area of the part of the disc between two directions from the anchor. The whole disc is pi. */
export function sectorArea(lo, hi) {
  return swept(hi) - swept(lo);
}

/**
 * The area of the part of the disc between two directions that is no farther
 * than `rho` from the anchor. A ray at psi is 2 cos(psi) long, so it is cut
 * short by `rho` only where |psi| <= acos(rho / 2).
 */
export function areaWithin(lo, hi, rho) {
  if (rho <= 0) return 0;
  const reach = Math.acos(Math.min(1, rho / 2));
  const from = Math.max(lo, -reach);
  const to = Math.min(hi, reach);
  if (to <= from) return sectorArea(lo, hi); // no ray of the region is as long as rho
  return (rho * rho * (to - from)) / 2 + sectorArea(lo, hi) - sectorArea(from, to);
}

/** The x in [low, high] where the rising function f reaches `target`. */
function solve(f, target, low, high) {
  for (let i = 0; i < 60; i += 1) {
    const middle = (low + high) / 2;
    if (f(middle) < target) low = middle;
    else high = middle;
  }
  return (low + high) / 2;
}

const edgesMemo = new Map();

/**
 * The 37 cuts that bound the 36 equal bins of region `j`, in the order the
 * bins are taken. 'out': distances from the anchor, from 0 to 2 (the
 * diameter: beyond every ray). 'across': directions, from the region's `hi`
 * down to its `lo`.
 */
export function binEdges(j, style = STYLES.out) {
  const key = `${style}${j}`;
  if (edgesMemo.has(key)) return edgesMemo.get(key);
  const { lo, hi } = regionOf(j);
  const whole = sectorArea(lo, hi);
  const edges = [];
  for (let k = 0; k <= BINS; k += 1) {
    const share = (whole * k) / BINS;
    if (style === STYLES.across) {
      edges.push(k === 0 ? hi : k === BINS ? lo : solve((psi) => swept(psi), swept(hi) - share, lo, hi));
    } else {
      edges.push(k === 0 ? 0 : k === BINS ? 2 : solve((rho) => areaWithin(lo, hi, rho), share, 0, 2));
    }
  }
  edgesMemo.set(key, edges);
  return edges;
}

/**
 * The shape of the bins `from` .. `to - 1` of region `j` taken together: the
 * part of the disc between the directions `lo` and `hi` and between the
 * distances `inner` and `outer` from the anchor (radius 1). One bin is
 * `binSpan(j, style, bin, bin + 1)`; a whole region is `binSpan(j, style, 0, 36)`.
 * @returns {{ lo: number, hi: number, inner: number, outer: number }}
 */
export function binSpan(j, style, from, to) {
  const edges = binEdges(j, style);
  const { lo, hi } = regionOf(j);
  if (style === STYLES.across) return { lo: edges[to], hi: edges[from], inner: 0, outer: 2 };
  return { lo, hi, inner: edges[from], outer: edges[to] };
}

/** The area of such a shape (radius 1). */
export function spanArea({ lo, hi, inner, outer }) {
  return areaWithin(lo, hi, outer) - areaWithin(lo, hi, inner);
}

/* ---- the flower ----------------------------------------------------------- */

/**
 * The flower is said with its anchor at the top: the rim is the circle of
 * radius 1 round (0, 0), the anchor is (0, -1), y grows downward and the
 * points of the rim are numbered clockwise from the anchor. The page turns
 * it to the anchor's stop.
 *
 * A circle is `{ x, y, r }`. An ARC is `{ x, y, r, start, sweep }`: the part
 * of that circle from the angle `start` through `sweep` radians (positive is
 * the way of rising angle, which is clockwise on the screen): what
 * `ctx.arc(x, y, r, start, start + sweep, sweep < 0)` draws. A SHAPE is a
 * closed chain of arcs, each beginning where the one before it ends.
 */
export const ANCHOR = Object.freeze({ x: 0, y: -1 });

/** Point `i` of the rim of a flower of `n` petals; 0 (and n) is the anchor. */
export function rimPoint(n, i) {
  const angle = (2 * Math.PI * i) / n;
  return { x: Math.sin(angle), y: -Math.cos(angle) };
}

/** The circle of the rib from the anchor to point `i` (1 .. n - 1): it crosses the rim at right angles at both. */
export function ribCircle(n, i) {
  const reach = Math.tan((Math.PI * i) / n);
  return { x: reach, y: -1, r: Math.abs(reach) };
}

/** A front inside the rim: the circle of radius `s` (0 .. 1) that touches the rim at the anchor. At 1 it is the rim. */
export function tideCircle(s) {
  return { x: 0, y: s - 1, r: s };
}

/** How far out the centre of a petal's own circle is: the last of the fronts in a petal. */
export function petalReach(n) {
  return 1 / Math.cos(Math.PI / n);
}

/**
 * A front in the petal of `cell`: the circle through points `cell` and
 * `cell + 1` of the rim whose centre is `t` out from the middle, toward the
 * petal. At 0 it is the rim, at `petalReach(n)` the petal's own circle.
 */
export function swellCircle(n, cell, t) {
  const middle = (2 * Math.PI * (cell + 0.5)) / n;
  return { x: t * Math.sin(middle), y: -t * Math.cos(middle), r: Math.sqrt(1 + t * t - 2 * t * Math.cos(Math.PI / n)) };
}

/** How far a petal's tip is from the centre: the flower fits in a circle of this radius. */
export function flowerRadius(n) {
  return petalReach(n) + Math.tan(Math.PI / n);
}

/** The whole way of the light through a cell: 0 .. 1 inside the rim (the front's radius), then 1 .. this in the petal. */
export function fullWay(n) {
  return 1 + petalReach(n);
}

/**
 * Seen from the anchor through an inversion, the flower is plain: the rim is
 * the line q = 1/2, rib i is the line p = cot(pi i / n) / 2, and the front of
 * radius s is the line q = 1 / (2 s). This takes (p, q) back to the flower.
 */
const fromAnchor = (p, q) => ({ x: p / (p * p + q * q), y: q / (p * p + q * q) - 1 });
const ribLine = (n, i) => 1 / (2 * Math.tan((Math.PI * i) / n));

/** Where rib `i` meets the front of radius `s` (0 .. 1). Ribs 0 and n are the anchor itself; at s = 1 it is point i of the rim. */
export function crossing(n, i, s) {
  if (i <= 0 || i >= n || s <= 0) return { ...ANCHOR };
  return fromAnchor(ribLine(n, i), 1 / (2 * s));
}

const turn = (angle) => ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);

/**
 * The arc of a circle from one of its points to another, the way that passes
 * a third. Nothing (null) when the two ends are one point.
 */
export function arcOn(circle, from, to, via) {
  if (Math.hypot(to.x - from.x, to.y - from.y) < 1e-12) return null;
  const angle = (point) => Math.atan2(point.y - circle.y, point.x - circle.x);
  const start = angle(from);
  const rising = turn(angle(to) - start);
  return { x: circle.x, y: circle.y, r: circle.r, start, sweep: turn(angle(via) - start) <= rising ? rising : rising - 2 * Math.PI };
}

const backward = (arc) => arc && { ...arc, start: arc.start + arc.sweep, sweep: -arc.sweep };

/** Rib `i` between the fronts of radius `from` and `to` (0 .. 1), outward. Nothing for ribs 0 and n. */
export function ribArc(n, i, from = 0, to = 1) {
  if (i <= 0 || i >= n) return null;
  return arcOn(ribCircle(n, i), crossing(n, i, from), crossing(n, i, to), crossing(n, i, (from + to) / 2));
}

/** The rim from its point `i` to its point `j` (i < j), by way of the points between them. */
export function rimArc(n, i, j) {
  return arcOn({ x: 0, y: 0, r: 1 }, rimPoint(n, i), rimPoint(n, j), rimPoint(n, (i + j) / 2));
}

/** A front inside the rim, at radius `s` (0 .. 1), across `cell` from rib `cell` to rib `cell + 1`. At 1 it is the rim. */
export function tideArc(n, cell, s) {
  const between = fromAnchor((ribLine(n, cell) + ribLine(n, cell + 1)) / 2, 1 / (2 * s)); // a place on it between the two ribs
  return arcOn(tideCircle(s), crossing(n, cell, s), crossing(n, cell + 1, s), between);
}

/** A front in the petal of `cell`, `t` out (0 .. petalReach), from point `cell` of the rim to the next. At 0 it is the rim. */
export function swellArc(n, cell, t) {
  const circle = swellCircle(n, cell, t);
  const tip = rimPoint(n, cell + 0.5); // the petal's middle: the front's farthest point is out that way
  return arcOn(circle, rimPoint(n, cell), rimPoint(n, cell + 1), { x: tip.x * (t + circle.r), y: tip.y * (t + circle.r) });
}

/** The outline of the petal of `cell`, from point `cell` of the rim to the next. */
export function petalArc(n, cell) {
  return swellArc(n, cell, petalReach(n));
}

/**
 * The part of `cell` (1 .. n - 2) between the fronts at `from` and `to`
 * (0 .. fullWay), as a shape: up rib `cell`, along the outer front, down rib
 * `cell + 1`, back along the inner front. `band(n, cell, 0, fullWay(n))` is
 * the whole cell.
 * @returns {{ x: number, y: number, r: number, start: number, sweep: number }[]}
 */
export function band(n, cell, from, to) {
  const lo = Math.max(0, from);
  const hi = Math.min(fullWay(n), to);
  if (hi <= lo) return [];
  // all of it in the petal: a crescent between two of the petal's fronts (the inner one may be the rim)
  if (lo >= 1) return [swellArc(n, cell, hi - 1), backward(swellArc(n, cell, lo - 1))];
  const top = Math.min(hi, 1); // how far up the ribs it runs
  const outer = hi <= 1 ? tideArc(n, cell, hi) : swellArc(n, cell, hi - 1); // a front inside the rim, or one in the petal
  return [ribArc(n, cell, lo, top), outer, backward(ribArc(n, cell + 1, lo, top)), lo > 0 ? backward(tideArc(n, cell, lo)) : null].filter(Boolean);
}

/** The cells `first` .. `last` taken whole, as ONE shape: a rib, the outlines of their petals, a rib back. */
export function flowerWhole(n, first, last) {
  const arcs = [ribArc(n, first)];
  for (let cell = first; cell <= last; cell += 1) arcs.push(petalArc(n, cell));
  arcs.push(backward(ribArc(n, last + 1)));
  return arcs;
}

/**
 * The flower's outline, as one shape: from the anchor in along the first rib
 * to the anchor's neighbour, round the n - 2 petals, and back along the last
 * rib. It is `flowerWhole` of all the cells.
 */
export function flowerOutline(n) {
  return flowerWhole(n, 1, n - 2);
}

/** The area of a shape: Green's theorem, arc by arc. */
export function shapeArea(arcs) {
  let twice = 0;
  for (const { x, y, r, start, sweep } of arcs) {
    const end = start + sweep;
    twice += r * r * sweep + r * (x * (Math.sin(end) - Math.sin(start)) - y * (Math.cos(end) - Math.cos(start)));
  }
  return Math.abs(twice) / 2;
}

const waysMemo = new Map();

/** The 37 fronts that bound the 36 equal bins of `cell`, as ways: from 0 to `fullWay(n)`. */
export function binWays(n, cell) {
  const key = `${n}.${cell}`;
  if (waysMemo.has(key)) return waysMemo.get(key);
  const full = fullWay(n);
  const whole = shapeArea(band(n, cell, 0, full));
  const ways = [];
  for (let k = 0; k <= BINS; k += 1) {
    ways.push(k === 0 ? 0 : k === BINS ? full : solve((way) => shapeArea(band(n, cell, 0, way)), (whole * k) / BINS, 0, full));
  }
  waysMemo.set(key, ways);
  return ways;
}

/** The bins `from` .. `to - 1` (of 36) of `cell`, taken together, as a shape. */
export function flowerPart(n, cell, from, to) {
  const ways = binWays(n, cell);
  return band(n, cell, ways[from], ways[to]);
}

/** The cell of region `j` (0 .. 10): the regions are taken counter-clockwise from the anchor, so the cells run down from n - 2 to 1. */
export function cellOf(n, j) {
  return n - 2 - j;
}

/**
 * The bin that is changing at a place. Filling takes the bins of a region
 * from the anchor outward, so it is `place.bin`; clearing takes them from the
 * far end back to the anchor, so it is the bin as far from the end. The bins
 * before it (0 .. this - 1) are lit either way.
 */
export function runningBin(place, clearing) {
  return clearing ? BINS - 1 - place.bin : place.bin;
}

/**
 * What is lit at a place. The sweep has passed some bins of the fan: the
 * regions before the running one whole, and `place.bin` bins of the running
 * one. When filling, the bins it has passed are lit: in the running region
 * the first ones, from the anchor. When clearing, the others are lit: in the
 * running region what is left, again the first ones, for the far end goes
 * first. The running bin counts as not passed yet.
 * @param {{ triangle: number, bin: number }} place
 * @param {boolean} clearing
 * @returns {{ passed: (j: number) => number, lit: (j: number, bin: number) => boolean,
 *   full: (j: number) => boolean, empty: (j: number) => boolean }}
 *   `passed(j)` is how many bins of region j the sweep has passed
 */
export function lighting(place, clearing) {
  const passed = (j) => (j < place.triangle ? BINS : j > place.triangle ? 0 : place.bin);
  return {
    passed,
    lit: (j, bin) => bin < (clearing ? BINS - passed(j) : passed(j)),
    full: (j) => (clearing ? passed(j) === 0 : passed(j) === BINS),
    empty: (j) => (clearing ? passed(j) === BINS : passed(j) === 0),
  };
}
