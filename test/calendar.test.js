/**
 * The CALENDAR (a Nuclide cut into Tetrads), without a browser: what the screen READS
 * (screens/calendar/calendar-reading.js) and the solar phase of a Tetrad's start (model/shim-day-phase.js), held
 * against the core.
 *
 * A Tetrad is the core's solar sync (SPEC 7.1: 19 Helions, anchor A = 20), its Pentads the core's (SPEC 7.5:
 * 5 5 5 4). Literals are SPEC's vector A (2026-10-08T12:00:00Z, "α#6 β#4 γ#4 δ#2 ε#7 34η 29ι 8λ 8ν": Jesse, the
 * 2nd Helion of Pentad II of sync 4820) and what the core said for its Nuclide on 2026-12-09 (zone UTC): ε#7,
 * whose Tetrads begin at Lamech (9η), Admin (28η), Jorim (47η) and Esli (66η), at 01:34 UTC (state 3 of 48).
 * Tests may do arithmetic; the client may not.
 */
process.env.TZ = 'UTC'; // the solar phase and Earth-mode readings use the platform's zone: fix it before any Date is made

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { CivilForm, Unit } from '../public/lib/fractonica.js';
import { createFrame, outOfCatalogueText } from '../public/app/model/frame.js';
import { dayPhaseState } from '../public/app/model/shim-day-phase.js';
import { END_NAME, describeHelion, describeTetrad, readCalendar } from '../public/app/screens/calendar/calendar-reading.js';
import { A, cat, frc, makeRandom } from './helpers.js';

/** Anything an Earth clock, calendar or SI unit would leave in a text. */
const EARTH_TEXT = /⊕|\b(UTC|GMT|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|MON|TUE|WED|THU|FRI|SAT|SUN|min|Hz|nm|km)\b|\d{1,2}:\d{2}|\b\d+(\.\d+)? ?(s|h|d|m|y)\b|%|20\d\d|\bdays?\b/i;
const NUCLIDE = frc.unitLevel(Unit.NUCLIDE);
const HELION = frc.unitLevel(Unit.HELION);
const OUTSIDE = outOfCatalogueText(frc, cat);
const read = (t, mode = 'pure') => readCalendar(createFrame(frc, cat, t), mode, OUTSIDE);
const helionsOf = (reading) => reading.tetrads.flatMap((tetrad) => tetrad.pentads.flatMap((pentad) => pentad.helions));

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

/* ------------------------------------------------------------------ the solar phase */

test('the solar phase: the local civil day in 48 states, 00:00 is 0 and 23:59 is 47', () => {
  const at = (hour, minute, second = 0) => frc.timeFromCivil({ year: 2026, month: 10, day: 8, hour, minute, second, microsecond: 0, weekday: 0 }, 0);
  assert.equal(dayPhaseState(frc, at(0, 0)), 0);
  assert.equal(dayPhaseState(frc, at(0, 29, 59)), 0);
  assert.equal(dayPhaseState(frc, at(0, 30)), 1);
  assert.equal(dayPhaseState(frc, at(1, 34)), 3);
  assert.equal(dayPhaseState(frc, at(12, 0)), 24);
  assert.equal(dayPhaseState(frc, at(23, 59, 59)), 47);
  // every half hour of a day is one state on
  for (let half = 0; half < 48; half++) assert.equal(dayPhaseState(frc, at(Math.floor(half / 2), (half % 2) * 30)), half);
});

/* ------------------------------------------------------------------ vector A */

test('the CALENDAR reads vector A: ε#7, Lamech – Methuselah, four Tetrads begin in it and one runs in', () => {
  const reading = read(A);
  assert.equal(END_NAME, 'next', 'a Tetrad is named by the Helion it starts with and the one it ends at (the owner: "Terah – Melea")');
  assert.deepEqual([reading.nuclide.term, reading.nuclide.place, reading.nuclide.name, reading.nuclide.tetrads], ['ε#7', '7 of 13', 'Lamech – Methuselah', 4]);
  assert.equal(reading.nuclide.cycle, cat.cycleAt(A, NUCLIDE).cycle);
  assert.equal(reading.subtitle, 'tetrads of 19η  ·  5η 5η 5η 4η');
  assert.equal(reading.note, '4 tetrads begin in it  ·  4 819 – 4 822');
  assert.deepEqual(
    reading.tetrads.map((tetrad) => [tetrad.number, tetrad.owned, tetrad.name, tetrad.phase, tetrad.from]),
    [
      ['4 818', false, 'Nahum – Lamech', 3, 'ε#6'],
      ['4 819', true, 'Lamech – Admin', 3, 'ε#7'],
      ['4 820', true, 'Admin – Jorim', 3, 'ε#7'],
      ['4 821', true, 'Jorim – Esli', 3, 'ε#7'],
      ['4 822', true, 'Esli – Methuselah', 3, 'ε#7'],
    ],
  );
  // the running Helion: Jesse, the 2nd of Pentad II of the Tetrad that is sync 4820 (SPEC 7.5)
  assert.deepEqual(reading.running, { tetrad: 2, pentad: 1, helion: 1 });
  const jesse = reading.tetrads[2].pentads[1].helions[1];
  assert.deepEqual([jesse.term, jesse.name, jesse.meaning, jesse.running, jesse.inside], ['34η', 'Jesse', 'gift', true, true]);
  assert.equal(cat.syncAt(A).sync, reading.tetrads[2].sync);
  assert.equal(describeHelion(jesse, false), '34η, Jesse, gift, now');
  assert.equal(describeTetrad(reading, reading.tetrads[0], false), 'Tetrad 4 818, Nahum – Lamech, solar phase 3 of 48, from ε#6');
  // the Pentads' marks and their running vertex, as NOW draws them
  assert.deepEqual(reading.tetrads[2].pentads.map((p) => [p.mark, p.name, p.numeral, p.count, p.lit]), [
    ['⬠I', 'Pentad I', 'I', 5, 0],
    ['⬠II', 'Pentad II', 'II', 5, 2],
    ['⬠III', 'Pentad III', 'III', 5, 0],
    ['◻', 'Hypopentad', '', 4, 0],
  ]);
  // the Delta's thirteen Nuclides by name: each one's last name is the next one's first
  assert.deepEqual([reading.delta.term, reading.delta.place], ['δ#2', '2 of 5']);
  assert.deepEqual(
    reading.delta.nuclides.map((n) => n.name),
    ['Eber – Shelah', 'Shelah – Cainan II', 'Cainan II – Arphaxad', 'Arphaxad – Shem', 'Shem – Noah', 'Noah – Lamech', 'Lamech – Methuselah', 'Methuselah – Enoch', 'Enoch – Jared', 'Jared – Mahalaleel', 'Mahalaleel – Cainan I', 'Cainan I – Enos', 'Enos – Seth'],
  );
  assert.deepEqual(reading.delta.nuclides.map((n) => n.current), reading.delta.nuclides.map((_, i) => i === 6));
  assert.deepEqual(reading.delta.nuclides.map((n) => n.running), reading.delta.nuclides.map((_, i) => i === 6));
});

test('every Helion is the core\'s: its number from its date, its Tetrad and Pentad from the core, 77 of them inside', () => {
  const reading = read(A);
  const nuclide = cat.cycleAt(A, NUCLIDE);
  const cells = helionsOf(reading);
  assert.equal(cells.length, reading.tetrads.length * 19, 'five whole Tetrads');
  assert.equal(cells.filter((cell) => cell.inside).length, 77);
  for (const cell of cells) {
    const helion = cat.cycleByIndex(HELION, cell.cycle);
    assert.equal(cell.start, helion.start);
    assert.equal(cell.number, cat.dateAt(helion.start).eta);
    assert.equal(cell.term, `${cell.number}η`);
    assert.equal(cell.inside, cat.cycleAt(helion.start, NUCLIDE).cycle === nuclide.cycle, cell.term);
    assert.equal(cell.opensZeta, helion.local === 0, cell.term);
    assert.equal(cell.closing, cell.number === 77);
    assert.equal(cell.name, cell.number === 77 ? 'YHWH' : frc.formatHelionName(cell.number));
  }
  for (const tetrad of reading.tetrads) {
    tetrad.pentads.forEach((pentad, index) => {
      const core = cat.pentadByNumber(tetrad.sync, index);
      assert.equal(pentad.count, core.helions);
      assert.equal(pentad.helions.length, core.helions);
      for (const cell of pentad.helions) {
        const at = cat.pentadAt(cell.start);
        assert.deepEqual([at.sync, at.index], [tetrad.sync, index], `${cell.term} is in Pentad ${index} of sync ${tetrad.sync}`);
      }
    });
    // the yellow glyph: where in the civil day (UTC here) the Tetrad starts
    const start = cat.pentadByNumber(tetrad.sync, 0).start;
    const civil = frc.civilFromTime(start, 0);
    assert.equal(tetrad.start, start);
    assert.equal(tetrad.phase, Math.floor(((civil.hour * 3600 + civil.minute * 60 + civil.second) * 48) / 86400));
  }
});

test('the names chain: a Tetrad ends where the next begins, a Nuclide where the next one\'s first Tetrad begins', () => {
  for (const t of instants(60)) {
    const reading = read(t);
    reading.tetrads.slice(1).forEach((tetrad, k) => assert.equal(reading.tetrads[k].end, tetrad.first, `${reading.nuclide.term}: ${reading.tetrads[k].name}, ${tetrad.name}`));
    const owned = reading.tetrads.filter((tetrad) => tetrad.owned);
    if (owned.length > 0 && owned.every((tetrad) => tetrad.pentads.length === 4)) {
      assert.equal(reading.nuclide.first, owned[0].first);
      assert.equal(reading.nuclide.last, owned[owned.length - 1].end);
    }
    const listed = reading.delta.nuclides.filter((n) => n.name.includes(' – '));
    listed.slice(1).forEach((n, k) => {
      if (listed[k].cycle + 1n === n.cycle) assert.equal(listed[k].last, n.first);
    });
  }
});

test('19 Nuclides are 77 Tetrads: each Nuclide\'s Tetrads begin one Helion earlier than the last one\'s', () => {
  const first = cat.cycleAt(A, NUCLIDE).cycle;
  let tetrads = 0;
  let previous = null;
  for (let k = 0n; k < 19n; k++) {
    const nuclide = cat.cycleByIndex(NUCLIDE, first + k);
    const reading = read(nuclide.start);
    const owned = reading.tetrads.filter((tetrad) => tetrad.owned);
    assert.ok(owned.length === 4 || owned.length === 5, `${reading.nuclide.term}: ${owned.length}`);
    tetrads += owned.length;
    const opening = owned[0].pentads[0].helions[0].number;
    if (previous !== null) assert.equal(opening, previous === 1 ? 19 : previous - 1, `${reading.nuclide.term} opens at ${opening}η`);
    previous = opening;
  }
  assert.equal(tetrads, 77);
});

/* ------------------------------------------------------------------ modes, edges */

test('PURE mode leaves no Earth text in the calendar anywhere in the catalogue; EARTH words it in the zone', () => {
  for (const t of [A, ...instants(40)]) {
    for (const text of strings(read(t))) assert.doesNotMatch(text, EARTH_TEXT, `"${text}"`);
  }
  const reading = read(A, 'earth');
  assert.equal(reading.nuclide.earth, '1 OCT 09:09 – 17 OCT 14:11');
  assert.equal(reading.tetrads[1].earth, '3 OCT 01:34');
  assert.equal(reading.tetrads[1].pentads[0].earth, 'SAT · 3 OCT 01:34');
  // Jesse starts at the start of its Helion, before vector A's 12:00
  const jesse = reading.tetrads[2].pentads[1].helions[1];
  assert.equal(jesse.earth, frc.formatCivilText(frc.civilFromTime(jesse.start, 0), 0, CivilForm.MINUTE));
  assert.equal(describeTetrad(reading, reading.tetrads[1], true), 'Tetrad 4 819, Lamech – Admin, solar phase 3 of 48, Earth 3 OCT 01:34');
});

test('the catalogue\'s ends: its first Nuclide, its last cut short, outside it nothing runs', () => {
  const first = read(cat.first);
  assert.equal(first.nuclide.term, 'ε#1');
  assert.equal(first.running?.tetrad, 0);
  // the first Tetrad is cut: its Helions start where the catalogue does, in their own Pentads
  const cut = first.tetrads[0];
  assert.equal(cut.start, null);
  assert.equal(cut.phase, null);
  assert.equal(helionsOf(first).filter((cell) => cell.inside).length, 77);
  for (const cell of cut.pentads.flatMap((pentad) => pentad.helions)) assert.equal(cat.pentadAt(cell.start).sync, cut.sync);

  const before = read(cat.first - 1_000_000n);
  assert.equal(before.running, null);
  assert.equal(before.note, OUTSIDE);
  assert.equal(before.nuclide.term, 'ε#1');

  const last = read(cat.last - 1n);
  assert.ok(last.running !== null);
  const after = read(cat.last + 1_000_000n);
  assert.equal(after.running, null);
  assert.equal(after.note, OUTSIDE);
  assert.ok(helionsOf(after).filter((cell) => cell.inside).length === 77, 'outside, the last whole Nuclide is shown');
});
