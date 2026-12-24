/**
 * calendar-reading.js - what the CALENDAR screen says, as data: one Nuclide (77 Helions, the month) cut by the
 * solar lock of 19 Helions (the Tetrad, four solar days: the core's solar sync, SPEC 7.1, whose four Pentads of
 * 5 5 5 4 Helions are its days, SPEC 7.5), the names that come of it, and the solar phase each Tetrad starts at
 * (the owner, 2026-12-09).
 *
 * THE TETRAD is the core's sync: sync n is Tetrad n, its Pentads are `cat.pentadByNumber(n, 0..3)`. The Tetrads
 * run on without regard to the Nuclides, and a Nuclide is not a whole number of them, so every Nuclide is cut
 * differently: the Tetrads begin one Helion earlier in each Nuclide than in the one before, and so their names
 * change from Nuclide to Nuclide.
 *
 * NAMES. A Tetrad is named by the Helion it starts with and the Helion it ends with, "Terah – Melea" (the owner's
 * example): the end is where the Tetrad ends, the start of the Helion after its last, which is the next Tetrad's
 * first (`END_NAME`, 'next'; 'last' names the last Helion inside it instead). A Nuclide is named by the first
 * and the last of the Tetrads that BEGIN in it: the first one's start and the last one's end. Each Tetrad begins
 * in exactly one Nuclide, so every Tetrad belongs to one Nuclide's name. The 77th Helion is shown as YHWH, as
 * everywhere (model/shim-helion-meaning.js `shownName`).
 *
 * THE YELLOW GLYPH of a Tetrad is where in the local civil day it starts, as one of 48 states (00:00 is 0, 23:59
 * is 47; model/shim-day-phase.js). The solar lock keeps it nearly still: a Tetrad lands about 10 s earlier in the
 * day than the one before (SPEC 7.2), a state in about two years.
 *
 * Nothing is counted here: the Nuclide, its Delta and the Helions are the core's cycles (asked by index, the
 * header's rule), the Tetrads and Pentads the core's syncs and Pentads, the names and terms read from the
 * Helions' dates. Pure-safe: in PURE mode no text carries an Earth unit (`earth` is null throughout).
 */
import { CivilForm, PentadForm, Unit } from '../../../lib/fractonica.js';
import { civilText, clockMinute, dayMonthTime } from '../../model/earth.js';
import { cyclesInside } from '../../model/halves.js';
import { dayPhaseState } from '../../model/shim-day-phase.js';
import { QUINARY_STATES } from '../../model/shim-quinary-glyph.js';
import { isClosing, shownMeaning, shownName } from '../../model/shim-helion-meaning.js';

/**
 * Which Helion a Tetrad's name ends with: 'next', the one it ends at (the first of the next Tetrad: "Terah –
 * Melea", the owner's example), or 'last', the last one inside it ("Terah – Menna").
 */
export const END_NAME = 'next';

/** Words of the screen (engraved where they are shown). */
export const WORDS = Object.freeze({
  title: 'calendar',
  tetrad: 'tetrad',
  tetrads: 'tetrads',
  nuclides: 'nuclides',
  solar: 'solar phase',
  of: 'of',
  from: 'from',
  begin: 'begin in it',
  begins: 'begins in it',
  now: 'now',
  to: 'to',
});

/**
 * @typedef {object} CalendarHelion
 * @property {bigint} cycle the Helion's global index (to travel there)
 * @property {number} number its number in its Nuclide, 1..77
 * @property {string} term "34η"
 * @property {string} name the name shown: the core's, or "YHWH" for the 77th
 * @property {string} meaning what that name means ('' where the shim has none)
 * @property {boolean} closing the 77th (drawn in the one red)
 * @property {boolean} inside in the Nuclide the calendar shows (else in the one before or after it)
 * @property {boolean} running the Helion of the moment shown
 * @property {boolean} opensZeta the first Helion of a ζ (eleven Helions)
 * @property {bigint} start
 * @property {string | null} earth "04:34", when it starts; null in PURE mode
 */

/**
 * @typedef {object} CalendarPentad
 * @property {number} index 0..3 (3 the Hypopentad)
 * @property {string} mark "⬠I", "◻"
 * @property {string} name "Pentad I", "Hypopentad"
 * @property {string} numeral "I", "II", "III", "" (the Hypopentad's square is its whole mark): drawn in the mark
 * @property {number} lit the running Helion's place in it, 1..5, or 0 (the mark's vertices lit, as on NOW)
 * @property {number} count how many Helions the core says it has: 5, or 4 in the Hypopentad
 * @property {CalendarHelion[]} helions those of them in the catalogue (fewer only at its edges)
 * @property {string | null} earth "FRI · 2 OCT 04:34"; null in PURE mode
 */

/**
 * @typedef {object} CalendarTetrad
 * @property {number} sync the core's sync number (negative before the anchor)
 * @property {string} number "4 819", the core's signed count
 * @property {boolean} owned it begins in the Nuclide shown (else it runs in from the one before)
 * @property {string} first the name of its first Helion
 * @property {string} end the name it ends with (END_NAME): the next Tetrad's first, or its own last
 * @property {string} name "Lamech – Admin"
 * @property {bigint | null} start the instant it starts (null when the catalogue cuts it at the start)
 * @property {number | null} phase the solar phase of its start, 0..47 (the yellow glyph); null when cut
 * @property {CalendarPentad[]} pentads its four Pentads in order (missing ones left out at the catalogue's edges)
 * @property {string} from "ε#6": the Nuclide it begins in, for a Tetrad that runs in
 * @property {string | null} earth "2 OCT 04:34", when it starts; null in PURE mode
 */

/**
 * @typedef {object} CalendarNuclide
 * @property {bigint} cycle the Nuclide's global index
 * @property {string} term "ε#7"
 * @property {string} place "7 of 13": its place in its Delta (the core's text)
 * @property {string} first the name its first Tetrad starts with
 * @property {string} last the name its last Tetrad ends with
 * @property {string} name "Lamech – Methuselah"
 * @property {number} tetrads how many Tetrads begin in it (4, or 5 once in 19 Nuclides)
 * @property {boolean} current the Nuclide the calendar shows (in the Delta's list)
 * @property {boolean} running the Nuclide of the moment shown (in the Delta's list)
 * @property {string | null} earth "1 OCT 12:09 – 17 OCT 17:11"; null in PURE mode
 */

/**
 * @typedef {object} CalendarReading
 * @property {CalendarNuclide} nuclide the Nuclide shown
 * @property {CalendarTetrad[]} tetrads every Tetrad that has a Helion in it, in order
 * @property {{ tetrad: number, pentad: number, helion: number } | null} running where the moment shown is; null outside
 * @property {{ term: string, place: string, nuclides: CalendarNuclide[] }} delta the Nuclides of its Delta, named
 * @property {string} subtitle "tetrads of 19η  ·  5η 5η 5η 4η"
 * @property {string} note "4 tetrads begin in it  ·  4 819 – 4 822", or the out-of-catalogue text
 * @property {number} states the glyph's states (48)
 * @property {boolean} inCatalogue
 */

/** The core's value, or null where it refuses (the catalogue's edges: FRC_ERR_RANGE, FRC_ERR_ARG). */
function attempt(read) {
  try {
    return read();
  } catch {
    return null;
  }
}

/** A Helion's names, kept per number. */
const names = new Map();
function nameOf(frc, number) {
  let found = names.get(number);
  if (!found) {
    found = Object.freeze({ shown: shownName(frc, number) ?? '', meaning: shownMeaning(frc, number) ?? '', closing: isClosing(frc, number) });
    names.set(number, found);
  }
  return found;
}

/** The Helion cycle with global index `index`, or null outside the catalogue. */
function helionByIndex(frc, cat, index) {
  const level = frc.unitLevel(Unit.HELION);
  if (index < 0n || index >= cat.cycleCount(level)) return null;
  const cycle = attempt(() => cat.cycleByIndex(level, index));
  return cycle && cycle.start !== null ? cycle : null;
}

/** The number (1..77) of the Helion starting at `start`, or null. */
function numberAt(cat, start) {
  return start === null ? null : cat.dateAt(start).eta;
}

/** A Tetrad's first Pentad, or null where the catalogue cuts it. */
const firstPentad = (cat, sync) => attempt(() => cat.pentadByNumber(sync, 0));

/**
 * The name a Tetrad ends with: the first Helion of the next one ('next'), or the last of its own ('last').
 * @param {bigint} lastIndex the global index of its last Helion
 */
function endNumber(frc, cat, lastIndex) {
  const helion = helionByIndex(frc, cat, END_NAME === 'next' ? lastIndex + 1n : lastIndex);
  return helion ? numberAt(cat, helion.start) : null;
}

/** "Lamech – Admin"; one name where the other is past the catalogue's edge. */
function joinNames(first, end) {
  return [first, end].filter(Boolean).join(' – ');
}

/**
 * The Tetrads that begin in a Nuclide: the first and the last sync starting inside it. Null when none does (the
 * catalogue's edges).
 */
function ownedSyncs(cat, nuclide, helionLevel) {
  if (nuclide.start === null || nuclide.end === null) return null;
  const firstHere = attempt(() => cat.pentadAt(nuclide.start));
  if (!firstHere) return null;
  let first = firstHere.sync;
  const start = firstPentad(cat, first)?.start ?? null;
  if (start === null || start < nuclide.start) first += 1;
  const lastHelion = attempt(() => cat.cycleAt(nuclide.end - 1n, helionLevel));
  const lastHere = lastHelion ? attempt(() => cat.pentadAt(lastHelion.start)) : null;
  if (!lastHere || lastHere.sync < first) return null;
  return { first, last: lastHere.sync };
}

/**
 * A Nuclide's name: its first Tetrad's start and its last Tetrad's end.
 * @returns {{ first: string, last: string, name: string, tetrads: number, firstSync: number, lastSync: number } | null}
 */
function nuclideName(frc, cat, nuclide) {
  const helionLevel = frc.unitLevel(Unit.HELION);
  const owned = ownedSyncs(cat, nuclide, helionLevel);
  if (!owned) return null;
  const start = firstPentad(cat, owned.first)?.start ?? null;
  const firstNumber = numberAt(cat, start);
  // the last Tetrad's last Helion: the one before the next Tetrad's first (or the catalogue's last)
  const next = firstPentad(cat, owned.last + 1);
  const lastPentad = attempt(() => cat.pentadByNumber(owned.last, 3));
  const lastIndex = next ? cat.cycleAt(next.start, helionLevel).cycle - 1n : lastPentad ? cat.cycleAt(lastPentad.end - 1n, helionLevel).cycle : null;
  const endN = lastIndex === null ? null : endNumber(frc, cat, lastIndex);
  const first = firstNumber === null ? '' : nameOf(frc, firstNumber).shown;
  const last = endN === null ? '' : nameOf(frc, endN).shown;
  return { first, last, name: joinNames(first, last), tetrads: owned.last - owned.first + 1, firstSync: owned.first, lastSync: owned.last };
}

/** "FRI · 2 OCT 04:34": the day a Pentad starts on (it is about a day long), the core's forms. */
function pentadEarth(frc, start) {
  return `${civilText(frc, start, CivilForm.WEEKDAY)} · ${dayMonthTime(frc, start)}`;
}

/**
 * One Tetrad as the calendar shows it.
 * @returns {CalendarTetrad | null} null when the catalogue holds none of it
 */
function readTetrad(frame, sync, nuclide, runningIndex, earth) {
  const { frc, cat } = frame;
  const helionLevel = frc.unitLevel(Unit.HELION);
  const nuclideLevel = frc.unitLevel(Unit.NUCLIDE);
  const pentads = [];
  let lastIndex = null;
  for (let index = 0; index < 4; index += 1) {
    const pentad = attempt(() => cat.pentadByNumber(sync, index));
    if (!pentad) continue;
    const firstHelion = cat.cycleAt(pentad.start, helionLevel);
    const helions = [];
    // its Helions from the first in the catalogue to its end (the catalogue cuts the first and the last Pentads)
    for (let k = 0; k < pentad.helions; k += 1) {
      const helion = k === 0 ? firstHelion : helionByIndex(frc, cat, firstHelion.cycle + BigInt(k));
      if (!helion || (pentad.end !== null && helion.start >= pentad.end)) break;
      const date = cat.dateAt(helion.start);
      const { shown, meaning, closing } = nameOf(frc, date.eta);
      helions.push(
        Object.freeze({
          cycle: helion.cycle,
          number: date.eta,
          term: frc.formatDateTerm(date, Unit.HELION),
          name: shown,
          meaning,
          closing,
          inside: helion.start >= nuclide.start && (nuclide.end === null || helion.start < nuclide.end),
          running: runningIndex !== null && helion.cycle === runningIndex,
          opensZeta: helion.local === 0,
          start: helion.start,
          earth: earth ? clockMinute(frc, helion.start) : null,
        }),
      );
      lastIndex = helion.cycle;
    }
    if (helions.length === 0) continue;
    pentads.push(
      Object.freeze({
        index: pentad.index,
        mark: frc.formatPentad(pentad, PentadForm.SHORT),
        name: frc.formatPentad(pentad, PentadForm.FULL),
        numeral: frc.formatPentad(pentad, PentadForm.NUMERAL),
        lit: helions.findIndex((helion) => helion.running) + 1,
        count: pentad.helions,
        helions: Object.freeze(helions),
        earth: earth ? pentadEarth(frc, helions[0].start) : null,
      }),
    );
  }
  if (pentads.length === 0) return null;
  const opening = firstPentad(cat, sync);
  const start = opening ? opening.start : null;
  const first = opening ? pentads[0].helions[0].name : '';
  const endN = lastIndex === null ? null : endNumber(frc, cat, lastIndex);
  const end = endN === null ? '' : nameOf(frc, endN).shown;
  const begins = start === null ? null : cat.cycleAt(start, nuclideLevel);
  return Object.freeze({
    sync,
    number: frc.formatCountSigned(sync),
    owned: start !== null && start >= nuclide.start,
    first,
    end,
    name: joinNames(first, end),
    start,
    phase: start === null ? null : dayPhaseState(frc, start),
    pentads: Object.freeze(pentads),
    from: begins ? frc.formatDateTerm(cat.dateAt(begins.start), Unit.NUCLIDE) : '',
    earth: earth && start !== null ? dayMonthTime(frc, start) : null,
  });
}

/** The Delta's Nuclides with their names, kept per Delta (they do not change with the moment inside it). */
const deltas = new Map();
function deltaNuclides(frc, cat, delta) {
  const key = `${cat.series}:${delta.cycle}`;
  let found = deltas.get(key);
  if (!found) {
    if (deltas.size > 32) deltas.clear();
    found = cyclesInside(frc, cat, delta).map((nuclide) => ({ nuclide, named: nuclideName(frc, cat, nuclide) }));
    deltas.set(key, found);
  }
  return found;
}

/** "1 OCT 12:09 – 17 OCT 17:11" */
function spanEarth(frc, start, end) {
  return end === null ? dayMonthTime(frc, start) : `${dayMonthTime(frc, start)} – ${dayMonthTime(frc, end)}`;
}

/**
 * Read the calendar at a frame: the Nuclide of the moment shown (outside the catalogue its first or last one).
 * @param {import('../../model/frame.js').Frame} frame
 * @param {'pure' | 'earth'} mode
 * @param {string} outside the out-of-catalogue text (model/frame.js outOfCatalogueText)
 * @returns {CalendarReading}
 */
export function readCalendar(frame, mode, outside = '') {
  const { frc, cat } = frame;
  const earth = mode === 'earth';
  const nuclideLevel = frc.unitLevel(Unit.NUCLIDE);
  const helionLevel = frc.unitLevel(Unit.HELION);
  const deltaLevel = frc.unitLevel(Unit.DELTA);

  const at = frame.t < cat.first ? cat.first : frame.t >= cat.last ? cat.last - 1n : frame.t;
  let nuclide = frame.inCatalogue ? frame.cycle(nuclideLevel) : cat.cycleAt(at, nuclideLevel);
  // the last Nuclide of the catalogue is cut short at its end: show the one before it
  if (nuclide.clipped && nuclide.cycle > 0n && !frame.inCatalogue) nuclide = cat.cycleByIndex(nuclideLevel, nuclide.cycle - 1n);
  const runningIndex = frame.inCatalogue ? frame.cycle(helionLevel).cycle : null;

  // every Tetrad with a Helion in the Nuclide: from the one its first Helion is in to the one its last is in
  const firstSync = cat.pentadAt(nuclide.start).sync;
  const lastSync = cat.pentadAt(cat.cycleAt((nuclide.end ?? cat.last) - 1n, helionLevel).start).sync;
  const tetrads = [];
  for (let sync = firstSync; sync <= lastSync; sync += 1) {
    const tetrad = readTetrad(frame, sync, nuclide, runningIndex, earth);
    if (tetrad) tetrads.push(tetrad);
  }

  let running = null;
  tetrads.forEach((tetrad, t) =>
    tetrad.pentads.forEach((pentad, p) =>
      pentad.helions.forEach((helion, k) => {
        if (helion.running) running = { tetrad: t, pentad: p, helion: k };
      }),
    ),
  );

  // the Delta it is in, and that Delta's Nuclides by name
  const delta = cat.cycleAt(nuclide.start, deltaLevel);
  const runningNuclide = frame.inCatalogue ? frame.cycle(nuclideLevel).cycle : null;
  const listed = deltaNuclides(frc, cat, delta).map(({ nuclide: each, named }) =>
    Object.freeze({
      cycle: each.cycle,
      term: frc.formatDateTerm(cat.dateAt(each.start), Unit.NUCLIDE),
      place: frc.formatCyclePlace(each),
      first: named?.first ?? '',
      last: named?.last ?? '',
      name: named?.name ?? '',
      tetrads: named?.tetrads ?? 0,
      current: each.cycle === nuclide.cycle,
      running: each.cycle === runningNuclide,
      earth: earth ? spanEarth(frc, each.start, each.end) : null,
    }),
  );
  const shown = listed.find((each) => each.current);
  const named = shown ?? Object.freeze({ cycle: nuclide.cycle, term: frc.formatDateTerm(cat.dateAt(nuclide.start), Unit.NUCLIDE), place: frc.formatCyclePlace(nuclide), first: '', last: '', name: '', tetrads: 0, current: true, running: false, earth: earth ? spanEarth(frc, nuclide.start, nuclide.end) : null });

  // the Tetrad's make-up as the core counts it: 19 Helions, its Pentads' 5 5 5 4
  const symbol = frc.formatUnitSymbol(Unit.HELION);
  const whole = tetrads.find((tetrad) => tetrad.pentads.length === 4);
  const counts = whole ? whole.pentads.map((pentad) => `${pentad.count}${symbol}`).join(' ') : '';
  const subtitle = [`${WORDS.tetrads} ${WORDS.of} ${frc.constants.SYNC_CYCLES}${symbol}`, counts].filter(Boolean).join('  ·  ');
  const owned = tetrads.filter((tetrad) => tetrad.owned);
  const note = !frame.inCatalogue
    ? outside
    : owned.length > 0
      ? `${owned.length} ${owned.length === 1 ? `${WORDS.tetrad} ${WORDS.begins}` : `${WORDS.tetrads} ${WORDS.begin}`}  ·  ${[...new Set([owned[0].number, owned[owned.length - 1].number])].join(' – ')}`
      : '';

  return Object.freeze({
    nuclide: named,
    tetrads: Object.freeze(tetrads),
    running,
    delta: Object.freeze({ term: frc.formatDateTerm(cat.dateAt(delta.start), Unit.DELTA), place: frc.formatCyclePlace(delta), nuclides: Object.freeze(listed) }),
    subtitle,
    note,
    states: QUINARY_STATES,
    inCatalogue: frame.inCatalogue,
  });
}

/**
 * A Tetrad as one sentence for assistive technology, in the words the screen draws: "Tetrad 4 819, Lamech –
 * Admin, solar phase 9 of 48, from ε#6". Pure-safe unless `earth`.
 * @param {CalendarReading} reading
 * @param {CalendarTetrad} tetrad
 */
export function describeTetrad(reading, tetrad, earth) {
  const parts = [`Tetrad ${tetrad.number}`, tetrad.name];
  if (tetrad.phase !== null) parts.push(`${WORDS.solar} ${tetrad.phase} ${WORDS.of} ${reading.states}`);
  if (!tetrad.owned && tetrad.from) parts.push(`${WORDS.from} ${tetrad.from}`);
  if (earth && tetrad.earth) parts.push(`Earth ${tetrad.earth}`);
  return parts.join(', ');
}

/** A Helion as one sentence: "34η, Jesse, gift, now". */
export function describeHelion(helion, earth) {
  const parts = [helion.term, helion.name];
  if (helion.meaning) parts.push(helion.meaning);
  if (helion.running) parts.push(WORDS.now);
  if (earth && helion.earth) parts.push(`Earth ${helion.earth}`);
  return parts.join(', ');
}
