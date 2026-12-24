/**
 * The DIARY (a Delta printed as a paper diary), without a browser: what it READS (screens/diary/diary-reading.js,
 * the CALENDAR's reading of every Nuclide of the Delta), the pages it is made of, and how they lie on the paper
 * (screens/diary/diary-imposition.js), read back as a cut or folded book.
 *
 * Literals are SPEC's vector A (2026-10-08T12:00:00Z, "α#6 β#4 γ#4 δ#2 ε#7 34η 29ι 8λ 8ν") and what the core said
 * for its Delta on 2026-12-14 (zone UTC): δ#2 Delta Difracton, 13 Nuclides of 77 Helions, 1 001 in order, and
 * the 53 Tetrads (4 794 – 4 846) with a Helion in it; ε#7 Lamech – Methuselah opens with 4 818 running in from ε#6
 * (its Pentad III cut by ε#7's start) and ends inside 4 822 (its Pentad III cut by ε#8's).
 * Tests may do arithmetic; the client may not.
 */
process.env.TZ = 'UTC'; // the solar phase and Earth-mode readings use the platform's zone: fix it before any Date is made

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Unit } from '../public/lib/fractonica.js';
import { createFrame } from '../public/app/model/frame.js';
import { readCalendar } from '../public/app/screens/calendar/calendar-reading.js';
import { DELTA_DIGITS, GLOSSARY_PAGES, OCTANT_GLYPHS, SKY_POINTS, diaryPages, notesPages, readDiary } from '../public/app/screens/diary/diary-reading.js';
import { GLOSSARY_PARTS, readGlossary } from '../public/app/screens/diary/diary-glossary.js';
import { octantPeriods, octantTime, octantValue } from '../public/app/model/shim-octant-period.js';
import { DEFAULT_GROUP, GROUPS, ORDERS, PAPER_SIZES, assemble, impose, paperOf } from '../public/app/screens/diary/diary-imposition.js';
import { A, cat, frc } from './helpers.js';

/** Anything an Earth clock, calendar or SI unit would leave in a text. */
const EARTH_TEXT = /⊕|\b(UTC|GMT|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|MON|TUE|WED|THU|FRI|SAT|SUN|min|Hz|nm|km)\b|\d{1,2}:\d{2}|\b\d+(\.\d+)? ?(s|h|d|m|y)\b|%|20\d\d|\bdays?\b/i;
const DELTA = frc.unitLevel(Unit.DELTA);

/** Every string reachable inside a value. */
function strings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) value.forEach((item) => strings(item, out));
  else if (value && typeof value === 'object') Object.values(value).forEach((item) => strings(item, out));
  return out;
}

/** The Helions the diary gives a place to write, in order (each once: those carried onto another section's sheet left out). */
const helionsOf = (diary) => diary.nuclides.flatMap((nuclide) => nuclide.tetrads.flatMap((tetrad) => tetrad.pentads.flatMap((pentad) => pentad.helions.filter((helion) => helion.inside))));
const sheetsOf = (diary) => diary.nuclides.flatMap((nuclide) => nuclide.tetrads.flatMap((tetrad) => tetrad.pentads.filter((pentad) => pentad.own > 0)));

/* ------------------------------------------------------------------ the reading */

test('the DIARY reads the Delta of vector A: δ#2 Delta Difracton, 13 Nuclides of 77 Helions, 1 001 in order', () => {
  const diary = readDiary(frc, cat, A, 'pure');
  const { cycle, ...delta } = diary.delta;
  assert.equal(cycle, cat.cycleAt(A, DELTA).cycle);
  assert.deepEqual(delta, { term: 'δ#2', name: 'Delta Difracton', place: '2 of 5', date: 'α#6 β#4 γ#4 δ#2', factor: 13 });
  assert.deepEqual({ ...diary.counts }, { nuclides: 13, tetrads: 53, pentads: 211, helions: 1001 });
  assert.equal(diary.earth, null);
  assert.equal(diary.states, 48);
  assert.equal(diary.inCatalogue, true);
  assert.deepEqual(
    diary.nuclides.map((nuclide) => nuclide.term),
    Array.from({ length: 13 }, (_, k) => `ε#${k + 1}`),
  );
  // the Helions: the Delta's own, one after another, every one once, 1η to 77η in each Nuclide
  const helions = helionsOf(diary);
  assert.equal(helions.length, 1001);
  assert.equal(helions[0].cycle, cat.cycleAt(cat.cycleAt(A, DELTA).start, frc.unitLevel(Unit.HELION)).cycle);
  helions.forEach((helion, k) => k > 0 && assert.equal(helion.cycle, helions[k - 1].cycle + 1n, `${helion.term} follows ${helions[k - 1].term}`));
  assert.deepEqual(helions.map((helion) => helion.number), Array.from({ length: 1001 }, (_, k) => (k % 77) + 1));
  // the Tetrads across them: five with a Helion in each Nuclide, 4 794 (from δ#1) to 4 846, each 5 5 5 4 Helions
  const syncs = [...new Set(diary.nuclides.flatMap((nuclide) => nuclide.tetrads.map((tetrad) => tetrad.sync)))];
  assert.deepEqual(syncs, Array.from({ length: 53 }, (_, k) => 4794 + k));
  for (const nuclide of diary.nuclides) {
    assert.equal(nuclide.tetrads.length, 5, nuclide.term);
    for (const tetrad of nuclide.tetrads) {
      assert.deepEqual(tetrad.pentads.map((pentad) => pentad.helions.length), [5, 5, 5, 4]);
      assert.deepEqual(tetrad.pentads.map((pentad) => [pentad.index, pentad.count, pentad.numeral]), [[0, 5, 'I'], [1, 5, 'II'], [2, 5, 'III'], [3, 4, '']]);
    }
  }
  // the first section opens on the Delta's first Helion, inside Tetrad 4 794 that runs in from δ#1
  const first = diary.nuclides[0].tetrads[0];
  assert.deepEqual([first.number, first.owned, first.from, first.into], [frc.formatCount(4794), false, 'δ#1 ε#13', '']);
  assert.deepEqual(first.pentads.map((pentad) => pentad.own), [0, 5, 5, 4]);
  assert.deepEqual([first.pentads[1].helions[0].term, first.pentads[1].helions[0].opens, first.pentads[1].date], ['1η', 'δ#2', 'δ#2 ε#1 1η']);
  // and the last ends on ε#13 77η, its Hypopentad cut by δ#3's start
  const last = diary.nuclides[12].tetrads[4];
  assert.equal(last.into, 'δ#3 ε#1');
  const hypo = last.pentads.find((pentad) => pentad.own > 0 && pentad.own < pentad.helions.length);
  assert.deepEqual(hypo.helions.map((helion) => [helion.term, helion.inside, helion.opens]), [['75η', true, ''], ['76η', true, ''], ['77η', true, ''], ['1η', false, 'δ#3']]);
  assert.equal(hypo.range, 'ε#13 75η – ε#1 1η');
});

test('ε#7 in the DIARY: 1η to 77η, Tetrad 4 818 running in from ε#6 and 4 822 on into ε#8, its phases at its start', () => {
  const diary = readDiary(frc, cat, A, 'pure');
  const nuclide = diary.nuclides[6];
  assert.equal(nuclide.term, 'ε#7');
  assert.equal(nuclide.place, '7 of 13');
  assert.equal(nuclide.local, 6);
  assert.equal(nuclide.name, 'Lamech – Methuselah');
  assert.deepEqual(nuclide.tetrads.map((tetrad) => [tetrad.number, tetrad.name, tetrad.from, tetrad.into]), [
    [frc.formatCount(4818), 'Nahum – Lamech', 'ε#6', ''],
    [frc.formatCount(4819), 'Lamech – Admin', '', ''],
    [frc.formatCount(4820), 'Admin – Jorim', '', ''],
    [frc.formatCount(4821), 'Jorim – Esli', '', ''],
    [frc.formatCount(4822), 'Esli – Methuselah', '', 'ε#8'],
  ]);
  // 17 sheets: from Pentad III of 4 818 (cut by ε#7's start) to Pentad III of 4 822 (cut by ε#8's)
  const sheets = nuclide.tetrads.flatMap((tetrad) => tetrad.pentads.filter((pentad) => pentad.own > 0));
  assert.equal(sheets.length, 17);
  const [opening] = sheets;
  assert.deepEqual([opening.name, opening.range, opening.date, opening.own], ['Pentad III', 'ε#6 77η – ε#7 4η', 'δ#2 ε#7 1η', 4]);
  // its date from the Delta down (α β γ stay the same through the diary: the owner, 2026-12-15); its mirrored Earths at its first Helion here
  assert.equal(opening.start, cat.cycleByIndex(frc.unitLevel(Unit.NUCLIDE), nuclide.cycle).start);
  // its canvas page's corner: the Octant's first four octal digits there (SPEC 18.2), the one-stroke glyph's states
  const octant = cat.octantAt(opening.start);
  assert.equal(OCTANT_GLYPHS, 4);
  assert.deepEqual(opening.octant, [1, 2, 3, 4].map((k) => frc.octantDigit(octant.value, k)));
  assert.ok(opening.octant.every((digit) => digit >= 0 && digit < 8));
  assert.deepEqual(opening.helions.map((helion) => [helion.term, helion.inside, helion.opens, helion.closing]), [['77η', false, '', true], ['1η', true, 'ε#7', false], ['2η', true, '', false], ['3η', true, '', false], ['4η', true, '', false]]);
  assert.deepEqual({ ...opening.grid, cycle: undefined }, { cycle: undefined, term: 'ε#7', numbers: [1, 2, 3, 4] });
  // vector A's Jesse (34η): the 2nd Helion of Pentad II of Tetrad 4 820
  const jesse = nuclide.tetrads[2].pentads[1].helions[1];
  assert.deepEqual([jesse.term, jesse.name, jesse.meaning, jesse.number, jesse.inside], ['34η', 'Jesse', 'gift', 34, true]);
  // the last sheet: Pentad III of 4 822, its 76η and 77η the section's, ε#8's 1η – 3η carried
  const closing = sheets[sheets.length - 1];
  assert.deepEqual([closing.range, closing.own], ['ε#7 76η – ε#8 3η', 2]);
  assert.deepEqual(closing.helions.map((helion) => [helion.term, helion.inside, helion.opens, helion.closing]), [['76η', true, '', false], ['77η', true, '', true], ['1η', false, 'ε#8', false], ['2η', false, '', false], ['3η', false, '', false]]);
  assert.equal(closing.helions[1].name, 'YHWH');
  assert.deepEqual({ ...closing.grid, cycle: undefined }, { cycle: undefined, term: 'ε#7', numbers: [76, 77] });
  // the Earth's path through the Moon's frame over it (SPEC 19): the core's libration at 4 points a Helion, from its
  // start to its end, and the cells it starts and ends in
  const { sky } = nuclide;
  const start = cat.cycleByIndex(frc.unitLevel(Unit.NUCLIDE), nuclide.cycle);
  assert.equal(sky.points, SKY_POINTS);
  assert.equal(sky.start, start.start);
  assert.deepEqual([...sky.path], [...frc.moonPath(start.start, start.end, 77 * SKY_POINTS)]);
  const begins = frc.moonLibration(start.start);
  assert.deepEqual(sky.first, { ...frc.moonCell(begins.l, begins.b) });
  // the cover's mirrored Earths: at the Delta's start, ε#1's
  assert.equal(diary.start, cat.cycleByIndex(frc.unitLevel(Unit.NUCLIDE), diary.nuclides[0].cycle).start);
  // vector A (34η) lies on it, in cell 21 (row 2, column 1: SPEC 19.1)
  const a = frc.moonView(A);
  const k = Math.round(Number(A - start.start) / Number(start.end - start.start) * 77 * SKY_POINTS);
  assert.ok(Math.abs(sky.path[2 * k] - a.l) < 0.05 && Math.abs(sky.path[2 * k + 1] - a.b) < 0.05, `${sky.path[2 * k]}, ${sky.path[2 * k + 1]}`);
  assert.deepEqual([a.row, a.col], [2, 1]);
  // the Hypopentad after it is ε#8's alone: no sheet here
  assert.deepEqual([nuclide.tetrads[4].pentads[3].own, nuclide.tetrads[4].pentads[3].range], [0, '4η – 7η']);
  // the four majors at its start, as the WAVE reads them (the δ wave knows the Nuclide's place: 7th of 13)
  assert.deepEqual(
    nuclide.phases.map((phase) => [phase.letter, phase.term, phase.place, phase.name, phase.quarter, phase.glyph]),
    [
      ['α', 'α#6', '6 of 18', 'Alpha Hexafracton', 'Valley', 35],
      ['β', 'β#4', '4 of 5', 'Beta Tetrafracton', 'Valley', 31],
      ['γ', 'γ#4', '4 of 5', 'Gamma Tetrafracton', 'Node', 14],
      ['δ', 'δ#2', '2 of 5', 'Delta Difracton', 'Node', 22],
    ],
  );
  assert.equal(nuclide.phases[3].now.steps[0].local, 12, 'ε#7 begins at the δ wave\'s 13th arc (two to a Nuclide)');
});

test('the DIARY\'s Tetrads are the CALENDAR\'s: every Nuclide named and cut as the CALENDAR shows it', () => {
  const diary = readDiary(frc, cat, A, 'pure');
  const delta = cat.cycleAt(A, DELTA);
  diary.nuclides.forEach((nuclide, k) => {
    const start = cat.cycleByIndex(DELTA + 1, delta.cycle * 13n + BigInt(k))?.start ?? null;
    const calendar = readCalendar(createFrame(frc, cat, start ?? A), 'pure');
    assert.equal(calendar.nuclide.name, nuclide.name, nuclide.term);
    assert.deepEqual(calendar.tetrads.map((tetrad) => [tetrad.sync, tetrad.owned]), nuclide.tetrads.map((tetrad) => [tetrad.sync, tetrad.owned]));
    // the section's Helions are the ones the CALENDAR shows inside the Nuclide
    const inside = calendar.tetrads.flatMap((tetrad) => tetrad.pentads.flatMap((pentad) => pentad.helions.filter((helion) => helion.inside).map((helion) => helion.cycle)));
    const own = nuclide.tetrads.flatMap((tetrad) => tetrad.pentads.flatMap((pentad) => pentad.helions.filter((helion) => helion.inside).map((helion) => helion.cycle)));
    assert.deepEqual(own, inside, nuclide.term);
  });
});

test('the next Delta\'s diary goes on where this one ends', () => {
  const diary = readDiary(frc, cat, A, 'pure');
  const next = readDiary(frc, cat, cat.cycleAt(A, DELTA).end, 'pure');
  assert.equal(next.delta.term, 'δ#3');
  const last = helionsOf(diary).at(-1);
  const first = helionsOf(next)[0];
  assert.equal(first.cycle, last.cycle + 1n);
  assert.deepEqual([first.term, first.opens], ['1η', 'δ#3']);
  // the Tetrad that δ#2's last section ends inside runs into δ#3's first
  assert.deepEqual([next.nuclides[0].tetrads[0].sync, next.nuclides[0].tetrads[0].from], [4846, 'δ#2 ε#13']);
});

test('PURE mode leaves no Earth text in the diary; EARTH words its span, its Nuclides, Tetrads, Pentads and Helions', () => {
  const pure = readDiary(frc, cat, A, 'pure');
  for (const text of strings(pure)) assert.doesNotMatch(text, EARTH_TEXT, text);
  assert.equal(helionsOf(pure).every((helion) => helion.earth === null), true);
  const earth = readDiary(frc, cat, A, 'earth');
  assert.match(earth.earth, /2026 – .*2027$/);
  assert.equal(earth.nuclides.every((nuclide) => typeof nuclide.earth === 'string' && nuclide.earth.length > 0), true);
  assert.equal(helionsOf(earth).every((helion) => typeof helion.earth === 'string' && helion.earth.length > 0), true);
  // the same book in both modes
  assert.deepEqual(helionsOf(earth).map((helion) => helion.term), helionsOf(pure).map((helion) => helion.term));
});

/* ------------------------------------------------------------------ the pages */

test('the pages: cover, index, the glossary, then per Nuclide its sheet and a sheet per Pentad; every front a right-hand page', () => {
  const diary = readDiary(frc, cat, A, 'pure');
  const { pages, nuclidePages, glossaryPage } = diaryPages(diary);
  assert.equal(GLOSSARY_PAGES, GLOSSARY_PARTS.length);
  assert.equal(pages.length, 2 + 8 + 13 * 2 + sheetsOf(diary).length * 2);
  assert.equal(sheetsOf(diary).length, 13 * 17);
  assert.deepEqual(pages.slice(0, 15).map((page) => page.kind), ['cover', 'index', ...Array(8).fill('glossary'), 'nuclide', 'tetrads', 'pentad', 'canvas', 'pentad']);
  assert.equal(glossaryPage, 3);
  assert.deepEqual(pages.slice(2, 10).map((page) => [page.part, page.nuclide]), [0, 1, 2, 3, 4, 5, 6, 7].map((part) => [part, -1]));
  pages.forEach((page, k) => assert.equal(page.number, k + 1));
  // a Nuclide's sheet and every Pentad's start on an odd page (the front of a sheet)
  for (const page of pages) if (page.kind === 'nuclide' || page.kind === 'pentad') assert.equal(page.number % 2, 1, `${page.kind} on page ${page.number}`);
  assert.deepEqual(nuclidePages, Array.from({ length: 13 }, (_, k) => 11 + 36 * k));
  for (const [n, number] of nuclidePages.entries()) assert.deepEqual([pages[number - 1].kind, pages[number - 1].nuclide], ['nuclide', n]);
  // the notes pages that fill a last sheet keep the last section
  assert.deepEqual(notesPages(450, 452, 12).map((page) => [page.kind, page.number, page.nuclide]), [['notes', 451, 12], ['notes', 452, 12]]);
  assert.deepEqual(notesPages(452, 452, 12), []);
});

test('a Pentad\'s corner: the Delta\'s phase at its first Helion in the section as two glyphs, the left one the Delta\'s own glyph', () => {
  const diary = readDiary(frc, cat, A, 'pure');
  const HELION = frc.unitLevel(Unit.HELION);
  const pentads = sheetsOf(diary);
  assert.equal(pentads.length, 221);
  let before = -1;
  for (const pentad of pentads) {
    assert.equal(pentad.delta.length, DELTA_DIGITS);
    assert.ok(pentad.delta.every((state) => Number.isInteger(state) && state >= 0 && state < 48), String(pentad.delta));
    // the left glyph is what the Delta's glyph shows at the sheet's first Helion (the frame's reading)
    const start = cat.cycleByIndex(HELION, pentad.helions.find((helion) => helion.inside).cycle).start;
    assert.equal(pentad.delta[0], createFrame(frc, cat, start).quinary(DELTA).state, pentad.date);
    // and the pair only goes on through the Delta, as an odometer does
    const value = pentad.delta[0] * 48 + pentad.delta[1];
    assert.ok(value > before, pentad.date);
    before = value;
  }
  // the Delta's first Helion reads 0 0; the last sheet (ε#13 75η) 47 41
  assert.deepEqual([pentads[0].delta, pentads[220].delta], [[0, 0], [47, 41]]);
});

test('the glossary: the calendar, the sequence and ladder, the 77 names, the alphabet, the lens, the Octant; PURE without Earth text', () => {
  const diary = readDiary(frc, cat, A, 'pure');
  const pure = readGlossary(frc, cat, diary, 'pure');
  // the glossary speaks of the Sun (the star the Helion is locked to): not a weekday
  for (const text of strings(pure)) assert.doesNotMatch(text.replace(/\bSun\b/g, ''), EARTH_TEXT, text);
  // the sequence is the core's, α to θ, then ι begins it again
  assert.deepEqual(pure.sequence.factors.map((f) => f.factor), Array.from({ length: frc.constants.SEQUENCE_LENGTH }, (_, k) => frc.factor(k)));
  assert.deepEqual([pure.sequence.factors.map((f) => f.letter).join(''), pure.sequence.after], ['αβγδεζηθ', 'ι']);
  // the ladder, α to ν: the majors, the units, the levels between
  // (the core groups thousands with a narrow space, U+202F: read as a space here)
  assert.deepEqual(pure.ladder.map((row) => `${row.letter} ${row.kind[0]} ${row.holds} ${row.length}`.replace(/\s/gu, ' ')), [
    'α m 5 β 125 125η', 'β m 5 γ 25 025η', 'γ m 5 δ 5 005η', 'δ m 13 ε 1 001η', 'ε u 7 ζ 77η', 'ζ b 11 η 11η', 'η u 9 θ 1η',
    'θ b 4 ι 4ι', 'ι u 5 κ 1ι', 'κ b 5 λ 5λ', 'λ u 5 μ 1λ', 'μ b 13 ν 13ν', 'ν u 7 ξ 1ν',
  ]);
  assert.equal(pure.ladder.every((row) => row.earth === null), true);
  // the names: 7 ζ of 11, Adam first, YHWH last and closing
  assert.deepEqual([pure.names.length, ...pure.names.map((column) => column.length)], [7, 11, 11, 11, 11, 11, 11, 11]);
  assert.deepEqual([pure.names[0][0].name, pure.names[6][10].name, pure.names[6][10].closing], ['Adam', 'YHWH', true]);
  assert.equal(pure.names.flat().filter((entry) => entry.closing).length, 1);
  // the alphabet: five digits of a stroke, the 48 states by quarter; the thresholds of the lens
  assert.deepEqual(pure.alphabet.values.map(({ value, state }) => [value, state]), [[-2, 6], [-1, 7], [0, 0], [1, 1], [2, 2]]);
  assert.deepEqual(pure.alphabet.quarters.map((quarter) => [quarter.word, quarter.states[0], quarter.states.length]), [['Peak', 0, 12], ['Node', 12, 12], ['Valley', 24, 12], ['End', 36, 12]]);
  assert.deepEqual(pure.thresholds.map((t) => [t.word, t.state, t.fraction]), [['start', 0, 0], ['Peak', 12, 0.25], ['Node', 24, 0.5], ['Valley', 36, 0.75], ['End', 0, 1]]);
  assert.deepEqual(pure.example, { states: [0, 0], words: 'δ#2 ε#1 1η' });
  // the Octant (SPEC 18): a state of digits 1 .. 4 in the core's spans; the 64 periods of its first two digits, the
  // diary reaching 72 .. 77 of Octant 413 (the first running as it begins, from δ#1 ε#13 69η) and 00 .. 37 of 414;
  // vector A (digits 1 4 4 5) in period 14, from ε#7 19η
  assert.deepEqual(pure.octant.digits.map((d) => [d.digit, d.span, d.earth]), [[1, '2ε 62η', null], [2, '27η 4ι', null], [3, '3η 14ι', null], [4, '15ι 6λ', null]]);
  const reached = pure.octant.cells.map((cell, k) => (cell ? k : null)).filter((k) => k !== null);
  assert.deepEqual(reached, [...Array.from({ length: 32 }, (_, k) => k), 58, 59, 60, 61, 62, 63]);
  const cellOf = (first, second) => pure.octant.cells[8 * first + second];
  assert.deepEqual({ ...cellOf(7, 2), sheet: null }, { digits: [7, 2], octant: '413', place: 'δ#1 ε#13', helion: '69η', before: true, sheet: null, earth: null });
  assert.deepEqual(cellOf(7, 2).sheet, { nuclide: 0, tetrad: 0, pentad: 1 });
  assert.deepEqual([cellOf(1, 4).octant, cellOf(1, 4).place, cellOf(1, 4).helion, cellOf(1, 4).before], ['414', 'ε#7', '19η', false]);
  const a = cat.octantAt(A);
  assert.deepEqual([1, 2].map((k) => frc.octantDigit(a.value, k)), [1, 4]);
  assert.ok(cat.octantAt(octantTime(frc, cat, a.index, octantValue(frc, [1, 4]))).value >= octantValue(frc, [1, 4]));
  assert.match(pure.octant.mapText.join(' '), /72 to 77: Octant 413; 00 to 37: Octant 414/);
  // the words follow the settings: the green glyph, no tabs
  const phase = readGlossary(frc, cat, diary, 'pure', { glyph: 'phase', tabs: false });
  assert.match(strings(phase.pages).join(' '), /in green/);
  assert.doesNotMatch(strings(phase.pages).join(' '), /by its tab/);
  assert.match(strings(pure.pages).join(' '), /by its tab/);
  // EARTH gives each level its period
  const earth = readGlossary(frc, cat, readDiary(frc, cat, A, 'earth'), 'earth');
  assert.equal(earth.ladder.every((row) => typeof row.earth === 'string' && row.earth.length > 0), true);
  assert.match(earth.ladder[0].earth, /\by$/);
  // and each Octant digit its duration, each period its day
  assert.deepEqual(earth.octant.digits.map((d) => d.earth), ['45 d 16 h', '5 d 17 h', '17 h 8 min', '2 h 8 min']);
  assert.equal(earth.octant.cells[8 * 1 + 4].earth, '5 OCT');
});

test('the Octant shim: SPEC 18.4\'s vector A, its Octant from the core\'s υ cycles, its 64 periods in order', () => {
  // the Octant of vector A begins at 1785253922605733 (2026-07-28T15:52:02.605733Z), its value 0 there
  assert.equal(octantTime(frc, cat, 413, 0n), 1785253922605733n);
  assert.equal(octantTime(frc, cat, 413, 0n), cat.octantByIndex(413).start);
  assert.equal(octantValue(frc, [1, 4]), 0o14n << 39n);
  const periods = octantPeriods(frc, cat, 413);
  assert.equal(periods.length, 64);
  assert.equal(periods[63].end, cat.octantByIndex(414).start);
  for (const [k, period] of periods.entries()) {
    const read = cat.octantAt(period.start).value;
    assert.deepEqual([1, 2].map((j) => frc.octantDigit(read, j)), period.digits, `period ${k}`);
    assert.ok(cat.octantAt(period.start - 1n).value < read || k === 0);
    if (k) assert.equal(period.start, periods[k - 1].end);
  }
  assert.throws(() => octantValue(frc, [8]), RangeError);
});

/* ------------------------------------------------------------------ the paper */

test('the paper: a page and the sheet that holds two of it, A5 on A4 by default', () => {
  assert.deepEqual(paperOf('a5', 'pages'), { page: [148, 210], side: [148, 210], up: 1 });
  assert.deepEqual(paperOf('a5', 'stack'), { page: [148.5, 210], side: [297, 210], up: 2 });
  assert.deepEqual(paperOf('a6', 'fold'), { page: [105, 148], side: [210, 148], up: 2 });
  assert.deepEqual(paperOf('letter', 'fold').side, [431.8, 279.4]);
  for (const paper of Object.values(PAPER_SIZES)) {
    // the sheet is two pages side by side, within a millimetre (A4 is 297, two A5 are 296)
    assert.ok(Math.abs(paper.sheet[0] - 2 * paper.page[0]) <= 1, paper.label);
    assert.equal(paper.sheet[1], paper.page[1], paper.label);
  }
  for (const order of ORDERS) assert.ok(GROUPS[order].includes(DEFAULT_GROUP[order]));
});

test('imposed and then cut or folded, the sheets make the book in order, at every count and group', () => {
  for (const order of ORDERS) {
    for (const group of GROUPS[order]) {
      for (const count of [1, 2, 3, 4, 5, 7, 8, 15, 16, 17, 33, 64, 100, 444, 446, 476, 478]) {
        const { padded, sheets, sides } = impose(count, order, group);
        const book = assemble(order, sides);
        const expected = Array.from({ length: padded }, (_, k) => (k < count ? k : null));
        assert.deepEqual(book, expected, `${order} by ${group}, ${count} pages`);
        if (order === 'pages') continue;
        assert.equal(padded % 4, 0);
        assert.equal(sheets * 4, padded);
        assert.equal(sides.length, 2 * sheets);
        // every slot of every side is a page or a blank past the last
        assert.deepEqual(sides.flatMap((side) => side.slots).filter((slot) => slot !== null).sort((a, b) => a - b), Array.from({ length: count }, (_, k) => k));
      }
    }
  }
  // what the screen shows for the default A5 book (478 pages, 2 of notes to fill the last sheet): one stack of 120
  // sheets, or signatures of 4
  assert.deepEqual(impose(478, 'stack', 0).sides.slice(0, 2).map((side) => side.slots), [[0, 240], [241, 1]]);
  assert.deepEqual(impose(478, 'fold', 4).sides.slice(0, 4).map((side) => side.slots), [[15, 0], [1, 14], [13, 2], [3, 12]]);
});
