/**
 * lab-quinary-glyphs.test.js - the balanced quinary glyphs' model
 * (lab/quinary-glyphs/model.js): the cycle is SPEC 4.1 with base 5 (8 states
 * for one stroke, 48 for two), the digits are balanced quinary, every arc is a
 * half circle that bulges the way its digit says on the side its sign says,
 * the zero bar is as wide as one arc and crosses the stem a little in from its
 * end, and one box holds every state; with
 * equal heights every glyph is as tall as a bar to bar one. Three strokes put
 * the third digit half way down a longer stem, turning like an end, clear of
 * the others, and merge two facing arcs into one quarter circle: in exactly
 * the 20 glyphs the owner circled.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as M from '../lab/quinary-glyphs/model.js';

const G = M.GEOMETRY;

/**
 * The middle of an arc `M x0 y0 A r r 0 0 sweep x1 y1`, worked out here on its
 * own: the chord is a diameter, and SVG's sweep 1 turns the angle up (clockwise
 * on a screen whose y runs down).
 */
function arcOf(path) {
  const n = path.match(/-?\d+(\.\d+)?/g).map(Number);
  assert.equal(n.length, 9, path);
  const [x0, y0, rx, ry, , , sweep, x1, y1] = n;
  assert.equal(rx, ry, 'a circle');
  assert.equal(y0, y1, 'both ends on one level');
  assert.equal(x0, 0, 'it starts at the stem');
  assert.equal(Math.abs(x1 - x0), 2 * rx, 'the chord is a diameter: a half circle');
  const cx = (x0 + x1) / 2;
  const start = Math.atan2(y0 - y0, x0 - cx); // 0 or pi
  const middle = start + (sweep ? 1 : -1) * (Math.PI / 2);
  return { x: cx + rx * Math.cos(middle), y: y0 + rx * Math.sin(middle), end: x1, level: y0, r: rx };
}

/** A merged stroke ends a radius above where it starts; a half circle ends level. */
const isQuarter = (path) => {
  const n = path.match(/-?\d+(\.\d+)?/g).map(Number);
  return path.includes('A') && n[8] !== n[1];
};

/**
 * A merged stroke `M 0 y0 A R R 0 0 sweep x1 y1`, worked out here on its own:
 * a quarter circle about (x1, y0), so it leaves the stem along it and ends
 * level; the sweep must turn the short way round that centre (else SVG would
 * draw the other quarter circle through the same two points).
 */
function quarterOf(path) {
  const n = path.match(/-?\d+(\.\d+)?/g).map(Number);
  assert.equal(n.length, 9, path);
  const [x0, y0, rx, ry, , , sweep, x1, y1] = n;
  assert.equal(rx, ry, 'a circle');
  assert.equal(x0, 0, 'it starts at the stem');
  assert.equal(Math.abs(x1), rx, 'it reaches out a radius');
  assert.equal(y1, y0 - rx, 'and up a radius');
  const [cx, cy] = [x1, y0];
  const a0 = Math.atan2(y0 - cy, x0 - cx);
  const a1 = Math.atan2(y1 - cy, x1 - cx);
  let turn = a1 - a0;
  while (turn <= -Math.PI) turn += 2 * Math.PI;
  while (turn > Math.PI) turn -= 2 * Math.PI;
  assert.ok(Math.abs(Math.abs(turn) - Math.PI / 2) < 1e-12, 'a quarter turn');
  assert.equal(Math.sign(turn), sweep ? 1 : -1, 'the sweep turns the short way round (x1, y0)');
  const mid = a0 + turn / 2;
  return { level: y0, side: Math.sign(x1), r: rx, end: { x: x1, y: y1 }, mid: { x: cx + rx * Math.cos(mid), y: cy + rx * Math.sin(mid) }, cx, cy, a0, turn };
}

test('a cycle has 4M states: 8 for one stroke, 48 = (5^2 - 1) * 2 for two, 248 = (5^3 - 1) * 2 for three', () => {
  assert.equal(M.extreme(1), 2);
  assert.equal(M.extreme(2), 12);
  assert.equal(M.extreme(3), 62);
  assert.equal(M.stateCount(1), 8);
  assert.equal(M.stateCount(2), (5 ** 2 - 1) * 2);
  assert.equal(M.stateCount(3), (5 ** 3 - 1) * 2);
  assert.throws(() => M.extreme(4), RangeError);
});

test('one stroke runs as the first sketch: 0 1 2 1. 0. -1. -2 -1', () => {
  const run = Array.from({ length: 8 }, (_, i) => M.stateOf(i, 1)).map((s) => `${s.value}${s.dotted ? '.' : ''}`);
  assert.deepEqual(run, ['0', '1', '2', '1.', '0.', '-1.', '-2', '-1']);
});

test('two and three strokes: every value once rising and once falling, the turns once and bare', () => {
  for (const strokes of [2, 3]) {
    const m = M.extreme(strokes);
    const seen = new Map();
    for (let i = 0; i < 4 * m; i += 1) {
      const s = M.stateOf(i, strokes);
      const next = M.stateOf(i + 1, strokes);
      assert.equal(Math.abs(next.value - s.value), 1, `${strokes} strokes: state ${i} to ${i + 1} is one step`);
      assert.equal(s.dotted, s.derivative === -1, 'the dot marks the falling branch');
      const key = `${s.value}${s.dotted ? '.' : ''}`;
      assert.ok(!seen.has(key), `${key} once`);
      seen.set(key, i);
    }
    for (let v = -m; v <= m; v += 1) {
      assert.ok(seen.has(String(v)), `${v} bare`);
      assert.equal(seen.has(`${v}.`), Math.abs(v) !== m, `${v} dotted unless a turn`);
    }
    assert.deepEqual(M.stateOf(m, strokes), { index: m, value: m, derivative: 0, dotted: false });
    assert.deepEqual(M.stateOf(3 * m, strokes), { index: 3 * m, value: -m, derivative: 0, dotted: false });
    assert.deepEqual(M.stateOf(-1, strokes), M.stateOf(4 * m - 1, strokes));
  }
});

test('the digits are balanced quinary, least significant first', () => {
  for (let v = -12; v <= 12; v += 1) {
    const digits = M.digitsOf(v, 2);
    assert.equal(digits.length, 2);
    for (const d of digits) assert.ok(d >= -2 && d <= 2);
    assert.equal(M.valueOf(digits), v);
  }
  for (let v = -62; v <= 62; v += 1) assert.equal(M.valueOf(M.digitsOf(v, 3)), v);
  assert.deepEqual(M.digitsOf(3, 2), [-2, 1]);
  assert.deepEqual(M.digitsOf(-12, 2), [-2, -2]);
  assert.deepEqual(M.digitsOf(30, 3), [0, 1, 1]);
  assert.deepEqual(M.digitsOf(62, 3), [2, 2, 2]);
  assert.throws(() => M.digitsOf(13, 2), RangeError);
  assert.throws(() => M.digitsOf(3, 1), RangeError);
});

test('the zero bar reaches half as far as an arc, each way; the stem is the same in every glyph', () => {
  assert.equal(G.bar, G.reach / 2);
  const [x0, , x1] = M.strokePath(0, 'top').match(/-?\d+(\.\d+)?/g).map(Number);
  assert.equal(x1 - x0, G.reach, 'as wide as one arc');
  for (let i = 0; i < 48; i += 1) {
    const [sx0, y0, sx1, y1] = M.glyphOf(M.stateOf(i, 2), 2, { height: 'natural' }).lines[0].match(/-?\d+(\.\d+)?/g).map(Number);
    assert.deepEqual([sx0, sx1], [0, 0], 'upright');
    assert.equal(y1 - y0, G.stem, `state ${i}: the same stem in every glyph`);
  }
});

test('0 crosses the stem a little in from its end; 1 bulges away from the glyph, 2 into it; the sign picks the side', () => {
  const r = G.reach / 2;
  assert.ok(G.cross > G.ink && G.cross < r, 'in by a little: more than the ink, less than an arc');
  for (const height of ['natural', 'equal']) {
    assert.equal(M.strokePath(0, 'top', { height }), `M ${-G.bar} ${G.cross} L ${G.bar} ${G.cross}`);
    assert.equal(M.strokePath(0, 'bottom', { height }), `M ${-G.bar} ${G.stem - G.cross} L ${G.bar} ${G.stem - G.cross}`);
    assert.equal(M.strokePath(0, 'middle', { height }), `M ${-G.bar} ${G.stem / 2} L ${G.bar} ${G.stem / 2}`, 'the middle crosses at the middle');
    // the stem still runs to the end, past the bar: a cross, not a T
    const glyph = M.glyphOf({ value: 0, dotted: false }, 2, { height });
    assert.equal(glyph.lines[0], `M 0 0 L 0 ${G.stem}`);
    // cross 0 is the old bar at the very end
    assert.equal(M.strokePath(0, 'top', { height, geometry: { ...G, cross: 0 } }), `M ${-G.bar} 0 L ${G.bar} 0`);
  }
  const cases = ['left', 'right'].flatMap((p) => ['natural', 'equal'].flatMap((h) => ['top', 'bottom'].map((e) => [p, h, e])));
  for (const [plus, height, end] of cases) {
    const away = end === 'top' ? -1 : 1;
    for (const digit of [-2, -1, 1, 2]) {
      const arc = arcOf(M.strokePath(digit, end, { plus, height }));
      // natural: the ends are a stem apart; equal: a convex end is drawn in by its radius
      const moved = height === 'equal' && Math.abs(digit) === 1 ? -away * r : 0;
      assert.equal(arc.level, (end === 'top' ? 0 : G.stem) + moved);
      assert.equal(arc.r, r);
      const side = Math.sign(digit) * (plus === 'left' ? -1 : 1);
      assert.equal(Math.sign(arc.end), side, `${digit} at the ${end}, plus ${plus}: side`);
      const bulge = Math.abs(digit) === 1 ? away : -away;
      assert.ok(Math.abs(arc.y - (arc.level + bulge * r)) < 1e-12, `${digit} at the ${end}: ${Math.abs(digit) === 1 ? 'convex' : 'concave'}`);
      assert.ok(Math.abs(arc.x - side * r) < 1e-12, 'its middle is over the middle of its chord');
    }
  }
  assert.throws(() => M.strokePath(3, 'top'), RangeError);
});

test('mirrored, the first sketch comes out: + r (cup right) r. +. 7. (cup left) 7', () => {
  const top = (i) => {
    const glyph = M.glyphOf(M.stateOf(i, 1), 1, { plus: 'right' });
    assert.equal(glyph.lines.length, 2, 'a stem and one stroke');
    return glyph;
  };
  const shape = (glyph) => {
    const path = glyph.lines[1];
    if (path.includes('L')) return path === `M ${-G.bar} ${G.cross} L ${G.bar} ${G.cross}` && glyph.lines[0].startsWith('M 0 0 ') ? 'cross' : path;
    const arc = arcOf(path);
    return `${arc.y < arc.level ? 'cap' : 'cup'} ${arc.end > 0 ? 'right' : 'left'}`;
  };
  const run = Array.from({ length: 8 }, (_, i) => top(i)).map((g) => `${shape(g)}${g.dot ? '.' : ''}`);
  assert.deepEqual(run, ['cross', 'cap right', 'cup right', 'cap right.', 'cross.', 'cap left.', 'cup left', 'cap left']);
});

test('two strokes put the low digit at the top unless asked; every line is the stem or a stroke', () => {
  const s = M.stateOf(3, 2); // 3 = -2 + 5 * 1
  assert.deepEqual(M.glyphOf(s, 2).ends, [-2, 1]);
  assert.deepEqual(M.glyphOf(s, 2, { low: 'bottom' }).ends, [1, -2]);
  const glyph = M.glyphOf(M.stateOf(20, 2), 2); // 4 = -1 + 5 * 1: both ends convex, so the stem is drawn in at both
  assert.equal(glyph.lines[0], `M 0 ${G.reach / 2} L 0 ${G.stem - G.reach / 2}`);
  assert.equal(glyph.lines.length, 3);
  assert.deepEqual(glyph.dot, { x: 0, y: G.dotY, r: G.dotR });
  assert.equal(M.glyphOf(M.stateOf(12, 2), 2).dot, null);
});

test('equal heights: every glyph is as tall as a bar to bar glyph', () => {
  const r = G.reach / 2;
  const box = M.boundsOf(2, G, 'equal');
  const stems = new Set();
  for (let i = 0; i < 48; i += 1) {
    const glyph = M.glyphOf(M.stateOf(i, 2), 2, { height: 'equal' });
    let top = Infinity;
    let bottom = -Infinity;
    for (const path of glyph.lines) {
      if (path.includes('A')) {
        const arc = arcOf(path);
        top = Math.min(top, arc.level, arc.y);
        bottom = Math.max(bottom, arc.level, arc.y);
      } else {
        const [, y0, , y1] = path.match(/-?\d+(\.\d+)?/g).map(Number);
        top = Math.min(top, y0, y1);
        bottom = Math.max(bottom, y0, y1);
        if (path === glyph.lines[0]) stems.add(y1 - y0);
      }
    }
    assert.equal(top, 0, `state ${i}: top`);
    assert.equal(bottom, G.stem, `state ${i}: bottom`);
    assert.ok(top - G.ink / 2 >= box.minY && bottom + G.ink / 2 <= box.maxY);
  }
  // so the stem is a radius or two shorter where an end is convex
  assert.deepEqual([...stems].sort(), [G.stem - 2 * r, G.stem - r, G.stem]);
});

test('one box holds every state, ink and dot included, and every side of it is reached', () => {
  for (const strokes of [1, 2, 3]) {
    for (const [plus, height] of ['left', 'right'].flatMap((p) => ['natural', 'equal'].map((h) => [p, h]))) {
      const box = M.boundsOf(strokes, G, height);
      const reached = { minX: Infinity, maxX: -Infinity, minY: Infinity, maxY: -Infinity };
      const take = (x, y, grow) => {
        reached.minX = Math.min(reached.minX, x - grow);
        reached.maxX = Math.max(reached.maxX, x + grow);
        reached.minY = Math.min(reached.minY, y - grow);
        reached.maxY = Math.max(reached.maxY, y + grow);
      };
      for (let i = 0; i < M.stateCount(strokes); i += 1) {
        const glyph = M.glyphOf(M.stateOf(i, strokes), strokes, { plus, height });
        for (const path of glyph.lines) {
          if (isQuarter(path)) {
            const q = quarterOf(path); // its ends are its extremes, both ways
            take(0, q.level, G.ink / 2);
            take(q.end.x, q.end.y, G.ink / 2);
          } else if (path.includes('A')) {
            const arc = arcOf(path);
            take(0, arc.level, G.ink / 2);
            take(arc.end, arc.level, G.ink / 2);
            take(arc.x, arc.y, G.ink / 2);
          } else {
            const [x0, y0, x1, y1] = path.match(/-?\d+(\.\d+)?/g).map(Number);
            take(x0, y0, G.ink / 2);
            take(x1, y1, G.ink / 2);
          }
        }
        if (glyph.dot) take(glyph.dot.x, glyph.dot.y, glyph.dot.r);
      }
      for (const key of Object.keys(box)) {
        assert.ok(Math.abs(reached[key] - box[key]) < 1e-12, `${strokes} strokes, plus ${plus}, ${height}: ${key} ${reached[key]} vs ${box[key]}`);
      }
    }
  }
});

/** Points along a stroke (an arc, a merged quarter circle or the bar), for distances between strokes. */
function pointsOf(path, count = 181) {
  if (!path.includes('A')) {
    const [x0, y0, x1] = path.match(/-?\d+(\.\d+)?/g).map(Number);
    return Array.from({ length: count }, (_, k) => ({ x: x0 + ((x1 - x0) * k) / (count - 1), y: y0 }));
  }
  if (isQuarter(path)) {
    const q = quarterOf(path);
    return Array.from({ length: count }, (_, k) => {
      const angle = q.a0 + (q.turn * k) / (count - 1);
      return { x: q.cx + q.r * Math.cos(angle), y: q.cy + q.r * Math.sin(angle) };
    });
  }
  const n = path.match(/-?\d+(\.\d+)?/g).map(Number);
  const [x0, y0, r, , , , sweep, x1] = n;
  const cx = (x0 + x1) / 2;
  const start = Math.atan2(0, x0 - cx);
  return Array.from({ length: count }, (_, k) => {
    const angle = start + (sweep ? 1 : -1) * Math.PI * (k / (count - 1));
    return { x: cx + r * Math.cos(angle), y: y0 + r * Math.sin(angle) };
  });
}

test('three strokes: digits from the top, the third half way down the stem, never drawn in', () => {
  const s = { value: 30, dotted: false }; // 30 = 0 + 5 * 1 + 25 * 1
  assert.deepEqual(M.glyphOf(s, 3).ends, [0, 1, 1]);
  assert.deepEqual(M.glyphOf({ value: M.valueOf([2, -1, 0]), dotted: false }, 3, { low: 'bottom' }).ends, [0, -1, 2]);
  for (const height of ['equal', 'natural']) {
    for (const digit of [-2, -1, 0, 1, 2]) {
      const middle = M.strokePath(digit, 'middle', { height });
      const level = digit === 0 ? Number(middle.split(' ')[2]) : arcOf(middle).level;
      assert.equal(level, G.stem / 2, `${digit} in the middle, ${height}`);
    }
  }
  // the middle turns like the top end unless asked: a 1 there stands up, a 2 hangs down
  const r = G.reach / 2;
  assert.equal(arcOf(M.strokePath(1, 'middle')).y, G.stem / 2 - r);
  assert.equal(arcOf(M.strokePath(2, 'middle')).y, G.stem / 2 + r);
  assert.equal(arcOf(M.strokePath(1, 'middle', { middle: 'bottom' })).y, G.stem / 2 + r);
  assert.equal(arcOf(M.strokePath(2, 'middle', { middle: 'bottom' })).y, G.stem / 2 - r);
  // three strokes have the longer stem (7, the owner's), still from end to end; two keep theirs
  assert.equal(G.stem3, 7);
  assert.equal(M.glyphOf({ value: 62, dotted: false }, 3).lines[0], `M 0 0 L 0 ${G.stem3}`);
  assert.equal(M.glyphOf({ value: M.valueOf([1, 0, -1]), dotted: false }, 3).lines[0], `M 0 ${r} L 0 ${G.stem3 - r}`);
  assert.equal(M.glyphOf({ value: 12, dotted: false }, 2).lines[0], `M 0 0 L 0 ${G.stem}`);
  assert.equal(M.glyphOf({ value: 30, dotted: false }, 3).lines[2], M.strokePath(1, 'middle', { geometry: { ...G, stem: G.stem3 } }));
});

test('three strokes: with the middle turning like the bottom, the upper half is the two-stroke glyph of the two low digits', () => {
  const half = { ...G, stem: G.stem3 / 2 };
  for (let v = -62; v <= 62; v += 1) {
    const [low, middle] = M.digitsOf(v, 3);
    const three = M.glyphOf({ value: v, dotted: false }, 3, { height: 'natural', middle: 'bottom', merge: false });
    const two = M.glyphOf({ value: M.valueOf([low, middle]), dotted: false }, 2, { height: 'natural', middle: 'bottom', geometry: half });
    assert.equal(three.lines[1], two.lines[1], `${v}: the top stroke`);
    // (a zero in the middle crosses at the middle, not a little in from an end)
    if (middle !== 0) assert.equal(three.lines[2], two.lines[2], `${v}: the middle is the two-stroke glyph's bottom end`);
  }
});

test('three strokes at the default stem: no two strokes come closer than half a unit, merged or not', () => {
  let closest = Infinity;
  for (let v = -62; v <= 62; v += 1) {
    for (const [height, middle, merge] of ['equal', 'natural'].flatMap((h) =>
      ['top', 'bottom'].flatMap((m) => [true, false].map((g) => [h, m, g])),
    )) {
      {
        const strokes = M.glyphOf({ value: v, dotted: false }, 3, { height, middle, merge }).lines.slice(1).map((path) => pointsOf(path));
        for (let a = 0; a < strokes.length; a += 1) {
          for (let b = a + 1; b < strokes.length; b += 1) {
            for (const p of strokes[a]) for (const q of strokes[b]) closest = Math.min(closest, Math.hypot(p.x - q.x, p.y - q.y));
          }
        }
      }
    }
  }
  assert.ok(closest >= 0.5 - 1e-9, `closest ${closest}`);
  assert.ok(closest - G.ink > 0, 'the ink of two strokes never touches');
});

/** The owner's circles (middle turning like the top end), and the same rule with the middle turning like the bottom. */
const FACING = {
  top: ([q0, q1, q2]) => (Math.abs(q0) === 2 && q1 === q0 / 2 ? 0 : Math.abs(q1) === 2 && q2 === q1 ? 1 : -1),
  bottom: ([q0, q1, q2]) => (Math.abs(q0) === 2 && q1 === q0 ? 0 : Math.abs(q1) === 1 && q2 === 2 * q1 ? 1 : -1),
};

test('merging: exactly the circled glyphs, 20 of 125, one pair each; two strokes never merge', () => {
  for (const middle of ['top', 'bottom']) {
    let count = 0;
    for (let v = -62; v <= 62; v += 1) {
      const digits = M.digitsOf(v, 3);
      const glyph = M.glyphOf({ value: v, dotted: false }, 3, middle === 'top' ? {} : { middle });
      assert.equal(glyph.merged, FACING[middle](digits), `${v} [${digits}], middle like the ${middle}`);
      assert.equal(glyph.lines.length, glyph.merged >= 0 ? 3 : 4, `${v}: the stem and one stroke for the pair`);
      if (glyph.merged >= 0) count += 1;
      assert.equal(M.glyphOf({ value: v, dotted: false }, 3, { middle, merge: false }).merged, -1);
      assert.equal(M.glyphOf({ value: v, dotted: false }, 3, { middle, merge: false }).lines.length, 4);
    }
    assert.equal(count, 20, `middle like the ${middle}`);
  }
  // with the least significant digit at the bottom the rule reads the strokes as drawn, top first
  assert.equal(M.glyphOf({ value: M.valueOf([0, 1, 2]), dotted: false }, 3, { low: 'bottom' }).merged, 0); // drawn 2 1 0
  assert.equal(M.glyphOf({ value: M.valueOf([0, 1, 2]), dotted: false }, 3).merged, -1); //                   drawn 0 1 2
  // two strokes keep both arcs, even where they face (a top 2 over a bottom 2)
  for (let v = -12; v <= 12; v += 1) assert.equal(M.glyphOf({ value: v, dotted: false }, 2).merged, -1);
  assert.equal(M.glyphOf({ value: 12, dotted: false }, 2).lines.length, 3);
});

test("merging: one quarter circle as wide as an arc, out of the stem at the lower arc's place, level at the edge", () => {
  for (const plus of ['left', 'right']) {
    for (const height of ['equal', 'natural']) {
      for (let v = -62; v <= 62; v += 1) {
        const glyph = M.glyphOf({ value: v, dotted: false }, 3, { plus, height });
        if (glyph.merged < 0) continue;
        const k = glyph.merged;
        const lower = glyph.ends[k + 1];
        const q = quarterOf(glyph.lines.find(isQuarter));
        assert.equal(q.r, G.reach, `${v}: radius one reach, so it reaches as far as an arc`);
        assert.equal(q.level, k === 0 ? G.stem3 / 2 : G.stem3, `${v}: it leaves the stem where the lower arc did`);
        assert.equal(q.side, Math.sign(lower) * (plus === 'right' ? 1 : -1), `${v}: on the pair's side`);
        // it bulges up and in, towards the stem: its middle is above and inside the chord's
        assert.ok(q.mid.y < q.level - q.r / 2 && Math.abs(q.mid.x) < q.r / 2, `${v}: bulges towards the stem`);
        // the upper arc is gone, the third stroke is as before
        const other = k === 0 ? 2 : 0;
        const at = ['top', 'middle', 'bottom'][other];
        assert.ok(glyph.lines.includes(M.strokePath(glyph.ends[other], at, { plus, height, geometry: { ...G, stem: G.stem3 } })));
        assert.equal(glyph.lines.filter((path) => path !== glyph.lines[0]).length, 2);
        // the stem keeps its full length, a bare top end where the top arc went (the owner's choice)
        assert.equal(glyph.lines[0], M.glyphOf({ value: v, dotted: false }, 3, { plus, height, merge: false }).lines[0]);
        if (k === 0) assert.ok(glyph.lines[0].startsWith('M 0 0 '), `${v}: the stem still starts at the top`);
      }
    }
  }
  // the owner's drawing: 62 is a 2 at the top, and one quarter circle coming in to the stem's bottom on the left
  const g62 = M.glyphOf({ value: 62, dotted: false }, 3);
  assert.deepEqual(g62.lines, [`M 0 0 L 0 7`, `M 0 0 A 1 1 0 0 1 -2 0`, `M 0 7 A 2 2 0 0 0 -2 5`]);
});
