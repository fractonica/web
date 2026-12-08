/**
 * lab-nuclide-phase.test.js - the Nuclide phase diagram's model (lab/nuclide-phase/model.js):
 * the counting goes round as the design says; on the circle the 11 rounded
 * regions of a fan make up the disc; the flower is made of circular arcs
 * alone, its 11 cells lie between 12 ribs with a petal each, and beside the
 * anchor the first and the last rib are its outline; the 36 bins of every
 * region have the same area on every face; and a region fills from the anchor
 * outward and clears from its far end back; and the phase glyph turns once
 * through its 48 states in every round of the period picked.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as M from '../lab/nuclide-phase/model.js';
import * as Q from '../lab/quinary-glyphs/model.js';

const circle = { cx: 0, cy: 0, r: 100 };
const V = (k) => M.vertex(k, circle);
const close = (a, b, message) => assert.ok(Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(a), Math.abs(b)), `${message}: ${a} vs ${b}`);

test('the counts multiply to one Delta', () => {
  assert.equal(M.BINS, 36);
  assert.equal(M.BINS_PER_STEP, 396);
  assert.equal(M.BINS_PER_NUCLIDE, 2772);
  assert.equal(M.BINS_PER_DELTA, 36036);
  // every bin of a Delta is a different place, and countOf undoes placeOf
  const seen = new Set();
  for (let count = 0; count < M.BINS_PER_DELTA; count += 1) {
    const place = M.placeOf(count);
    seen.add(`${place.tick}.${place.step}.${place.triangle}.${place.bin}`);
    assert.equal(M.countOf(place), count);
  }
  assert.equal(seen.size, M.BINS_PER_DELTA);
  assert.deepEqual({ ...M.placeOf(M.BINS_PER_DELTA + 0.25) }, { tick: 0, step: 0, triangle: 0, bin: 0, fraction: 0.25, turn: 1 });
});

test('the anchor moves two vertices a step, and the next Nuclide starts one vertex on', () => {
  const anchors = (tick) => Array.from({ length: M.STEPS }, (_, step) => M.anchorOf({ tick, step }));
  assert.deepEqual(anchors(0), [0, 2, 4, 6, 8, 10, 12]);
  assert.deepEqual(anchors(1), [1, 3, 5, 7, 9, 11, 0]);
  assert.deepEqual(anchors(12), [12, 1, 3, 5, 7, 9, 11]);
  // the step after the seventh would stand on the next tick's vertex
  for (let tick = 0; tick < M.VERTICES; tick += 1) {
    assert.equal((M.anchorOf({ tick, step: 6 }) + M.STRIDE) % M.VERTICES, (tick + 1) % M.VERTICES);
  }
});

test('the fan is taken counter-clockwise from the anchor', () => {
  assert.deepEqual(M.triangleOf(0, 0), [0, 12, 11]);
  assert.deepEqual(M.triangleOf(0, 1), [0, 11, 10]);
  assert.deepEqual(M.triangleOf(0, 10), [0, 2, 1]);
  assert.deepEqual(M.triangleOf(2, 0), [2, 1, 0]);
  assert.deepEqual(M.triangleOf(2, 1), [2, 0, 12]);
  assert.deepEqual(M.triangleOf(2, 2), [2, 12, 11]);
  assert.deepEqual(M.triangleOf(2, 10), [2, 4, 3]);
});

test('the rays of a fan go to the vertices', () => {
  // the direction psi from the anchor is drawn at bearing + psi, and its ray is 2 cos(psi) long (radius 1)
  for (const anchor of [0, 2, 9]) {
    const A = V(anchor);
    for (let i = 1; i < M.TRIANGLES; i += 1) {
      const psi = M.edgeAngle(i);
      const angle = M.bearing(anchor) + psi;
      const length = 2 * Math.cos(psi) * circle.r;
      const end = { x: A.x + length * Math.cos(angle), y: A.y + length * Math.sin(angle) };
      const to = V(M.triangleOf(anchor, i)[1]); // the ray between regions i - 1 and i
      close(end.x - to.x, 0, `anchor ${anchor} ray ${i} x`);
      close(end.y - to.y, 0, `anchor ${anchor} ray ${i} y`);
    }
  }
  // the first and the last region take in the caps beside the anchor: they reach the tangent
  assert.equal(M.regionOf(0).hi, Math.PI / 2);
  assert.equal(M.regionOf(10).lo, -Math.PI / 2);
  // every region between two neighbouring vertices has the same angle at the anchor
  for (let j = 1; j < M.TRIANGLES - 1; j += 1) close(M.regionOf(j).hi - M.regionOf(j).lo, Math.PI / M.VERTICES, `region ${j}`);
});

test('the 11 regions of a fan make up the disc', () => {
  let sum = 0;
  for (let j = 0; j < M.TRIANGLES; j += 1) sum += M.sectorArea(M.regionOf(j).lo, M.regionOf(j).hi);
  close(sum, Math.PI, 'the disc');
});

test('the 36 bins of a region have equal areas and make up the region, in every style', () => {
  for (const style of Object.values(M.STYLES)) {
    for (let j = 0; j < M.TRIANGLES; j += 1) {
      const { lo, hi } = M.regionOf(j);
      const whole = M.sectorArea(lo, hi);
      for (let bin = 0; bin < M.BINS; bin += 1) {
        const area = M.spanArea(M.binSpan(j, style, bin, bin + 1));
        assert.ok(Math.abs(area - whole / M.BINS) < 1e-12, `${style} region ${j} bin ${bin}: ${area} vs ${whole / M.BINS}`);
      }
      close(M.spanArea(M.binSpan(j, style, 0, M.BINS)), whole, `${style} region ${j}`);
    }
  }
});

test('the bins are equal when counted point by point', () => {
  // an independent count: a fine grid of points over the disc, each put in its region and bin by its
  // direction and distance from the anchor (the anchor at the origin, the centre at (1, 0), radius 1)
  const steps = 1400;
  for (const style of Object.values(M.STYLES)) {
    const counts = Array.from({ length: M.TRIANGLES }, () => new Array(M.BINS).fill(0));
    let inside = 0;
    for (let ix = 0; ix < steps; ix += 1) {
      for (let iy = 0; iy < steps; iy += 1) {
        const x = (2 * (ix + 0.5)) / steps;
        const y = (2 * (iy + 0.5)) / steps - 1;
        if ((x - 1) ** 2 + y ** 2 > 1) continue;
        inside += 1;
        const psi = Math.atan2(y, x);
        const rho = Math.hypot(x, y);
        let j = 0;
        while (j < M.TRIANGLES - 1 && psi < M.regionOf(j).lo) j += 1;
        const edges = M.binEdges(j, style);
        let bin = 0;
        if (style === M.STYLES.across) while (bin < M.BINS - 1 && psi < edges[bin + 1]) bin += 1;
        else while (bin < M.BINS - 1 && rho > edges[bin + 1]) bin += 1;
        counts[j][bin] += 1;
      }
    }
    for (let j = 0; j < M.TRIANGLES; j += 1) {
      const { lo, hi } = M.regionOf(j);
      const expected = (inside * M.sectorArea(lo, hi)) / Math.PI / M.BINS;
      for (let bin = 0; bin < M.BINS; bin += 1) {
        const off = Math.abs(counts[j][bin] - expected) / expected;
        assert.ok(off < 0.06, `${style} region ${j} bin ${bin}: ${counts[j][bin]} points, expected ${expected.toFixed(0)}`);
      }
    }
  }
});

/* ---- the flower ----------------------------------------------------------- */

const N = M.VERTICES; // the points of the flower's rim: the 13 stops
const CELLS = Array.from({ length: N - 2 }, (_, k) => k + 1); // 1 .. 11: a cell, and the petal on its step of the rim
const RIBS = [...CELLS, N - 1]; // 1 .. 12: to every point but the anchor
const gap = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
const near = (p, q, message) => assert.ok(gap(p, q) < 1e-9, `${message}: ${JSON.stringify(p)} vs ${JSON.stringify(q)}`);
const startOf = (arc) => ({ x: arc.x + arc.r * Math.cos(arc.start), y: arc.y + arc.r * Math.sin(arc.start) });
const endOf = (arc) => ({ x: arc.x + arc.r * Math.cos(arc.start + arc.sweep), y: arc.y + arc.r * Math.sin(arc.start + arc.sweep) });
/** Two circles cross at right angles when the square of the distance of their centres is the sum of the squares of their radii. */
const square = (c1, c2, message) => close(gap(c1, c2) ** 2, c1.r ** 2 + c2.r ** 2, message);
const RIM = { x: 0, y: 0, r: 1 };
/** What the rim and a circle square to it have in common, the circle's two points on the rim being 2 * half apart. */
const lensArea = (half) => {
  const r = Math.tan(half);
  return half - Math.sin(half) * Math.cos(half) + r * r * (Math.PI / 2 - half - Math.sin(half) * Math.cos(half));
};
/** One petal: its circle less what lies inside the rim. */
const petalArea = (n) => Math.PI * Math.tan(Math.PI / n) ** 2 - lensArea(Math.PI / n);
/** A petal's own circle. */
const own = (cell) => M.swellCircle(N, cell, M.petalReach(N));

test('the flower is made of circles: ribs and petals square to the rim, fronts that touch it at the anchor', () => {
  near(M.ANCHOR, { x: 0, y: -1 }, 'the anchor is at the top');
  near(M.rimPoint(N, 0), M.ANCHOR, 'point 0 is the anchor');
  near(M.rimPoint(N, N), M.ANCHOR, 'and so is point n');
  assert.equal(RIBS.length, 12);
  assert.equal(CELLS.length, M.TRIANGLES);
  for (const i of RIBS) {
    const rib = M.ribCircle(N, i);
    close(gap(rib, M.ANCHOR), rib.r, `rib ${i} passes the anchor`);
    close(gap(rib, M.rimPoint(N, i)), rib.r, `rib ${i} reaches point ${i}`);
    square(rib, RIM, `rib ${i} is square to the rim`);
    close(rib.y, -1, 'its centre is on the tangent at the anchor: every rib leaves along the diameter');
    // the rib arrives between two petals and touches both: the three centres and the point are in one line
    for (const cell of [i - 1, i].filter((k) => CELLS.includes(k))) {
      const petal = own(cell);
      const at = M.rimPoint(N, i);
      assert.ok(Math.abs((petal.x - at.x) * (rib.y - at.y) - (petal.y - at.y) * (rib.x - at.x)) < 1e-9, `rib ${i} touches petal ${cell}`);
    }
    near(startOf(M.ribArc(N, i)), M.ANCHOR, `rib ${i} is drawn from the anchor`);
    near(endOf(M.ribArc(N, i)), M.rimPoint(N, i), `to point ${i}`);
  }
  for (const cell of CELLS) {
    const petal = own(cell);
    close(gap(petal, M.rimPoint(N, cell)), petal.r, `petal ${cell} starts at point ${cell}`);
    close(gap(petal, M.rimPoint(N, cell + 1)), petal.r, `petal ${cell} ends at point ${cell + 1}`);
    square(petal, RIM, `petal ${cell} is square to the rim`);
    if (cell < N - 2) close(gap(petal, own(cell + 1)), 2 * petal.r, 'neighbouring petals touch');
    close(Math.hypot(petal.x, petal.y) + petal.r, M.flowerRadius(N), 'the tip of a petal');
    near(startOf(M.petalArc(N, cell)), M.rimPoint(N, cell), `petal ${cell} is drawn from point ${cell}`);
    near(endOf(M.petalArc(N, cell)), M.rimPoint(N, cell + 1), `to point ${cell + 1}`);
    assert.ok(Math.abs(M.petalArc(N, cell).sweep) > Math.PI, 'the outer arc of its circle');
    // the first of a petal's fronts is the rim
    const flat = M.swellCircle(N, cell, 0);
    near(flat, RIM, 'the petal swells from the rim');
    close(flat.r, 1, 'radius 1');
  }
  // why the steps beside the anchor have no petal: a petal there and the rib under it would be ONE circle, a
  // small circle beside the anchor that belongs to no region. The rib alone stays: it is the flower's outline.
  for (const [i, cell] of [[1, 0], [N - 1, N - 1]]) {
    near(M.ribCircle(N, i), own(cell), `rib ${i} and a petal on step ${cell} would be one circle`);
    close(M.ribCircle(N, i).r, own(cell).r, 'the same radius');
    assert.ok(Math.abs(M.ribArc(N, i).sweep) < Math.PI, `rib ${i} is the arc inside the rim`);
  }
  assert.equal(M.ribArc(N, 0), null);
  assert.equal(M.ribArc(N, N), null);
  // the outline: from the anchor in along the first rib to its neighbour, round the 11 petals, back along the last rib
  const outline = M.flowerOutline(N);
  assert.equal(outline.length, N);
  near(startOf(outline[0]), M.ANCHOR, 'the outline starts at the anchor');
  near(endOf(outline[0]), M.rimPoint(N, 1), 'and runs in to the anchor\'s neighbour');
  close(outline[0].r, Math.tan(Math.PI / N), 'along the first rib');
  near(outline[0], M.ribCircle(N, 1), 'the first rib\'s circle');
  CELLS.forEach((cell, k) => near(endOf(outline[k + 1]), M.rimPoint(N, cell + 1), `then round petal ${cell}`));
  near(outline[N - 1], M.ribCircle(N, N - 1), 'and back along the last rib');
  near(endOf(outline[N - 1]), M.ANCHOR, 'to the anchor');
  // the notch: half way along the first rib the outline is inside the rim
  const notch = M.crossing(N, 1, 0.5);
  assert.ok(Math.hypot(notch.x, notch.y) < 0.99, `the first rib dips inside the rim: ${Math.hypot(notch.x, notch.y)}`);
  for (const s of [0.1, 0.5, 0.93, 1]) {
    const front = M.tideCircle(s);
    close(gap(front, M.ANCHOR), s, 'a front inside passes the anchor');
    close(Math.hypot(front.x, front.y), 1 - s, 'and touches the rim there');
    for (const i of RIBS) {
      square(front, M.ribCircle(N, i), `front ${s} is square to rib ${i}`);
      const at = M.crossing(N, i, s);
      close(gap(at, front), front.r, 'the crossing is on the front');
      close(gap(at, M.ribCircle(N, i)), M.ribCircle(N, i).r, 'and on the rib');
    }
    near(M.crossing(N, 0, s), M.ANCHOR, 'rib 0 is the anchor');
    near(M.crossing(N, N, s), M.ANCHOR, 'rib n too');
  }
  near(M.tideCircle(1), RIM, 'the last front inside is the rim');
  for (const i of RIBS) near(M.crossing(N, i, 1), M.rimPoint(N, i), `rib ${i} ends on the rim`);
  close(M.fullWay(N), 1 + 1 / Math.cos(Math.PI / N), 'the whole way');
});

test('every shape of the flower is a closed chain of circular arcs', () => {
  const closed = (arcs, message) => {
    assert.ok(arcs.length >= 2, `${message}: ${arcs.length} arcs`);
    arcs.forEach((arc, k) => {
      assert.ok(Number.isFinite(arc.r) && arc.r > 0, `${message}: arc ${k} has a radius`);
      assert.ok(Math.abs(arc.sweep) > 0 && Math.abs(arc.sweep) <= 2 * Math.PI, `${message}: arc ${k} sweeps ${arc.sweep}`);
      near(endOf(arc), startOf(arcs[(k + 1) % arcs.length]), `${message}: arc ${k} ends where the next begins`);
    });
  };
  const full = M.fullWay(N);
  for (const cell of CELLS) {
    for (const [from, to] of [[0, 0.4], [0.3, 0.8], [0.5, 1], [0.7, 1.4], [0, 1.2], [1.1, 1.6], [1.5, full], [0, full]]) {
      closed(M.band(N, cell, from, to), `cell ${cell} ${from}..${to}`);
    }
    for (let bin = 0; bin < M.BINS; bin += 1) closed(M.flowerPart(N, cell, bin, bin + 1), `cell ${cell} bin ${bin}`);
  }
  for (const [first, last] of [[1, N - 2], [1, 1], [2, 6], [1, 4], [7, N - 2], [N - 2, N - 2]]) closed(M.flowerWhole(N, first, last), `cells ${first}..${last}`);
  closed(M.flowerOutline(N), 'the outline');
  assert.deepEqual(M.band(N, 3, 0.5, 0.5), []);
  // the rim is drawn by way of the points between its two ends
  close(M.rimArc(N, 4, 5).sweep, (2 * Math.PI) / N, 'one step of the rim');
  close(M.rimArc(N, 1, N - 1).sweep, (2 * Math.PI * (N - 2)) / N, 'the rim of the flower: between the anchor\'s neighbours, the long way');
  // an arc goes the way of the point it was told to pass
  const quarter = M.arcOn(RIM, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: Math.SQRT1_2, y: Math.SQRT1_2 });
  close(quarter.sweep, Math.PI / 2, 'the short way');
  const rest = M.arcOn(RIM, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 });
  close(rest.sweep, -1.5 * Math.PI, 'the long way');
  assert.equal(M.arcOn(RIM, { x: 1, y: 0 }, { x: 1, y: 0 }, { x: 0, y: 1 }), null);
});

test('the 11 cells of the flower are the disc less two slivers beside the anchor, and the 11 petals', () => {
  const full = M.fullWay(N);
  const cell = (k) => M.shapeArea(M.band(N, k, 0, full));
  let inside = 0;
  let whole = 0;
  for (const k of CELLS) {
    inside += M.shapeArea(M.band(N, k, 0, 1));
    whole += cell(k);
    close(M.shapeArea(M.band(N, k, 1, full)), petalArea(N), `cell ${k}: its petal`);
    close(M.shapeArea(M.band(N, k, 0, 0.6)) + M.shapeArea(M.band(N, k, 0.6, 1.3)) + M.shapeArea(M.band(N, k, 1.3, full)), cell(k), `cell ${k}: three bands`);
    close(cell(k), cell(N - 1 - k), 'the flower is the same on both sides of the anchor');
  }
  // beside the anchor the first and the last rib are the outline: what lies between such a rib and the rim (what
  // the rim and the rib's circle have in common) is no part of the flower
  const sliver = lensArea(Math.PI / N);
  close(inside, Math.PI - 2 * sliver, 'the cells inside the rim are the disc less the two slivers');
  close(whole, Math.PI - 2 * sliver + (N - 2) * petalArea(N), 'the flower: that and 11 petals');
  // the first cell inside the rim lies between the circles of ribs 1 and 2
  close(M.shapeArea(M.band(N, 1, 0, 1)), lensArea((2 * Math.PI) / N) - sliver, 'the first cell, inside');
  close(M.shapeArea(M.flowerWhole(N, 1, N - 2)), whole, 'the whole flower as one shape');
  close(M.shapeArea(M.flowerOutline(N)), whole, 'the outline holds it');
  close(M.shapeArea(M.flowerWhole(N, 2, 5)), cell(2) + cell(3) + cell(4) + cell(5), 'four cells as one shape');
  close(M.shapeArea(M.flowerWhole(N, 1, 3)), cell(1) + cell(2) + cell(3), 'three from the first');
  close(M.shapeArea(M.flowerWhole(N, 9, N - 2)), cell(9) + cell(10) + cell(11), 'three to the last');
  // the regions are taken counter-clockwise from the anchor
  assert.deepEqual(Array.from({ length: M.TRIANGLES }, (_, j) => M.cellOf(N, j)), [11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1]);
});

test('the 36 bins of a flower region are equal bands', () => {
  for (const cell of CELLS) {
    const ways = M.binWays(N, cell);
    assert.equal(ways.length, M.BINS + 1);
    assert.equal(ways[0], 0);
    assert.equal(ways[M.BINS], M.fullWay(N));
    for (let k = 0; k < M.BINS; k += 1) assert.ok(ways[k + 1] > ways[k], `cell ${cell}: front ${k + 1} is beyond front ${k}`);
    const whole = M.shapeArea(M.band(N, cell, 0, M.fullWay(N)));
    for (let bin = 0; bin < M.BINS; bin += 1) {
      const area = M.shapeArea(M.flowerPart(N, cell, bin, bin + 1));
      assert.ok(Math.abs(area - whole / M.BINS) < 1e-12, `cell ${cell} bin ${bin}: ${area} vs ${whole / M.BINS}`);
    }
    close(M.shapeArea(M.flowerPart(N, cell, 0, M.BINS)), whole, `cell ${cell}`);
    close(M.shapeArea(M.flowerPart(N, cell, 9, 27)), whole / 2, `cell ${cell}, 18 bins`);
  }
});

test('the flower, counted point by point', () => {
  // an independent count: a fine grid of points, each put in its cell and bin without any arc. Seen from the
  // anchor through an inversion, rib i is the line p = cot(pi i / n) / 2 and the front of radius s the line
  // q = 1 / (2 s); a point outside the rim is in the petal whose circle holds it, on the front through it.
  const steps = 1200;
  const reach = M.flowerRadius(N);
  const ribs = RIBS.map((i) => 1 / (2 * Math.tan((Math.PI * i) / N)));
  const petals = CELLS.map(own);
  const middle = (cell) => M.rimPoint(N, cell + 0.5);
  const ways = new Map(CELLS.map((cell) => [cell, M.binWays(N, cell)]));
  const counts = new Map(CELLS.map((cell) => [cell, new Array(M.BINS).fill(0)]));
  let slivers = 0; // points of the disc beyond the first rib or the last: beside the anchor, outside the flower
  for (let ix = 0; ix < steps; ix += 1) {
    for (let iy = 0; iy < steps; iy += 1) {
      const x = reach * ((2 * (ix + 0.5)) / steps - 1);
      const y = reach * ((2 * (iy + 0.5)) / steps - 1);
      let cell = 0;
      let way = 0;
      if (x * x + y * y < 1) {
        const d = x * x + (y + 1) ** 2;
        cell = ribs.filter((rib) => rib > x / d).length; // the ribs it is beyond: 0 or 12 of them is a sliver
        if (cell === 0 || cell === N - 1) {
          slivers += 1;
          continue;
        }
        way = d / (2 * (y + 1));
      } else {
        const k = petals.findIndex((circle) => (x - circle.x) ** 2 + (y - circle.y) ** 2 < circle.r ** 2);
        if (k < 0) continue;
        cell = CELLS[k];
        way = 1 + (x * x + y * y - 1) / (2 * (x * middle(cell).x + y * middle(cell).y - Math.cos(Math.PI / N)));
      }
      let bin = 0;
      while (bin < M.BINS - 1 && way > ways.get(cell)[bin + 1]) bin += 1;
      counts.get(cell)[bin] += 1;
    }
  }
  const density = (steps / (2 * reach)) ** 2; // points to a unit of area
  const expectedSlivers = density * 2 * lensArea(Math.PI / N);
  assert.ok(Math.abs(slivers - expectedSlivers) / expectedSlivers < 0.03, `the two slivers: ${slivers} points, expected ${expectedSlivers.toFixed(0)}`);
  for (const cell of CELLS) {
    const expected = (density * M.shapeArea(M.band(N, cell, 0, M.fullWay(N)))) / M.BINS;
    for (let bin = 0; bin < M.BINS; bin += 1) {
      const off = Math.abs(counts.get(cell)[bin] - expected) / expected;
      assert.ok(off < 0.06, `cell ${cell} bin ${bin}: ${counts.get(cell)[bin]} points, expected ${expected.toFixed(0)}`);
    }
  }
});

test('filling and clearing', () => {
  // 'restart': steps 1 3 5 7 fill and 2 4 6 clear, in every Nuclide
  for (let tick = 0; tick < M.VERTICES; tick += 1) {
    assert.deepEqual(Array.from({ length: M.STEPS }, (_, step) => M.isClearing({ tick, step })), [false, true, false, true, false, true, false]);
  }
  // 'alternate': turns without end, so the second Nuclide starts by clearing, and the second Delta too
  assert.equal(M.isClearing({ tick: 0, step: 6 }, 'alternate'), false);
  assert.equal(M.isClearing({ tick: 1, step: 0 }, 'alternate'), true);
  assert.equal(M.isClearing({ tick: 12, step: 6 }, 'alternate'), false);
  assert.equal(M.isClearing({ tick: 0, step: 0, turn: 1 }, 'alternate'), true);
  assert.equal(M.isClearing({ tick: 5, step: 3 }, 'alternate', 7), true);

  // filling: the regions the sweep has passed are lit, and in the running one the bins it has passed, from the anchor
  const place = { triangle: 4, bin: 10 };
  const filling = M.lighting(place, false);
  assert.ok(filling.full(3) && filling.empty(5) && !filling.full(4) && !filling.empty(4));
  assert.ok(filling.lit(4, 9) && !filling.lit(4, 10) && filling.lit(0, 35) && !filling.lit(10, 0));
  assert.equal(M.runningBin(place, false), 10);
  // clearing: the regions in the same order, but a region goes dark from its far end back to the anchor: the
  // 10 bins the sweep has passed are the LAST 10, and the first 26 are still lit
  const clearing = M.lighting(place, true);
  assert.ok(clearing.empty(3) && clearing.full(5) && !clearing.full(4) && !clearing.empty(4));
  assert.ok(clearing.lit(4, 0) && clearing.lit(4, 25) && !clearing.lit(4, 26) && !clearing.lit(4, 35));
  assert.ok(!clearing.lit(0, 0) && clearing.lit(10, 35));
  assert.equal(M.runningBin(place, true), 25);
  // through a region, bin by bin: the lit bins are always the first ones, and the running bin is the next
  for (const dark of [false, true]) {
    for (let bin = 0; bin < M.BINS; bin += 1) {
      const at = { triangle: 7, bin };
      const light = M.lighting(at, dark);
      const now = M.runningBin(at, dark);
      const lit = Array.from({ length: M.BINS }, (_, k) => light.lit(7, k));
      // the running bin counts as not passed: still dark when filling, still lit when clearing
      assert.deepEqual(lit, Array.from({ length: M.BINS }, (_, k) => (dark ? k <= now : k < now)), `${dark ? 'clearing' : 'filling'} bin ${bin}`);
    }
    assert.equal(M.runningBin({ triangle: 7, bin: 0 }, dark), dark ? M.BINS - 1 : 0);
    assert.equal(M.runningBin({ triangle: 7, bin: M.BINS - 1 }, dark), dark ? 0 : M.BINS - 1);
  }
});

test('the periods are 13 7 11 9 4, largest first, each a round of the next', () => {
  assert.deepEqual(M.PERIODS.map((p) => p.length), [13, 7, 11, 9, 4]);
  assert.deepEqual(M.PERIODS.map((p) => p.letter), ['ε', 'ζ', 'η', 'θ', 'ι']);
  assert.equal(M.PERIODS[0].bins, M.BINS_PER_DELTA);
  assert.equal(M.PERIODS.at(-1).bins, M.CELLS, 'a round of 4 Preons is a theta: 4 bins');
  M.PERIODS.forEach((p, k) => {
    const unit = k + 1 < M.PERIODS.length ? M.PERIODS[k + 1].bins : 1;
    assert.equal(p.bins, p.length * unit, `${p.letter}: ${p.length} of the next level make one round`);
  });
});

test('the phase glyph: 48 states a round, in order, at the quarters the top, 0 falling, the bottom', () => {
  const states = Q.stateCount(2);
  assert.equal(states, 48);
  // the phase of a count: 0 at the start of a round, up to (not) 1; the same in the next round
  for (const p of M.PERIODS) {
    assert.equal(M.phaseOf(0, p), 0);
    assert.equal(M.phaseOf(p.bins, p), 0, `${p.letter}: a new round`);
    assert.equal(M.phaseOf(3 * p.bins + p.bins / 4, p), 0.25);
    assert.equal(M.phaseOf(-p.bins / 4, p), 0.75, 'before the start counts back');
    // within the Delta the phase of a smaller period is the count less its whole rounds
    assert.equal(M.phaseOf(994.5, p), (994.5 % p.bins) / p.bins);
  }
  // the quarters, as the glyph reads them
  const glyphAt = (phase) => Q.stateOf(M.stateAt(phase, states), 2);
  assert.deepEqual([0, 0.25, 0.5, 0.75].map((f) => [glyphAt(f).value, glyphAt(f).dotted]), [[0, false], [12, false], [0, true], [-12, false]]);
  assert.equal(M.stateAt(1 - 1e-12, states), 47, 'the last state just before the round ends');
  // over one round of each period every state comes, once, in order (counted a sixteenth of a bin at a time)
  for (const p of M.PERIODS) {
    const seen = [];
    for (let k = 0; k < 16 * p.bins; k += 1) {
      const index = M.stateAt(M.phaseOf(k / 16, p), states);
      if (seen.at(-1) !== index) seen.push(index);
    }
    assert.deepEqual(seen, Array.from({ length: states }, (_, i) => i), `${p.letter} ${p.length}`);
  }
});
