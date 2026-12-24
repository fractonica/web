/**
 * lab-moon-view.test.js - the Earth-from-the-Moon model (lab/moon-view/model.js):
 * the Sun, the Moon, the sidereal time and the libration agree with Meeus's
 * worked examples; the catalogue's time scale is the SPEC's; the octal year
 * counts 2^45 υ cycles from the series' first eclipse (as the core places a
 * moment in the catalogue); the Moon's shadow falls where and as the eclipses
 * were (Saros 141: 7 partial, 41 annular, 22 partial; 2010 and 2024 on the
 * ground); the Deltas, Nuclides and Helions are the core's; the anchor is
 * each eclipse's greatest point, a place clicked on the disc is the place
 * under it; the frame of 8 x 8 cells holds the Earth; the view shows the season (the pole in the light at the June
 * solstice); the Earth stays in its libration box; the searches find the
 * new Moon and the solstice; the map's rings are well formed.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LAND } from '../lab/moon-view/land.js';
import * as M from '../lab/moon-view/model.js';
import { cat, frc } from './helpers.js';

const E = Array.from({ length: cat.count }, (_, k) => Number(cat.instant(k)) / 1e6);
const T = (jde) => (jde - 2451545) / 36525;
const near = (actual, expected, tolerance, what) => assert.ok(Math.abs(actual - expected) <= tolerance, `${what}: ${actual} not within ${tolerance} of ${expected}`);
const unixOf = (iso) => Date.parse(iso) / 1000;

test('Meeus 47.a, 25.a, 12.a and 53.a: the Moon, the Sun, sidereal time and the libration', () => {
  const m = M.moon(T(2448724.5));
  near(m.lon, 133.162655, 1e-6, 'Moon longitude');
  near(m.lat, -3.229126, 1e-6, 'Moon latitude');
  near(m.r, 368409.7, 0.1, 'Moon distance');
  const s = M.sun(T(2448908.5));
  near(s.lon, 199.90895 - 0.00476, 2e-5, 'Sun longitude (mean equinox: Meeus less his nutation term)');
  near(s.r / M.AU, 0.99766, 1e-5, 'Sun distance');
  near(M.gmst(2446895.5), 197.693195, 1e-6, 'GMST');
  const lib = M.libration(M.moon(T(2448724.5)));
  near(lib.l, -1.206, 0.001, 'libration in longitude');
  near(lib.b, 4.194, 0.001, 'libration in latitude');
});

test('the time scale is the catalogue\'s: TT − Unix is 44.184 s at the anchor eclipse, 69.184 s from 2017', () => {
  near(M.ttMinusUnix(E[20]), 44.184, 1e-9, '1973-12-24 (SPEC 7.2: 15:01:59.816 UTC, 15:02:44 TT)');
  assert.equal(M.ttMinusUnix(E[23]), 69.184);
  assert.equal(M.ttMinusUnix(unixOf('2017-01-01T00:00:00Z') - 1), 68.184);
  near(M.ttMinusUnix(E[0]), 105, 2, 'ΔT in 1613 (NASA polynomial)');
});

test('the octal year: 8^15 υ cycles from the first eclipse, as the core places a moment', () => {
  assert.equal(M.OCTAL_PER_SAROS, 2536315031250000 / 2 ** 47);
  const first = M.octalOf(E[0], E);
  assert.deepEqual([first.year, first.phase, first.text], [0, 0, '0000']);
  const last = M.octalOf(E.at(-1), E);
  assert.equal(last.year, 1243);
  assert.equal(last.text, '3731');
  near(last.phase, 0.4905525271489, 1e-12, 'the series dies at frac(69 P(19)/2^47)');
  const now = M.octalOf(unixOf('2026-12-14T12:00:00Z'), E);
  assert.deepEqual([now.year, now.text, now.octant], [413, '3024', 3]);
  for (let k = 0; k < E.length; k += 1) {
    const o = M.octalOf(E[k], E);
    const exact = (k * M.OCTAL_PER_SAROS) % 1;
    near(o.phase, exact, 1e-9, `eclipse ${k} sits at frac(k · 18.0216…)`);
  }
  assert.equal(M.octalOf(E[0] - 1, E), null);
  assert.equal(M.octalOf(E.at(-1) + 1, E), null);
  // The core's exact position (SPEC 2.2) and the page's agree.
  for (const iso of ['1700-03-01T00:00:00Z', '1999-12-31T23:59:59Z', '2026-12-14T12:00:00Z', '2500-06-01T06:00:00Z']) {
    const t = unixOf(iso);
    const p = cat.positionAt(frc.fromUnixSeconds(t));
    const exact = Number(p.ordinal) + Number(p.num) / Number(p.den);
    near(M.positionOf(t, E), exact, 1e-9, `position at ${iso}`);
    const o = M.octalOf(t, E);
    near(M.timeOfOctal(o.year + o.phase, E), t, 1e-3, `octal round trip at ${iso}`);
  }
  // Octal quarters of 2026-27 (the owner was shown these on 2026-12-14).
  const year = now.year;
  const starts = [0, 0.25, 0.5, 0.75, 1].map((q) => new Date(M.timeOfOctal(year + q, E) * 1000).toISOString().slice(0, 16));
  assert.deepEqual(starts, ['2026-07-28T15:52', '2026-10-28T00:20', '2027-01-27T08:49', '2027-04-28T17:18', '2027-07-29T01:47']);
});

test('Deltas, Nuclides and Helions are the core\'s (levels 3, 4 and 6), counted from the first eclipse', () => {
  const first = M.nuclideOf(E[0], E);
  assert.deepEqual([first.index, first.ordinal, first.delta, first.helion, first.start, first.phase, first.clipped], [0, 1, 0, 1, E[0], 0, false]);
  for (const iso of ['1650-02-11T03:00:00Z', '2010-01-15T07:06:33Z', '2024-04-08T18:16:07Z', '2026-12-14T12:00:00Z', '2701-09-30T21:00:00Z']) {
    const t = unixOf(iso);
    const at = frc.fromUnixSeconds(t);
    const n = M.nuclideOf(t, E);
    const c = cat.cycleAt(at, 4);
    assert.equal(BigInt(n.index), c.cycle, `the Nuclide at ${iso}`);
    assert.equal(n.ordinal, Number(c.local) + 1, `its ordinal in its Delta at ${iso}`);
    near(n.start, Number(c.start) / 1e6, 1e-3, `where it starts at ${iso}`);
    near(n.end, Number(c.end) / 1e6, 1e-3, `where it ends at ${iso}`);
    assert.equal(BigInt(n.helion), cat.countAt(at, 6, 4).number, `the Helion's number at ${iso}`);
    const d = M.deltaOf(t, E);
    const cd = cat.cycleAt(at, 3);
    assert.equal(BigInt(d.index), cd.cycle, `the Delta at ${iso}`);
    assert.equal(n.delta, d.index);
    near(d.start, Number(cd.start) / 1e6, 1e-3, `where the Delta starts at ${iso}`);
    near(d.end - d.start, 210.7 * 86400, 0.1 * 86400, `a Delta is 210.7 days at ${iso}`);
    const helions = M.nuclideHelions(n.index, E);
    assert.equal(helions.length, 78);
    assert.deepEqual([helions[0].t, helions[77].t], [n.start, n.end]);
    assert.equal(helions.filter((h) => h.zeta).length, 8, '7 ζ, and the next Nuclide\'s first');
    for (const k of [1, 11, 40, 76]) {
      const h = helions[k];
      near(Number(cat.cycleAt(frc.fromUnixSeconds(Math.round(h.t) + 1), 6).start) / 1e6, h.t, 1e-3, `Helion ${k} at ${iso}`);
      assert.equal(h.number, k + 1);
    }
  }
  const last = M.nuclideOf(E.at(-1), E);
  assert.ok(last.clipped && last.end === E.at(-1), 'the last Nuclide is cut at the last eclipse');
  // The path drawn for a Nuclide runs exactly from its start to its end.
  const n = M.nuclideOf(unixOf('2026-12-14T12:00:00Z'), E);
  const trail = M.skyTrail(n.start, n.end, M.SITES.medii, 1);
  assert.deepEqual([trail[0].t, trail.at(-1).t], [n.start, n.end]);
});

test('the frame: 8 x 8 cells of 2.0625 degrees hold every libration and the whole Earth', () => {
  assert.deepEqual([M.FRAME_HALF, M.FRAME_CELLS, M.FRAME_CELL], [8.25, 8, 2.0625]);
  assert.deepEqual(M.cellOf(0.01, 0.01), { col: 3, row: 3, number: 27, text: '33', u: (8.24 / 2.0625) % 1, v: (8.24 / 2.0625) % 1 });
  assert.equal(M.cellOf(8.2, 8.2).number, 0, 'the north-east corner is cell 00');
  assert.equal(M.cellOf(-8.2, -8.2).text, '77', 'the south-west corner is cell 77');
  assert.equal(M.cellOf(-0.01, 0.01).col, 4, 'west of the centre is column 4');
  // Ten years of hourly libration stay inside the frame, and the Earth is never wider than a cell.
  const from = unixOf('2020-01-01T00:00:00Z');
  for (const q of M.librationTrail(from, from + 10 * 365.25 * 86400, 1)) {
    assert.ok(Math.abs(q.l) < 8.25 && Math.abs(q.b) < 8.25, `${q.l}, ${q.b}`);
  }
  for (const t of [E[0], E[23], E.at(-1), unixOf('2257-01-01T12:50:00Z')]) {
    const r = M.sceneAt(t).moon.r;
    assert.ok(2 * Math.asin((M.EARTH.a / (r - M.MOON_RADIUS))) * (180 / Math.PI) < M.FRAME_CELL);
  }
  const lib = M.librationAt(E[22]);
  assert.deepEqual(lib, M.libration(M.moon(M.julian(E[22]).T)));
});

test('the anchor: the greatest point of each eclipse, and a place clicked on the disc', () => {
  // 2028-01-26, annular (NASA: greatest eclipse 3.0° N, 51.3° W).
  const s2028 = M.sceneAt(E[23]).shadow;
  assert.equal(s2028.kind, 'annular');
  assert.deepEqual(s2028.greatest, { lat: s2028.ground.lat, lon: s2028.ground.lon });
  near(s2028.greatest.lat, 3.0, 0.5, 'its latitude');
  near(s2028.greatest.lon, -51.3, 1, 'its longitude');
  // A partial eclipse's greatest point lies near the limb, on the side of the shadow's axis.
  for (const k of [0, 3, 6, 50, 69]) {
    const scene = M.sceneAt(E[k]);
    const g = M.project(scene, scene.shadow.greatest.lon, scene.shadow.greatest.lat);
    assert.ok(g.z > 0 && g.z < 0.35, `eclipse ${k}: z ${g.z}`);
    const turn = Math.abs(M.norm180((Math.atan2(g.y, g.x) - Math.atan2(scene.shadow.y, scene.shadow.x)) * (180 / Math.PI)));
    assert.ok(turn < 2, `eclipse ${k}: ${turn}° off the axis's side`);
  }
  // unproject is project's inverse on the near side, and nothing off the disc.
  const scene = M.sceneAt(unixOf('2026-12-14T12:00:00Z'));
  for (const [lat, lon] of [
    [scene.subObserver.lat, scene.subObserver.lon],
    [scene.subObserver.lat + 40, scene.subObserver.lon - 30],
    [scene.subObserver.lat - 50, scene.subObserver.lon + 60],
  ]) {
    const p = M.project(scene, lon, lat);
    const back = M.unproject(scene, p.x, p.y);
    near(back.lat, lat, 1e-9, 'latitude');
    near(M.norm180(back.lon - lon), 0, 1e-9, 'longitude');
  }
  assert.equal(M.unproject(scene, 0.8, 0.7), null);
});

test('the Moon\'s shadow: Saros 141 is 7 partial, 41 annular and 22 partial; 2010 and 2024 land where they did', () => {
  const kinds = E.map((t) => M.sceneAt(t).shadow?.kind ?? 'none');
  assert.deepEqual(kinds, [...Array(7).fill('partial'), ...Array(41).fill('annular'), ...Array(22).fill('partial')]);
  const annular = M.sceneAt(E[22]).shadow; // 2010-01-15
  near(annular.gamma, 0.4002, 0.002, 'γ of 2010-01-15 (NASA 0.4002)');
  near(annular.ground.lat, 1.6, 0.5, 'its central latitude');
  near(annular.ground.lon, 69.3, 0.6, 'its central longitude');
  const total = M.sceneAt(unixOf('2024-04-08T18:16:07Z')).shadow; // NASA: greatest eclipse 25.3° N, 104.1° W
  assert.equal(total.kind, 'total');
  near(total.ground.lat, 25.3, 1, 'the 2024 umbra\'s latitude');
  near(total.ground.lon, -104.1, 1, 'the 2024 umbra\'s longitude');
  assert.ok(total.umbra < total.penumbra / 10, 'the umbra is a dot in the penumbra');
  assert.equal(M.sceneAt(unixOf('2026-12-14T12:00:00Z')).shadow, null, 'no eclipse on an ordinary day');
});

test('the view: the observatory faces the disc\'s centre, the Earth is full at new Moon, and the season shows on the poles', () => {
  const t = E[22];
  const scene = M.sceneAt(t);
  const centre = M.project(scene, scene.subObserver.lon, scene.subObserver.lat);
  near(centre.x, 0, 1e-9, 'x');
  near(centre.y, 0, 1e-9, 'y');
  near(centre.z, 1, 1e-9, 'z');
  near(scene.pole.z, Math.sin((scene.subObserver.lat * Math.PI) / 180), 1e-9, 'the pole tips towards the observer by its latitude');
  assert.ok(scene.lit > 0.999, 'Full Earth at a solar eclipse');
  assert.ok(M.sceneAt(M.nextElongation(t, 180)).lit < 0.001, 'New Earth at full Moon');
  // June solstice 2026: the Sun is over the Tropic of Cancer and the north pole is in daylight.
  const june = M.nextSolarLongitude(unixOf('2026-05-01T00:00:00Z'), 90);
  near(june, unixOf('2026-06-21T08:24:00Z'), 15 * 60, 'the June solstice');
  const summer = M.sceneAt(june);
  near(summer.sun.dec, M.obliquity(summer.T), 0.01, 'the Sun over the tropic');
  assert.ok(summer.sun.dir[2] > 0.39, 'the north pole is lit');
  near(M.sceneAt(M.nextSolarLongitude(june, 180)).sun.dec, 0, 0.01, 'the Sun over the equator at the September equinox');
});

test('the Earth stays in its box, and Full Earth comes at new Moon', () => {
  const box = M.librationRange(unixOf('2026-12-14T00:00:00Z'), M.SITES.medii, { stepDays: 1 });
  for (const [v, lo, hi] of [
    [box.lMin, -8.4, -7],
    [box.lMax, 7, 8.4],
    [box.bMin, -7.1, -6.4],
    [box.bMax, 6.4, 7.1],
  ]) {
    assert.ok(v > lo && v < hi, `libration extreme ${v}`);
  }
  near(M.nextElongation(unixOf('2026-12-14T12:00:00Z'), 0), unixOf('2027-01-07T20:24:00Z'), 5 * 60, 'the new Moon of 2027-01-07');
  near(M.nextElongation(unixOf('2026-12-14T12:00:00Z'), 0, -1), unixOf('2026-12-09T00:52:00Z'), 5 * 60, 'the new Moon of 2026-12-09');
});

test('horizons: the south pole and the east limb have one across the box, the centre of the near side none', () => {
  const box = { lMin: -8, lMax: 8, bMin: -7, bMax: 7 };
  assert.equal(M.horizonOnChart(M.SITES.medii, box).length, 0);
  assert.ok(M.horizonOnChart(M.SITES.shackleton, box).length > 0);
  assert.ok(M.horizonOnChart(M.SITES.smythii, box).length > 0);
  assert.ok(M.aboveHorizon(M.SITES.shackleton, 0, -3));
  assert.ok(!M.aboveHorizon(M.SITES.shackleton, 0, 3));
  assert.ok(M.aboveHorizon(M.SITES.smythii, 5, 0));
  assert.ok(!M.aboveHorizon(M.SITES.smythii, -6, 0));
});

test('the map: every ring is a polygon of real coordinates, and a hidden one draws nothing', () => {
  for (const { name, ring } of LAND) {
    assert.ok(ring.length >= 4, name);
    for (const [lon, lat] of ring) assert.ok(lat >= -90 && lat <= 90 && lon >= -180 && lon <= 200, `${name}: ${lon}, ${lat}`);
  }
  const scene = M.sceneAt(E[22]); // the observatory faces 20.8° S, 75.6° E (the Indian Ocean)
  const ring = (name) => LAND.find((l) => l.name === name).ring;
  assert.equal(M.landOutline(scene, ring('Hispaniola')), null, 'the Caribbean is on the far side');
  assert.ok(M.landOutline(scene, ring('Madagascar')).every((p) => p.z > 0), 'Madagascar faces the Moon');
});
