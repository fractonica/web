/**
 * The Octant (SPEC 18) and the Earth from the Moon (SPEC 19) through the
 * binding: SPEC's typed-in vectors, the web lab's model beside the core's, and
 * the rasters, which the binding draws in bands of rows through the module's
 * 16 KiB scratch (a 300 x 300 picture is six bands): every band must land
 * where the whole picture puts it.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Draw, Ink, Mirror, ShadowKind } from '../public/lib/fractonica.js';
import * as model from '../lab/moon-view/model.js';
import { A, B, C, cat, frc } from './helpers.js';

const octal = (text) => BigInt(`0o${text.replace(/\s/g, '')}`);

test('SPEC 18.4: the Octant at A, B and C, value and slip in octal', () => {
  const rows = [
    [A, 413, '144 520 400 136 437', '142 020 545 373 020', 1785253922605733n, 1816825636949049n],
    [B, 386, '340 705 012 465 125', '133 471 223 677 034', 932817613829541n, 964389330225949n],
    [C, 447, '674 201 410 101 672', '152 257 110 233 655', 2858691626709452n, 2890263316637625n],
  ];
  for (const [t, index, value, slip, start, end] of rows) {
    const o = cat.octantAt(t);
    assert.equal(o.index, index);
    assert.equal(o.value, octal(value));
    assert.equal(o.slip, octal(slip));
    assert.equal(o.start, start);
    assert.equal(o.end, end);
    assert.equal(frc.formatOctal(o.value, 15, true), value.replace(/ /g, ' '));
    assert.equal(frc.octantDigit(o.value, 1), Number(value[0]));
  }
  // the first Octant begins at the first eclipse; the closing one has no end
  const first = cat.octantByIndex(0);
  assert.equal(first.start, cat.first);
  assert.equal(first.value, 0n);
  assert.equal(cat.octantAt(cat.last).end, null);
  assert.equal(frc.formatOctal(-8, 1, false), '−10');
  assert.equal(frc.constants.OCTANT_BITS, 45);
  assert.equal(frc.constants.OCTANT_DIGITS, 15);
});

test('SPEC 19.3: libration and cell at A, B, C; the core beside the lab model', () => {
  const rows = [
    [A, 4.7408, 2.2964, '21'],
    [B, 5.5654, -6.773, '71'],
    [C, -2.3293, -4.2179, '65'],
  ];
  for (const [t, l, b, cell] of rows) {
    const v = frc.moonView(t);
    assert.ok(Math.abs(v.l - l) < 1e-4 && Math.abs(v.b - b) < 1e-4, `${v.l} ${v.b}`);
    assert.equal(v.cell.toString(8).padStart(2, '0'), cell);
    assert.deepEqual(frc.moonCell(v.l, v.b), { cell: v.cell, col: v.col, row: v.row });
    const lib = frc.moonLibration(t);
    assert.equal(lib.l, v.l);
    const lab = model.librationAt(Number(t) / 1e6);
    assert.ok(Math.abs(lab.l - v.l) < 1e-4 && Math.abs(lab.b - v.b) < 1e-4);
    assert.equal(model.cellOf(lab.l, lab.b).number, v.cell);
  }
  assert.deepEqual(frc.frame, { cells: model.FRAME_CELLS, half: model.FRAME_HALF, cell: model.FRAME_CELL });
});

test('the view round-trips through the binding: project, unproject, anchor, an eclipse', () => {
  const v = frc.moonView(A);
  assert.equal(typeof v.waxing, 'boolean');
  const centre = frc.moonProject(v, v.subLat, v.subLon);
  assert.ok(Math.abs(centre.x) < 1e-5 && Math.abs(centre.y) < 1e-5 && centre.z > 0.99999);
  const back = frc.moonUnproject(v, 0.3, -0.2);
  const there = frc.moonProject(v, back.lat, back.lon);
  assert.ok(Math.abs(there.x - 0.3) < 1e-5 && Math.abs(there.y + 0.2) < 1e-5);
  assert.equal(frc.moonUnproject(v, 1, 1), null);
  const anchor = cat.moonAnchor(A);
  assert.equal(anchor.eclipse, cat.instant(23));
  const e = frc.moonView(cat.instant(23));
  assert.equal(e.shadow, ShadowKind.ANNULAR);
  assert.ok(Math.abs(e.greatestLat - anchor.lat) < 1e-6 && Math.abs(e.greatestLon - anchor.lon) < 1e-6);
  assert.throws(() => frc.moonView(frc.fromUnixSeconds(32503680001)), { status: 'FRC_ERR_RANGE' });
});

test('rasters: drawn in bands, every row where the whole picture has it', () => {
  const v = frc.moonView(A);
  const anchor = cat.moonAnchor(A);
  const W = 300;
  const image = frc.rasterEarth(v, { anchorLat: anchor.lat, anchorLon: anchor.lon }, W, W);
  assert.equal(image.length, W * W);
  const radius = W / 2.8; // fitted, with the axis
  for (let j = 0; j < W; j++) {
    const row = image.subarray(j * W, (j + 1) * W);
    const dy = Math.abs(j + 0.5 - W / 2) / radius;
    const onDisc = row.some((ink) => ink !== Ink.SPACE && ink < 0x20);
    if (dy < 0.98) assert.ok(onDisc, `row ${j} crosses the disc`);
    if (dy > 1.02) assert.ok(!onDisc, `row ${j} is off the disc`);
  }
  // the subsolar mark where the Sun projects
  const sun = frc.moonProject(v, v.sunLat, v.sunLonE);
  assert.equal(image[Math.floor(W / 2 - sun.y * radius) * W + Math.floor(W / 2 + sun.x * radius)], Ink.SUBSOLAR);

  // the mirror pair: symmetric left to right, in both folds
  for (const mirror of [Mirror.VIEW, Mirror.AXIS]) {
    const w = 140;
    const h = 290;
    const pair = frc.rasterMirror(v, { mirror, anchorLat: anchor.lat, anchorLon: anchor.lon }, w, h);
    for (let j = 0; j < h; j++) {
      for (let i = 0; i < w / 2; i++) assert.equal(pair[j * w + i], pair[j * w + w - 1 - i], `${mirror}: ${i}, ${j}`);
    }
  }

  // the frame: a Nuclide's path, 129 pixels = 8 cells of 16
  const nuclide = cat.cycleAt(A, 4);
  const lb = frc.moonPath(nuclide.start, nuclide.end, 308);
  assert.equal(lb.length, 618);
  const frame = frc.rasterFrame(v, lb, 4, 44, { draw: Draw.LAND | Draw.NIGHT | Draw.LIMB }, 129, 129);
  assert.equal(frame[0 * 129 + 50], Ink.FRAME);
  assert.equal(frame[50 * 129 + 128], Ink.FRAME);
  assert.equal(frame[v.row * 16 * 129 + 2 * 129 + v.col * 16 + 2], Ink.CELL);
  const count = (ink) => frame.reduce((n, x) => n + (x === ink ? 1 : 0), 0);
  assert.ok(count(Ink.PATH) > 50 && count(Ink.TICK) > 20 && count(Ink.ARROW) > 5 && count(Ink.START) > 3);
  // a frame without a path; a style left out
  assert.equal(frc.rasterFrame(v, null, 0, 0, null, 64, 64).length, 64 * 64);
  assert.throws(() => frc.rasterEarth(v, {}, 0, 10), { status: 'FRC_ERR_ARG' });
  assert.throws(() => frc.rasterMirror(v, { mirror: 2 }, 10, 10), { status: 'FRC_ERR_ARG' });
});
