/**
 * The SEQUENCE (the Helion names), without a browser: what the screen READS
 * (screens/sequence/sequence-reading.js), the circle without ends it turns
 * round (entryIndex, nearestPlace) and the hit tests of its spine and dial
 * (screens/sequence/sequence-ink.js), held against the core.
 *
 * Literals are SPEC's vector A (2026-10-08T12:00:00Z, the stamp
 * "α#6 β#4 γ#4 δ#2 ε#7 34η 29ι 8λ 8ν"): the 34th Helion of its Nuclide,
 * Jesse (SPEC 15.7), the first of the fourth ζ; and the iOS app's SEQUENCE
 * pictures (ios/docs/screens/sequence-*.png), which print the same rows. The
 * names are the core's; what they mean and the name the circle closes on are
 * the shim's (model/shim-helion-meaning.js), asked here, never copied.
 */
process.env.TZ = 'UTC'; // Earth-mode readings use the platform's zone: fix it before any Date is made

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Unit } from '../public/lib/fractonica.js';
import { createFrame } from '../public/app/model/frame.js';
import { CLOSING_MEANING, CLOSING_NAME, helionMeaning } from '../public/app/model/shim-helion-meaning.js';
import { dialIndexAt, spineIndexAt, spineY } from '../public/app/screens/sequence/sequence-ink.js';
import { describeEntry, entryIndex, nearestPlace, readSequence } from '../public/app/screens/sequence/sequence-reading.js';
import { A, B, C, cat, frc, makeRandom } from './helpers.js';

/** Anything an Earth clock, calendar or SI unit would leave in a text. */
const EARTH_TEXT = /⊕|\b(UTC|GMT|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|MON|TUE|WED|THU|FRI|SAT|SUN|min|Hz|nm|km)\b|\d{1,2}:\d{2}|\b\d+(\.\d+)? ?(s|h|d|m|y)\b|%|20\d\d/;
const NUCLIDE = frc.unitLevel(Unit.NUCLIDE);
const HELION = frc.unitLevel(Unit.HELION);
const read = (t, mode = 'pure') => readSequence(createFrame(frc, cat, t), mode);

/** Every string reachable inside a value. */
function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => strings(item, out));
  return out;
}

/** Instants spread over the catalogue, the same every run. */
function instants(count) {
  const random = makeRandom();
  return Array.from({ length: count }, () => random.between(cat.first, cat.last));
}

/* ------------------------------------------------------------------ reading */

test('the SEQUENCE reads vector A: the 77 Helions of its Nuclide, Adam to YHWH, Jesse running', () => {
  const reading = read(A);
  assert.equal(reading.nuclide, cat.cycleAt(A, NUCLIDE).cycle);
  assert.equal(reading.entries.length, 77);
  assert.equal(reading.running, 33);
  assert.deepEqual([reading.title, reading.subtitle, reading.group, reading.unit], ['Helion names', 'Adam to YHWH  ·  Luke 3.23–38', 'ζ', 'Helion']);

  // the rows as the iOS pictures print them: term, name, what it means, its place in its ζ
  const row = (index) => {
    const e = reading.entries[index];
    return [e.term, e.shown, e.meaning, e.place, e.groupPlace, e.opensGroup, e.closing];
  };
  assert.deepEqual(row(0), ['1η', 'Adam', 'man, of the ground', '1 of 11', '1 of 7', true, false]);
  assert.deepEqual(row(10), ['11η', 'Shem', 'name, renown', '11 of 11', '1 of 7', false, false]);
  assert.deepEqual(row(11), ['12η', 'Arphaxad', 'healer', '1 of 11', '2 of 7', true, false]);
  assert.deepEqual(row(28), ['29η', 'Amminadab', 'my kinsman is noble', '7 of 11', '3 of 7', false, false]);
  assert.deepEqual(row(33), ['34η', 'Jesse', 'gift', '1 of 11', '4 of 7', true, false]);
  // the last closes the circle: shown as YHWH, "he who is", though the core names it Jesus
  assert.deepEqual(row(76), ['77η', 'YHWH', 'he who is', '11 of 11', '7 of 7', false, true]);
  assert.equal(reading.entries[76].name, frc.formatHelionName(77));
  assert.equal(describeEntry(reading, 33, false), '34η, Jesse, gift, Helion 1 of 11, ζ 4 of 7, now');
  assert.equal(describeEntry(reading, 76, false), '77η, YHWH, he who is, Helion 11 of 11, ζ 7 of 7');
  assert.equal(describeEntry(reading, 77, false), '', 'no entry, no words');
  assert.equal(Object.isFrozen(reading) && Object.isFrozen(reading.entries) && Object.isFrozen(reading.entries[0]), true);
});

test('every entry is the core\'s: its number, term and name from its date, the meaning and the closing name from the shim', () => {
  const reading = read(A);
  reading.entries.forEach((entry, index) => {
    assert.equal(entry.number, index + 1);
    assert.equal(entry.term, `${index + 1}η`);
    assert.equal(entry.name, frc.formatHelionName(entry.number));
    const closing = index === 76;
    assert.equal(entry.closing, closing);
    assert.equal(entry.shown, closing ? CLOSING_NAME : entry.name);
    assert.equal(entry.meaning, closing ? CLOSING_MEANING : helionMeaning(entry.number));
    assert.ok(entry.meaning.length > 0, `${entry.term} has a meaning`);
    // seven ζ of eleven, the first of each opens it
    assert.deepEqual([entry.group, entry.local, entry.siblings, entry.opensGroup], [Math.floor(index / 11), index % 11, 11, index % 11 === 0]);
    assert.equal(entry.place, `${(index % 11) + 1} of 11`);
    assert.equal(entry.groupPlace, `${Math.floor(index / 11) + 1} of 7`);
    assert.equal(entry.earth, null, 'PURE mode: no Earth text');
  });
});

test('when each name runs next: the running one and those after it in this Nuclide, those before it in the next', () => {
  const reading = read(A);
  const helion = cat.cycleAt(A, HELION);
  const running = reading.entries[33];
  assert.deepEqual([running.start, running.end], [helion.start, helion.end]);
  // from the running Helion on, the core's Helions one after another, ending with the Nuclide
  for (let index = 33; index < 77; index++) {
    const cycle = cat.cycleByIndex(HELION, helion.cycle + BigInt(index - 33));
    assert.deepEqual([reading.entries[index].start, reading.entries[index].end], [cycle.start, cycle.end], `${index + 1}η`);
  }
  assert.equal(reading.entries[76].end, cat.cycleAt(A, NUCLIDE).end);
  // the names before it: in the next Nuclide, so the times go forward round the circle from the running one
  const next = cat.cycleByIndex(NUCLIDE, reading.nuclide + 1n);
  assert.equal(reading.entries[0].start, next.start);
  assert.equal(reading.entries[0].start, reading.entries[76].end);
  for (let index = 0; index < 33; index++) assert.ok(reading.entries[index].start > reading.entries[76].start, `${index + 1}η runs after 77η`);
  for (let index = 1; index < 77; index++) {
    if (index === 33) continue; // where the circle comes round to now
    assert.equal(reading.entries[index].start, reading.entries[index - 1].end, `${index + 1}η follows ${index}η`);
  }
});

test('EARTH mode adds, for every name, when it runs next (zone UTC here), and says it is Earth\'s', () => {
  const reading = read(A, 'earth');
  const earth = (index) => reading.entries[index].earth;
  assert.deepEqual(earth(33), { start: '8 OCT 07:53', span: '8 OCT 07:53 – 12:56' });
  assert.deepEqual(earth(34), { start: '8 OCT 12:56', span: '8 OCT 12:56 – 17:59' });
  assert.deepEqual(earth(28), { start: '23 OCT 11:39', span: '23 OCT 11:39 – 16:42' });
  assert.deepEqual(earth(76), { start: '17 OCT 09:08', span: '17 OCT 09:08 – 14:11' });
  assert.deepEqual(earth(0), { start: '17 OCT 14:11', span: '17 OCT 14:11 – 19:14' });
  assert.equal(describeEntry(reading, 33, true), '34η, Jesse, gift, Helion 1 of 11, ζ 4 of 7, now, Earth 8 OCT 07:53 – 12:56');
  assert.equal(describeEntry(reading, 33, false), '34η, Jesse, gift, Helion 1 of 11, ζ 4 of 7, now', 'asked without Earth, the words stay pure');
  // the rest of the reading is the PURE one
  const pure = read(A);
  assert.deepEqual(reading.entries.map(({ earth: _, ...rest }) => rest), pure.entries.map(({ earth: _, ...rest }) => rest));
});

test('PURE mode: nothing the SEQUENCE says holds an Earth unit, anywhere in the catalogue', () => {
  for (const t of [A, B, C, cat.first, cat.last - 1n, cat.first - 1n, cat.last + 1n, ...instants(12)]) {
    const reading = read(t);
    const said = [...strings(reading), ...reading.entries.map((_, index) => describeEntry(reading, index, false))];
    for (const text of said) assert.doesNotMatch(text, EARTH_TEXT, `pure text "${text}" at ${t}`);
    assert.equal(reading.entries.every((entry) => entry.earth === null), true);
  }
});

test('every Nuclide lists the same 77 names; the running one is the Helion of the moment', () => {
  for (const t of [B, C, ...instants(6)]) {
    const reading = read(t);
    assert.equal(reading.entries.length, 77);
    assert.deepEqual(reading.entries.map((entry) => entry.shown), read(A).entries.map((entry) => entry.shown));
    const date = cat.dateAt(t);
    assert.equal(reading.entries[reading.running].number, date.eta, `at ${t}`);
    assert.equal(reading.entries[reading.running].term, frc.formatDateTerm(date, Unit.HELION));
  }
});

test('the ends of the catalogue: the first Nuclide, the last one cut short, and outside', () => {
  // the first instant: Adam runs in the first Nuclide
  const first = read(cat.first);
  assert.deepEqual([first.nuclide, first.running, first.entries.length], [0n, 0, 77]);
  // the last Nuclide is cut short by the catalogue's end: the one before it is listed, the running name found in it
  const last = cat.cycleByIndex(NUCLIDE, cat.cycleCount(NUCLIDE) - 1n);
  assert.equal(last.clipped, true);
  const end = read(cat.last - 1n);
  assert.equal(end.nuclide, last.cycle - 1n);
  assert.equal(end.entries.length, 77);
  assert.equal(end.entries[end.running].number, cat.dateAt(cat.last - 1n).eta);
  // outside: the same names, nothing running
  for (const t of [cat.first - 1n, cat.last + 1n, frc.fromUnixSeconds(32503680000)]) {
    const outside = read(t);
    assert.equal(outside.running, null, `at ${t}`);
    assert.equal(outside.entries.length, 77);
    assert.deepEqual([outside.entries[0].shown, outside.entries[76].shown], ['Adam', CLOSING_NAME]);
    assert.equal(outside.entries.map((_, index) => describeEntry(outside, index, false)).some((words) => words.endsWith(', now')), false);
  }
});

/* ---------------------------------------------------------------- the circle */

test('the circle has no ends: a place counted without end is an entry, and the wheel goes the short way', () => {
  assert.deepEqual([entryIndex(77, 0), entryIndex(77, 76), entryIndex(77, 77), entryIndex(77, -1), entryIndex(77, 159), entryIndex(0, 5)], [0, 76, 0, 76, 5, 0]);
  // from 77η onwards to 1η is one step forward, not 76 back
  assert.equal(nearestPlace(77, 0, 76), 77);
  assert.equal(nearestPlace(77, 0, 76.4), 77);
  assert.equal(nearestPlace(77, 76, 0.2), -1);
  assert.deepEqual([nearestPlace(77, 33, 33), nearestPlace(77, 10, 80), nearestPlace(77, 40, 2), nearestPlace(77, 41, 2)], [33, 87, 40, -36]);
  // fractional (the dial's direction): kept fractional, still the short way
  assert.equal(nearestPlace(77, 76.5, 0.3), -0.5);
});

test('the spine: entry by height, the first at the top and the last at the bottom, kept on it', () => {
  const spine = { top: 10, bottom: 770, count: 77 };
  assert.equal(spineIndexAt(spine, 10), 0);
  assert.equal(spineIndexAt(spine, 770), 76);
  assert.deepEqual([spineIndexAt(spine, -40), spineIndexAt(spine, 900)], [0, 76]);
  for (const index of [0, 11, 33, 38.5, 76]) assert.ok(Math.abs(spineIndexAt(spine, spineY(spine, index)) - index) < 1e-9, `entry ${index}`);
});

test('the dial: the entry in the direction of a point, with the seam between the last and the first at the top', () => {
  const dial = { cx: 300, cy: 200, count: 77 };
  const towards = (dx, dy) => dialIndexAt(dial, dial.cx + dx, dial.cy + dy);
  assert.ok(Math.abs(towards(0, 100) - 38) < 1e-9, '6 o\'clock: the 39th, half way round');
  assert.ok(Math.abs(towards(100, 0) - 18.75) < 1e-9, '3 o\'clock');
  assert.ok(Math.abs(towards(-100, 0) - 57.25) < 1e-9, '9 o\'clock');
  // either side of the seam at 12 o'clock: just before it the last entry, just after it the first
  assert.equal(Math.round(towards(-1, -100)), 76);
  assert.equal(Math.round(towards(1, -100)) % 77, 0);
  // the reach of the pointer does not matter, only its direction
  assert.ok(Math.abs(towards(10, 0) - towards(400, 0)) < 1e-9);
});
