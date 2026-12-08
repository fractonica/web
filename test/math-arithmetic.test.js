/**
 * Arithmetic of wave digits as the MATH screen's calculator has it (app/screens/math/math-arithmetic.js over the
 * core's frc_wave_*, SPEC §17, through the wasm), without a browser: the phase map against the glyph shim's states,
 * the boundary reflection, the cases of the owner's guide (with the three it gets wrong by its own phase map, as
 * the phase map has them), and every pair of digits of one stroke and of two computed on amplitudes and dots and as
 * phase arithmetic, which must agree.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { quinaryState, quinaryStateCount } from '../public/app/model/shim-quinary-glyph.js';
import { OPERATIONS, extremeOf, waveArithmetic } from '../public/app/screens/math/math-arithmetic.js';
import { frc } from './helpers.js';

const { OPERATE, add, interfere, negate, pair, parseWave, phaseOf, reflect, scale, signedPhase, subtract, walkOf, wave, waveAt, waveText } = waveArithmetic(frc);

const M = 12;
const mod = (n, m) => ((n % m) + m) % m;
/** The guide's notation: "9^" is the falling 9. */
const w = (text, m = M) => {
  const read = parseWave(text, m);
  assert.ok(read.ok, text);
  return read.wave;
};
const every = (m) => Array.from({ length: 4 * m }, (_, phase) => waveAt(phase, m));

test('a wave digit is a phase: 4M of them, the same states as the glyph, the extremes never dotted', () => {
  for (const strokes of [1, 2]) {
    const m = extremeOf(strokes);
    assert.equal(4 * m, quinaryStateCount(strokes));
    for (let phase = 0; phase < 4 * m; phase++) {
      const digit = waveAt(phase, m);
      const state = quinaryState(phase, strokes);
      assert.deepEqual([digit.x, digit.sigma === -1], [state.value, state.dotted], `${strokes} stroke(s), phase ${phase}`);
      assert.equal(phaseOf(digit, m), phase);
      assert.deepEqual(wave(digit.x, digit.sigma, m), digit);
      if (Math.abs(digit.x) === m) assert.equal(digit.sigma, 1);
    }
  }
  // the guide's map: rising x -> x mod 4M, falling x -> (2M - x) mod 4M
  assert.equal(phaseOf(w('-7'), M), 41);
  assert.equal(phaseOf(w('9^'), M), 15);
  assert.equal(phaseOf(w('-9^'), M), 33);
  assert.equal(phaseOf(w('0^'), M), 24);
  assert.equal(phaseOf(w('-12'), M), 36);
  // a dotted extreme is the extreme
  assert.deepEqual(wave(12, -1, M), { x: 12, sigma: 1 });
  assert.deepEqual([signedPhase(24, M), signedPhase(25, M), signedPhase(47, M), signedPhase(-1, M)], [24, -23, -1, -1]);
});

test('the boundary reflection: within, onto an extreme, over the peak, under the valley', () => {
  assert.deepEqual(reflect(11, -1, M), { x: 11, sigma: -1, bounce: null });
  assert.deepEqual(reflect(12, -1, M), { x: 12, sigma: 1, bounce: 'touch' });
  assert.deepEqual(reflect(-12, -1, M), { x: -12, sigma: 1, bounce: 'touch' });
  assert.deepEqual(reflect(15, 1, M), { x: 9, sigma: -1, bounce: 'crest' });
  assert.deepEqual(reflect(15, -1, M), { x: 9, sigma: 1, bounce: 'crest' });
  assert.deepEqual(reflect(-15, 1, M), { x: -9, sigma: -1, bounce: 'trough' });
  assert.deepEqual(reflect(24, 1, M), { x: 0, sigma: -1, bounce: 'crest' });
  assert.deepEqual(reflect(-24, 1, M), { x: 0, sigma: -1, bounce: 'trough' });
  assert.throws(() => reflect(25, 1, M), { status: 'FRC_ERR_ARG', call: 'frc_wave_reflect' });
});

test("the guide's cases for two strokes (M 12, 48 phases)", () => {
  const sum = (a, b) => add(w(a), w(b), M);
  // 1. peak bounce
  assert.deepEqual(sum('10', '5'), { rule: 1, y: 15, sigmaRaw: 1, out: w('9^'), bounce: 'crest' });
  // 2. dot annihilation
  assert.deepEqual(sum('4^', '3^'), { rule: 3, y: -7, sigmaRaw: 1, out: w('-7'), bounce: null });
  // 3. dot annihilation with a bounce
  assert.deepEqual(sum('8^', '7^'), { rule: 3, y: -15, sigmaRaw: 1, out: w('-9^'), bounce: 'trough' });
  // 4. rising + falling: y = b - a, dotted
  assert.deepEqual(sum('3', '5^'), { rule: 2, y: 2, sigmaRaw: -1, out: w('2^'), bounce: null });
  assert.deepEqual(sum('5^', '3'), sum('3', '5^'));
  // 5. rising + falling with a bounce
  assert.deepEqual(sum('10', '-5^'), { rule: 2, y: -15, sigmaRaw: -1, out: w('-9'), bounce: 'trough' });
  // 6. an extreme comes out undotted
  assert.deepEqual(sum('7', '5').out, w('12'));
  assert.equal(sum('7', '5').bounce, 'touch');
  // ... and the guide's second example: the falling 7 and the falling -5 make -2 (phases 17 + 29 = 46); -12 is
  // what the falling 7 and the falling 5 make (17 + 19 = 36)
  assert.deepEqual(sum('7^', '-5^').out, w('-2'));
  assert.deepEqual(sum('7^', '5^').out, w('-12'));
  // 7. inverse cancellation, for every digit, -12 included: its inverse is +12 (phase 36 -> 12), and -12 doubled
  // is the dotted 0 (36 + 36 = 72 = 24 mod 48), not 0
  for (const digit of every(M)) assert.deepEqual(add(digit, negate(digit, M), M).out, w('0'), waveText(digit, M));
  assert.deepEqual(negate(w('-12'), M), w('12'));
  assert.deepEqual(sum('-12', '-12').out, w('0^'));
  // negation mirrors the strokes and keeps the dot
  assert.deepEqual(negate(w('9^'), M), w('-9^'));
});

test('every pair, one stroke and two: computed on amplitudes and dots, it is the phase arithmetic it names', () => {
  for (const strokes of [1, 2]) {
    const m = extremeOf(strokes);
    const T = 4 * m;
    for (const a of every(m)) {
      const pa = phaseOf(a, m);
      assert.equal(phaseOf(negate(a, m), m), mod(-pa, T));
      for (const b of every(m)) {
        const pb = phaseOf(b, m);
        const label = `${strokes} stroke(s): ${waveText(a, m)} and ${waveText(b, m)}`;
        const sum = add(a, b, m);
        assert.equal(phaseOf(sum.out, m), mod(pa + pb, T), `${label}: add`);
        // the three rules as the guide writes them, one by one, are the one formula
        const rule = a.sigma === 1 && b.sigma === 1 ? [a.x + b.x, 1] : a.sigma === -1 && b.sigma === -1 ? [-(a.x + b.x), 1] : [(a.sigma === -1 ? a.x : b.x) - (a.sigma === 1 ? a.x : b.x), -1];
        assert.deepEqual([sum.y, sum.sigmaRaw], [rule[0] || 0, rule[1]], `${label}: the rule`);
        assert.equal(phaseOf(subtract(a, b, m).out, m), mod(pa - pb, T), `${label}: subtract`);
        assert.equal(phaseOf(scale(a, b, m).out, m), mod(pa * pb, T), `${label}: scale`);
        const both = pair(a, b, m);
        assert.equal(phaseOf(both.beat, m), mod(pa - pb, T));
        assert.equal(phaseOf(both.carrier, m), mod(pa + pb, T));
        // back from the pair: each wave is one of two, half a wave apart
        assert.ok(both.back[0].some((c) => phaseOf(c, m) === pa), `${label}: W1 back`);
        assert.ok(both.back[1].some((c) => phaseOf(c, m) === pb), `${label}: W2 back`);
        for (const [one, other] of both.back) assert.equal(mod(phaseOf(other, m) - phaseOf(one, m), T), 2 * m);
      }
    }
  }
});

test('interference: displacements add, the dot follows the net velocity, one digit reflects, two carry', () => {
  // 10 and 5, both rising: S 15, velocities 2 and 7, rising; in one digit 15 bounces to the falling 9... the dot
  // flipped by the bounce of a rising sum
  let met = interfere(w('10'), w('5'), M);
  assert.deepEqual([met.S, met.v, met.V, met.sigma], [15, [2, 7], 9, 1]);
  assert.deepEqual([met.out, met.bounce], [w('9^'), 'crest']);
  assert.deepEqual(met.carry, { c: 1, low: w('-10'), base: 25 });
  // 3 rising, 5 falling: S 8; velocities 9 and -7, net 2, rising: 8 with no dot (phase addition gives the falling 2)
  met = interfere(w('3'), w('5^'), M);
  assert.deepEqual([met.S, met.V, met.out, met.carry.c], [8, 2, w('8'), 0]);
  assert.deepEqual(add(w('3'), w('5^'), M).out, w('2^'));
  // net velocity 0 keeps the first wave's dot
  met = interfere(w('4^'), w('4'), M);
  assert.deepEqual([met.S, met.V, met.out], [8, 0, w('8^')]);
  // at the extremes nothing moves: the extremes take no dot, a carry of -1 below -12
  met = interfere(w('-12'), w('-12'), M);
  assert.deepEqual([met.S, met.v, met.out, met.carry], [-24, [0, 0], w('0^'), { c: -1, low: w('1'), base: 25 }]);
  for (const strokes of [1, 2]) {
    const m = extremeOf(strokes);
    for (const a of every(m))
      for (const b of every(m)) {
        const both = interfere(a, b, m);
        assert.equal(both.carry.c * both.carry.base + both.carry.low.x, a.x + b.x);
        assert.ok(Math.abs(both.carry.low.x) <= m);
        assert.deepEqual(both.out, wave(reflect(a.x + b.x, both.sigma, m).x, reflect(a.x + b.x, both.sigma, m).sigma, m));
      }
  }
});

test('scale: the phase of W1 taken the signed phase of W2 times', () => {
  assert.deepEqual(scale(w('10'), w('5'), M), { factors: [10, 5], product: 50, phase: 2, out: w('2') });
  // the falling 9 is phase 15; -1 is phase 47, signed -1
  assert.deepEqual(scale(w('9^'), w('-1'), M), { factors: [15, -1], product: -15, phase: 33, out: w('-9^') });
  assert.deepEqual(scale(w('7'), w('0'), M).out, w('0'));
  assert.deepEqual(scale(w('7'), w('1'), M).out, w('7'));
});

test('a wave digit is read as written: a sign, digits, a dot after them; nothing past the extremes', () => {
  assert.deepEqual(parseWave('9^', M), { ok: true, wave: { x: 9, sigma: -1 }, plain: false });
  assert.deepEqual(parseWave(' −9 . ', M), { ok: true, wave: { x: -9, sigma: -1 }, plain: false });
  assert.deepEqual(parseWave('9̇', M), { ok: true, wave: { x: 9, sigma: -1 }, plain: false });
  assert.deepEqual(parseWave('+3', M), { ok: true, wave: { x: 3, sigma: 1 }, plain: false });
  assert.deepEqual(parseWave('-0^', M), { ok: true, wave: { x: 0, sigma: -1 }, plain: false });
  assert.deepEqual(parseWave('12^', M), { ok: true, wave: { x: 12, sigma: 1 }, plain: true });
  assert.deepEqual(parseWave('', M), { ok: false, why: 'empty' });
  assert.deepEqual(parseWave('1.5', M), { ok: false, why: 'form' });
  assert.deepEqual(parseWave('9^^', M), { ok: false, why: 'form' });
  assert.deepEqual(parseWave('13', M), { ok: false, why: 'range' });
  assert.deepEqual(parseWave('3', 2), { ok: false, why: 'range' });
  assert.deepEqual([waveText(w('-9^'), M), waveText(w('4'), M), waveText(w('0^'), M)], ['-9^', '4', '0^']);
  assert.deepEqual(OPERATIONS, Object.keys(OPERATE));
});

test('the walk the calculator plays ends on the result, stays on the wave drawn, a state at a time where it walks', () => {
  const ends = {
    add: (a, b, m) => [add(a, b, m).out],
    subtract: (a, b, m) => [subtract(a, b, m).out],
    pair: (a, b, m) => [pair(a, b, m).beat, pair(a, b, m).carrier],
    scale: (a, b, m) => [scale(a, b, m).out],
    interfere: (a, b, m) => [interfere(a, b, m).out],
  };
  for (const strokes of [1, 2]) {
    const m = extremeOf(strokes);
    for (const a of every(m))
      for (const b of every(m))
        for (const op of OPERATIONS) {
          const label = `${op} ${waveText(a, m)} ${waveText(b, m)}, ${strokes} stroke(s)`;
          const { frames, trail, hops } = walkOf(op, a, b, m);
          const last = frames[frames.length - 1];
          assert.deepEqual(last.map((u) => waveAt(u, m)), ends[op](a, b, m), label);
          for (const places of frames) for (const u of places) assert.ok(u >= -2 * m && u <= 6 * m, `${label}: ${u} off the wave`);
          if (trail) {
            for (let k = 1; k < frames.length; k++) for (let i = 0; i < last.length; i++) assert.ok(Math.abs(frames[k][i] - frames[k - 1][i]) <= 1, `${label}: a step of one`);
            assert.equal(frames[0][0], phaseOf(a, m));
          }
          if (hops) assert.equal(frames.length, Math.abs(signedPhase(phaseOf(b, m), m)) + 1);
        }
  }
  // 10 (+) 5: from phase 10 five states on, over the peak at 12
  assert.deepEqual(walkOf('add', w('10'), w('5'), M).frames, [[10], [11], [12], [13], [14], [15]]);
  // 10 (-) 5: B turned to -5 (phase 43), then five states back
  const minus = walkOf('subtract', w('10'), w('5'), M);
  assert.deepEqual([minus.b, minus.frames.map(([u]) => u)], [[5, 43], [10, 9, 8, 7, 6, 5]]);
  // interference of 10 and 5: up to 12, then down to 9, falling (the dot): the net velocity rises, the bounce flips it
  assert.deepEqual(walkOf('interfere', w('10'), w('5'), M).frames.map(([u]) => waveText(waveAt(u, M), M)), ['10', '11', '12', '11^', '10^', '9^']);
  assert.deepEqual(walkOf('interfere', w('3'), w('5^'), M).frames.map(([u]) => waveText(waveAt(u, M), M)), ['3', '4', '5', '6', '7', '8']);
});
