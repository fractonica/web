/**
 * The GLYPHS screen's reading (app/screens/glyphs/glyphs-reading.js) and the one-stroke glyph of the quinary
 * shim it draws (model/shim-quinary-glyph.js), without a browser: the shim's states and outlines against the
 * lab that settled them (lab/quinary-glyphs/model.js), the charts, the descriptions of a state, and the
 * converter from base 10 (every digit times its weight gives the number back). The screen in a browser is
 * browser-glyphs.test.js.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import * as lab from '../lab/quinary-glyphs/model.js';
import { quinaryDigits, quinaryExtreme, quinaryOutline, quinaryScalarState, quinaryState, quinaryStateCount } from '../public/app/model/shim-quinary-glyph.js';
import { LARGEST, convert, describeState, oneStrokeUnder, parseDecimal, scalarGrid, scalarRow } from '../public/app/screens/glyphs/glyphs-reading.js';

/** The lab writes "M 0 0" where the shim writes numbers without trailing zeros: compare numbers as numbers. */
const plain = (path) => path.replace(/(-?\d+(?:\.\d+)?)/g, (n) => String(Number(n)));

test('the shim draws one stroke and two as the lab settled them: 8 and 48 states, every outline', () => {
  for (const strokes of [1, 2]) {
    assert.equal(quinaryStateCount(strokes), lab.stateCount(strokes));
    assert.equal(quinaryExtreme(strokes), lab.extreme(strokes));
    for (let index = 0; index < quinaryStateCount(strokes); index++) {
      const state = quinaryState(index, strokes);
      const want = lab.stateOf(index, strokes);
      assert.deepEqual([state.value, state.dotted], [want.value, want.dotted], `${strokes} stroke(s), state ${index}`);
      assert.deepEqual(quinaryDigits(state.value, strokes), lab.digitsOf(want.value, strokes));
      const outline = quinaryOutline(index, { u: 1 }, strokes);
      assert.equal(outline.stroke, plain(lab.glyphOf(want, strokes).lines.join(' ')), `outline of state ${index}, ${strokes} stroke(s)`);
      assert.equal(outline.dot !== null, want.dotted);
    }
  }
  // one stroke: 0 1 2 1. 0. -1. -2 -1, and the bottom end of its stem is bare
  assert.deepEqual(
    Array.from({ length: 8 }, (_, i) => quinaryState(i, 1)).map((s) => `${s.value}${s.dotted ? '.' : ''}`),
    ['0', '1', '2', '1.', '0.', '-1.', '-2', '-1'],
  );
  assert.equal(quinaryOutline(0, { u: 1 }, 1).stroke.split('M').length - 1, 2, 'a stem and one stroke');
  // the default is still the instrument's two strokes
  assert.deepEqual(quinaryState(39), quinaryState(39, 2));
  assert.throws(() => quinaryExtreme(3), RangeError);
});

test('a scalar glyph is the undotted state that shows its value', () => {
  for (const strokes of [1, 2]) {
    const m = quinaryExtreme(strokes);
    for (let value = -m; value <= m; value++) {
      const state = quinaryState(quinaryScalarState(value, strokes), strokes);
      assert.deepEqual([state.value, state.dotted], [value, false], `${value}, ${strokes} stroke(s)`);
    }
    assert.throws(() => quinaryScalarState(m + 1, strokes), RangeError);
  }
});

test('the charts: -12..12 in reading order, each column the one-stroke glyph of its top digit', () => {
  const grid = scalarGrid();
  assert.deepEqual(grid.flat().map((cell) => cell.value), Array.from({ length: 25 }, (_, k) => k - 12));
  assert.deepEqual(grid[2][2], { value: 0, state: 0, top: 0, bottom: 0 }, 'zero in the middle');
  for (const row of grid) {
    row.forEach((cell, column) => {
      assert.deepEqual(quinaryDigits(cell.value), [cell.top, cell.bottom]);
      assert.equal(cell.top, column - 2);
    });
  }
  assert.deepEqual(scalarRow(), [-2, -1, 0, 1, 2].map((value) => ({ value, state: quinaryScalarState(value, 1) })));
  assert.deepEqual(scalarRow().map((cell) => cell.state), [6, 7, 0, 1, 2]);
});

test('a state described: rising to the peak, falling through the node, the valley, rising to the end', () => {
  const words = (strokes) => Array.from({ length: quinaryStateCount(strokes) }, (_, i) => describeState(i, strokes).slope);
  assert.deepEqual(words(1), ['rising', 'rising', 'peak', 'falling', 'falling', 'falling', 'valley', 'rising']);
  const two = words(2);
  assert.deepEqual([two[0], two[11], two[12], two[13], two[24], two[35], two[36], two[37], two[47]], ['rising', 'rising', 'peak', 'falling', 'falling', 'falling', 'valley', 'rising', 'rising']);
  assert.deepEqual(describeState(39, 2), { index: 39, count: 48, value: -9, dotted: false, slope: 'rising' });
  assert.deepEqual(describeState(-1, 2).index, 47, 'taken round the cycle');
  // the outer ring: state k of 8 lies over states 6k..6k+5 of 48
  for (let index = 0; index < 48; index++) assert.equal(oneStrokeUnder(index), Math.floor(index / 6));
});

test('base 10 is read: a sign in front, groups of digits, nothing else, nothing past int64', () => {
  const n = (text) => {
    const read = parseDecimal(text);
    return read.ok ? read.n : read.why;
  };
  assert.deepEqual(['12', '+12', '-12', '−12', ' 1 234 ', '0', '-0'].map(n), [12n, 12n, -12n, -12n, 1234n, 0n, 0n]);
  assert.deepEqual(['', '   ', '1.5', '1e3', '--1', '12-', 'abc', '0x10'].map(n), ['empty', 'empty', 'digits', 'digits', 'digits', 'digits', 'digits', 'digits']);
  assert.equal(n(String(LARGEST)), LARGEST);
  assert.equal(n(`-${LARGEST}`), -LARGEST);
  assert.equal(n(String(LARGEST + 1n)), 'large');
});

test('the converter: balanced base 5 or 25 for a scalar, base 8 or 48 for a phase, the digits times their weights give the number', () => {
  const digits = (n, kind, strokes) => {
    const result = convert(n, kind, strokes);
    return result.ok ? result.glyphs.map((glyph) => glyph.digit) : result.why;
  };
  assert.deepEqual(digits(100n, 'scalar', 2), [4, 0]);
  assert.deepEqual(digits(100n, 'scalar', 1), [1, -1, 0, 0]);
  assert.deepEqual(digits(-13n, 'scalar', 2), [-1, 12]);
  assert.deepEqual(digits(13n, 'scalar', 2), [1, -12]);
  assert.deepEqual(digits(0n, 'scalar', 2), [0], 'zero is one glyph');
  // the Sun's two glyphs at vector A are this odometer: state 826 of 2304 = 17 10
  assert.deepEqual(digits(826n, 'phase', 2), [17, 10]);
  assert.deepEqual(digits(47n, 'phase', 2), [47]);
  assert.deepEqual(digits(48n, 'phase', 2), [1, 0]);
  assert.deepEqual(digits(9n, 'phase', 1), [1, 1]);
  assert.equal(digits(-1n, 'phase', 2), 'negative');
  for (const strokes of [1, 2]) {
    for (const kind of ['scalar', 'phase']) {
      const samples = [0n, 1n, 2n, 3n, 12n, 13n, 47n, 48n, 99n, 2026n, 123456789n, LARGEST, ...(kind === 'scalar' ? [-1n, -3n, -12n, -13n, -2026n, -LARGEST] : [])];
      for (const n of samples) {
        const result = convert(n, kind, strokes);
        assert.equal(result.base, kind === 'scalar' ? 5 ** strokes : 4 * quinaryExtreme(strokes));
        assert.equal(result.glyphs.reduce((sum, glyph) => sum + BigInt(glyph.digit) * glyph.weight, 0n), n, `${n} ${kind} ${strokes}`);
        assert.notEqual(result.glyphs[0].digit === 0 && result.glyphs.length > 1, true, 'no leading zero glyph');
        for (const glyph of result.glyphs) {
          const state = quinaryState(glyph.state, strokes);
          if (kind === 'scalar') assert.deepEqual([state.value, state.dotted], [glyph.digit, false]);
          else assert.equal(glyph.state, glyph.digit);
        }
      }
    }
  }
  // int64 at most: 14 two-stroke scalars, 12 glyphs of base 48
  assert.equal(convert(LARGEST, 'scalar', 2).glyphs.length, 14);
  assert.equal(convert(LARGEST, 'phase', 2).glyphs.length, 12);
});
