/**
 * diary-reading.js - what the DIARY prints, as data: one Delta (13 Nuclides) laid out for a paper diary (the
 * owner, 2026-12-14). No DOM.
 *
 * THE DIARY IS THE DELTA, HELION BY HELION: ε#1 1η to ε#13 77η, its 1 001 Helions in order, each printed once
 * with room to write (the owner, 2026-12-14: "Tetrads a secondary partition, not a primary one ... 1 – 1001").
 * The sections are the Nuclides, 77 Helions each. The Tetrads (the Sun's syncs, 19 Helions) and their Pentads
 * run across them as the CALENDAR shows them (screens/calendar/calendar-reading.js: every Tetrad with a Helion in
 * the Nuclide), a sheet per Pentad that has a Helion in the section. A Pentad that a Nuclide's (or the Delta's)
 * start cuts has a sheet in both sections; on each, the other section's Helions are carried for the Pentad's
 * shape (`inside` false: printed small and faint, without lines).
 *
 * Everything is the core's or the CALENDAR's reading of the core: the Delta and its Nuclides by index, the
 * Tetrads (solar syncs), Pentads and Helions with their names, terms, dates and Earth words; the four majors'
 * phases at each Nuclide's start (the WAVE's path to now, model/halves.js waveSteps); the glyphs from the shims
 * (the solar phase, model/shim-day-phase.js, as the CALENDAR's yellow glyph; the Nuclide's phase,
 * model/shim-quinary-glyph.js, as the instrument's centre). Pure-safe: `earth` is null throughout in PURE mode.
 */
import { CivilForm, DateForm, Unit } from '../../../lib/fractonica.js';
import { createFrame } from '../../model/frame.js';
import { civilText } from '../../model/earth.js';
import { cyclesInside, waveSteps } from '../../model/halves.js';
import { dayPhaseState } from '../../model/shim-day-phase.js';
import { QUINARY_STATES, quinaryAt, quinaryOdometer } from '../../model/shim-quinary-glyph.js';
import { readCalendar } from '../calendar/calendar-reading.js';

/** The majors whose phase a Nuclide's sheet draws (the NOW screen's four: α β γ δ). */
export const MAJORS = Object.freeze([0, 1, 2, 3]);
/** Layers the reading carries of the path to now (the deepest a wave on paper is drawn). */
export const WAVE_DEPTH = 3;
/** Glyphs of the Delta's phase in a Pentad page's corner (the owner: "2 double stroke digits"). */
export const DELTA_DIGITS = 2;
/** Points of the Earth's path a Helion (the core's: frc_moon_path over a Nuclide with n = 308, SPEC 19). */
export const SKY_POINTS = 4;
/** The Octant's digits on a Pentad's canvas page (the owner, 2026-12-15: "4 single stroke digits"; SPEC 18.2). */
export const OCTANT_GLYPHS = 4;
/** Pages of the glossary, after the index (an even count: the Nuclides' sheets still begin on a right-hand page). */
export const GLOSSARY_PAGES = 8;

/** Words of the diary (engraved where they are printed). */
export const WORDS = Object.freeze({
  title: 'diary',
  index: 'index',
  glossary: 'glossary',
  nuclide: 'nuclide',
  nuclides: 'nuclides',
  tetrad: 'tetrad',
  tetrads: 'tetrads',
  pentads: 'pentads',
  helions: 'helions',
  pages: 'pages',
  page: 'page',
  phase: 'phase',
  solar: 'solar phase',
  of: 'of',
  begins: 'begins',
  notes: 'notes',
  intentions: 'intentions',
  from: 'from',
  into: 'into',
  earth: 'the earth from the moon',
  digit: 'digit',
  cell: 'cell',
  to: 'to',
});

/**
 * @typedef {object} DiaryHelion
 * @property {bigint} cycle
 * @property {number} number 1..77 in its Nuclide
 * @property {string} term "34η"
 * @property {string} name "Jesse" ("YHWH" for the 77th)
 * @property {string} meaning "gift"
 * @property {boolean} closing the 77th
 * @property {boolean} opensZeta the first of a ζ
 * @property {string} opens "ε#8" where this Helion opens a Nuclide (its number is 1), "δ#3" where it opens a Delta,
 *   else ''
 * @property {boolean} inside it is in the section's Nuclide (else carried from the one before or after it)
 * @property {number} solar the solar phase of its start, 0..47 (the CALENDAR's yellow glyph)
 * @property {number} phase its Nuclide's phase at its start, 0..47 (the instrument's centre glyph at ε)
 * @property {string | null} earth "04:34"; null in PURE mode
 */

/**
 * @typedef {object} DiaryPentad
 * @property {number} index 0..3 (3 the Hypopentad)
 * @property {string} name "Pentad II", "Hypopentad"
 * @property {string} numeral "II" ('' for the Hypopentad)
 * @property {number} count 5, or 4 for the Hypopentad (the core's)
 * @property {DiaryHelion[]} helions all of its Helions, the section's and any carried
 * @property {number} own how many of them are the section's (0: a Pentad of the Tetrad outside it, no sheet here)
 * @property {string} date "α#6 β#4 γ#4 δ#2 ε#7 34η": the date of its first Helion in the section
 * @property {string} range "34η – 38η" ("ε#7 76η – ε#8 3η" across a Nuclide's end)
 * @property {{ cycle: bigint, term: string, numbers: number[] }} grid the section's Nuclide and the numbers of this
 *   Pentad's Helions in it (the 7 × 11 grid of the sheet's back)
 * @property {number[]} delta the Delta's phase at its first Helion in the section, two glyph states (0..47 each),
 *   coarsest first: the corner of its page
 * @property {bigint} start its first Helion in the section begins: the instant of its date, its corner and its
 *   mirrored Earths (SPEC 19)
 * @property {number[] | null} octant the Octant's first OCTANT_GLYPHS octal digits at `start` (the core's, SPEC 18.2),
 *   each drawn as the one-stroke glyph of that state (0 1 2 1• 0• −1• −2 −1); null outside the catalogue
 * @property {string | null} earth "FRI · 2 OCT 04:34"; null in PURE mode
 */

/**
 * @typedef {object} DiaryTetrad
 * @property {number} sync
 * @property {string} number "4 819"
 * @property {string} name "Lamech – Admin"
 * @property {number | null} phase the solar phase of its start, 0..47
 * @property {boolean} owned it begins in the section's Nuclide
 * @property {string} from where it begins when it runs in, "ε#6" ("δ#1 ε#13" in the Delta before), else ''
 * @property {string} into where it runs on to past the section's end, "ε#8" ("δ#3 ε#1"), else ''
 * @property {DiaryPentad[]} pentads all four (`own` 0 for those outside the section)
 * @property {string | null} earth
 */

/**
 * @typedef {object} DiaryPhase the phase of a major at a Nuclide's start
 * @property {number} level 0..3
 * @property {string} letter "α"
 * @property {string} term "α#6"
 * @property {string} name "Alpha Hexafracton"
 * @property {string} place "6 of 18"
 * @property {string} quarter "Valley": the quarter it is in (as NOW's majors)
 * @property {number} glyph 0..47
 * @property {number} fraction its phase, 0..1 (the core's `fraction`, to draw)
 * @property {number} local the Nuclide's place among the level's children's children (only δ uses it: 0..12)
 * @property {{ half: 0 | 1, progress: number, steps: { local: number, progress: number }[] } | null} now the
 *   WAVE's path to the Nuclide's start (model/halves.js waveSteps)
 */

/**
 * @typedef {object} DiaryNuclide
 * @property {bigint} cycle
 * @property {number} local 0..12, its place in the Delta
 * @property {string} term "ε#7"
 * @property {string} place "7 of 13"
 * @property {string} name "Lamech – Methuselah"
 * @property {DiaryTetrad[]} tetrads every Tetrad with a Helion in it (five: the one running in, those that begin in it)
 * @property {DiaryPhase[]} phases α β γ δ at its start (its sheet draws δ: the others stay through a Delta)
 * @property {DiarySky | null} sky the Earth's path through the Moon's frame over the Nuclide (null where the core's
 *   astronomy has no answer)
 * @property {string | null} earth its span, "1 OCT 12:09 – 17 OCT 17:11"; null in PURE mode
 */

/**
 * @typedef {object} DiarySky the Earth seen from the Moon through a Nuclide (SPEC 19): the core's libration
 * @property {Float32Array} path l, b pairs (degrees) at `points` a Helion from its start to its end, both included
 * @property {number} points SKY_POINTS
 * @property {number} helions how many Helions it spans (77)
 * @property {{ cell: number, col: number, row: number }} first the frame's cell at its start
 * @property {{ cell: number, col: number, row: number }} last the cell at its end
 * @property {bigint} start the Nuclide's start (the Earth drawn there)
 */

/**
 * @typedef {object} Diary
 * @property {{ cycle: bigint, term: string, name: string, place: string, date: string, factor: number }} delta
 * @property {DiaryNuclide[]} nuclides
 * @property {{ nuclides: number, tetrads: number, pentads: number, helions: number }} counts the Tetrads and Pentads
 *   with a Helion in the Delta (each once), its Helions (1 001)
 * @property {string | null} earth the span it covers, "2 OCT 2026 – 30 APR 2027"; null in PURE mode
 * @property {number} states 48
 * @property {boolean} inCatalogue the moment shown is in the catalogue (else the nearest Delta is printed)
 * @property {bigint | null} start the first Nuclide's start: the cover's mirrored Earths (SPEC 19)
 */

/** "δ#2 · 2 OCT 2026" style: the day an instant falls on, with its year (EARTH). */
const dayOf = (frc, t) => civilText(frc, t, CivilForm.DAY_MONTH_YEAR);

/** The phases of the four majors at an instant (a Nuclide's start). */
function readPhases(frc, cat, start, nuclide) {
  const frame = createFrame(frc, cat, start);
  if (!frame.inCatalogue) return [];
  const date = frame.date();
  return MAJORS.map((level) => {
    const cycle = frame.cycle(level);
    return Object.freeze({
      level,
      letter: frc.formatLevelName(level),
      term: frc.formatDateTerm(date, frc.unitOfLevel(level)),
      name: frc.formatCycleName(level, cycle.cycle),
      place: frc.formatCyclePlace(cycle),
      quarter: frc.formatQuarter(cycle.quarter),
      glyph: frame.quinary(level).state,
      fraction: cycle.fraction,
      local: nuclide.local,
      now: waveSteps(frame, level, WAVE_DEPTH),
    });
  });
}

/** "ε#8", or "δ#3 ε#1" for a Nuclide of another Delta than the diary's: where an instant falls. */
function placeOf(frc, cat, t, deltaCycle) {
  const date = cat.dateAt(t);
  const nuclide = frc.formatDateTerm(date, Unit.NUCLIDE);
  const delta = cat.cycleAt(t, frc.unitLevel(Unit.DELTA));
  return delta.cycle === deltaCycle ? nuclide : `${frc.formatDateTerm(date, Unit.DELTA)} ${nuclide}`;
}

/** One Pentad of the CALENDAR's reading as the diary prints it, in the section of `nuclide` (a CalendarNuclide). */
function readPentad(frc, cat, pentad, earth, nuclide) {
  const nuclideLevel = frc.unitLevel(Unit.NUCLIDE);
  const deltaLevel = frc.unitLevel(Unit.DELTA);
  const nuclideTerm = (t) => frc.formatDateTerm(cat.dateAt(t), Unit.NUCLIDE);
  const helions = pentad.helions.map((helion) => {
    // a Helion numbered 1 opens a Nuclide, and the first of a Delta opens the Delta
    const opensDelta = helion.number === 1 && cat.cycleAt(helion.start, deltaLevel).start === helion.start;
    return Object.freeze({
      cycle: helion.cycle,
      number: helion.number,
      term: helion.term,
      name: helion.name,
      meaning: helion.meaning,
      closing: helion.closing,
      opensZeta: helion.opensZeta,
      opens: helion.number !== 1 ? '' : opensDelta ? frc.formatDateTerm(cat.dateAt(helion.start), Unit.DELTA) : nuclideTerm(helion.start),
      inside: helion.inside,
      solar: dayPhaseState(frc, helion.start),
      phase: quinaryAt(cat, nuclideLevel, cat.cycleAt(helion.start, nuclideLevel)).state,
      earth: earth ? helion.earth : null,
    });
  });
  const first = pentad.helions[0];
  const last = pentad.helions[pentad.helions.length - 1];
  // its date and the Delta's phase in its corner: at its first Helion in the section
  const opening = pentad.helions.find((helion) => helion.inside) ?? first;
  const delta = quinaryOdometer(cat, deltaLevel, cat.cycleAt(opening.start, deltaLevel), DELTA_DIGITS).digits;
  const firstTerm = nuclideTerm(first.start);
  const lastTerm = nuclideTerm(last.start);
  const range = first === last ? first.term : firstTerm === lastTerm ? `${first.term} – ${last.term}` : `${firstTerm} ${first.term} – ${lastTerm} ${last.term}`;
  const numbers = helions.filter((helion) => helion.inside).map((helion) => helion.number);
  return Object.freeze({
    index: pentad.index,
    name: pentad.name,
    numeral: pentad.numeral,
    count: pentad.count,
    helions: Object.freeze(helions),
    own: numbers.length,
    date: frc.formatDate(cat.dateAt(opening.start), DateForm.SHORT_LETTERS, Unit.HELION),
    range,
    grid: Object.freeze({ cycle: nuclide.cycle, term: nuclide.term, numbers: Object.freeze(numbers) }),
    delta: Object.freeze(delta),
    start: opening.start,
    octant: octantDigits(frc, cat, opening.start),
    earth: earth ? pentad.earth : null,
  });
}

/** The Octant's first OCTANT_GLYPHS digits at t (the core's, SPEC 18), or null where it has none. */
function octantDigits(frc, cat, t) {
  try {
    const { value } = cat.octantAt(t);
    return Object.freeze(Array.from({ length: OCTANT_GLYPHS }, (_, k) => frc.octantDigit(value, k + 1)));
  } catch {
    return null;
  }
}

/**
 * The Earth's path through the Moon's frame from `start` to `end`, `helions` Helions at `points` a Helion (the
 * core's, SPEC 19), or null outside its astronomy.
 */
function readSky(frc, start, end, helions, points) {
  if (start === null || end === null || helions === 0) return null;
  try {
    const path = frc.moonPath(start, end, helions * points);
    const cellAt = (k) => {
      const { cell, col, row } = frc.moonCell(path[2 * k], path[2 * k + 1]);
      return Object.freeze({ cell, col, row });
    };
    return Object.freeze({ path, points, helions, first: cellAt(0), last: cellAt(path.length / 2 - 1), start });
  } catch {
    return null;
  }
}

/** The diary's reading of a Delta, kept per Delta, mode and zone (it does not change inside it). */
const kept = new Map();

/**
 * Read the diary of the Delta that holds the moment shown (outside the catalogue: the nearest whole one).
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 * @param {import('../../../lib/fractonica.js').Catalogue} cat
 * @param {bigint} t the moment shown
 * @param {'pure' | 'earth'} mode
 * @returns {Diary}
 */
export function readDiary(frc, cat, t, mode) {
  const earth = mode === 'earth';
  const deltaLevel = frc.unitLevel(Unit.DELTA);
  const inCatalogue = cat.contains(t);
  const at = t < cat.first ? cat.first : t >= cat.last ? cat.last - 1n : t;
  let delta = cat.cycleAt(at, deltaLevel);
  // the last Delta of the catalogue is cut short: outside it, print the one before
  if (delta.clipped && !inCatalogue && delta.cycle > 0n && t >= cat.last) delta = cat.cycleByIndex(deltaLevel, delta.cycle - 1n);
  const zone = earth ? frc.utcOffsetSeconds(delta.start) : 0;
  const key = `${cat.series}:${delta.cycle}:${mode}:${zone}:${inCatalogue}`;
  const found = kept.get(key);
  if (found) return found;
  if (kept.size > 8) kept.clear();

  const nuclides = [];
  for (const nuclide of cyclesInside(frc, cat, delta)) {
    if (nuclide.start === null || !cat.contains(nuclide.start)) continue;
    const calendar = readCalendar(createFrame(frc, cat, nuclide.start), mode);
    const section = { cycle: nuclide.cycle, term: calendar.nuclide.term };
    // every Tetrad with a Helion in the Nuclide: the one running in, those that begin in it
    const tetrads = calendar.tetrads.map((tetrad) => {
      const helions = tetrad.pentads.flatMap((pentad) => pentad.helions);
      const last = helions[helions.length - 1];
      return Object.freeze({
        sync: tetrad.sync,
        number: tetrad.number,
        name: tetrad.name,
        phase: tetrad.phase,
        owned: tetrad.owned,
        from: tetrad.owned ? '' : placeOf(frc, cat, helions[0].start, delta.cycle),
        into: last.inside ? '' : placeOf(frc, cat, last.start, delta.cycle),
        pentads: Object.freeze(tetrad.pentads.map((pentad) => readPentad(frc, cat, pentad, earth, section))),
        earth: earth ? tetrad.earth : null,
      });
    });
    nuclides.push(
      Object.freeze({
        cycle: nuclide.cycle,
        local: nuclide.local,
        term: calendar.nuclide.term,
        place: calendar.nuclide.place,
        name: calendar.nuclide.name,
        tetrads: Object.freeze(tetrads),
        phases: Object.freeze(readPhases(frc, cat, nuclide.start, nuclide)),
        sky: readSky(frc, nuclide.start, nuclide.end, frc.unitParts(Unit.NUCLIDE), SKY_POINTS),
        earth: earth ? calendar.nuclide.earth : null,
      }),
    );
  }

  // the Tetrads and Pentads with a Helion in the Delta, each once (one cut by a Nuclide's start is in two sections)
  const syncs = new Set();
  const pentadKeys = new Set();
  let helions = 0;
  for (const nuclide of nuclides) {
    for (const tetrad of nuclide.tetrads) {
      for (const pentad of tetrad.pentads) {
        if (pentad.own === 0) continue;
        syncs.add(tetrad.sync);
        pentadKeys.add(`${tetrad.sync}.${pentad.index}`);
        helions += pentad.own;
      }
    }
  }
  let span = null;
  let start = null;
  if (nuclides.length) {
    const from = cat.cycleByIndex(frc.unitLevel(Unit.NUCLIDE), nuclides[0].cycle).start;
    const to = cat.cycleByIndex(frc.unitLevel(Unit.NUCLIDE), nuclides[nuclides.length - 1].cycle).end;
    if (earth) span = to === null ? dayOf(frc, from) : `${dayOf(frc, from)} – ${dayOf(frc, to - 1n)}`;
    start = from;
  }
  const reading = Object.freeze({
    delta: Object.freeze({
      cycle: delta.cycle,
      term: frc.formatDateTerm(cat.dateAt(delta.start), Unit.DELTA),
      name: frc.formatCycleName(deltaLevel, delta.cycle),
      place: frc.formatCyclePlace(delta),
      date: frc.formatDate(cat.dateAt(delta.start), DateForm.LETTERS, Unit.DELTA),
      factor: frc.factor(deltaLevel),
    }),
    nuclides: Object.freeze(nuclides),
    counts: Object.freeze({ nuclides: nuclides.length, tetrads: syncs.size, pentads: pentadKeys.size, helions }),
    earth: span,
    start,
    states: QUINARY_STATES,
    inCatalogue,
  });
  kept.set(key, reading);
  return reading;
}

/**
 * The diary's pages in reading order, as data: the cover, the index, the glossary, then per Nuclide its sheet
 * (front: the phases, back: its Tetrads) and a sheet per Pentad with a Helion in it (front: its Helions, back: the
 * canvas and the grid). Every sheet is two pages, so every front is a right-hand page (odd number).
 * @param {Diary} diary
 * @returns {{ pages: DiaryPage[], nuclidePages: number[], glossaryPage: number }} nuclidePages[i]: the page number
 *   of Nuclide i's sheet; glossaryPage: the glossary's first page
 * @typedef {{ kind: 'cover' | 'index' | 'glossary' | 'nuclide' | 'tetrads' | 'pentad' | 'canvas' | 'notes',
 *   number: number, nuclide: number, part?: number, tetrad?: number, pentad?: number }} DiaryPage `nuclide` is the
 *   section (-1 before the first); `part` the glossary's page, 0..GLOSSARY_PAGES - 1
 */
export function diaryPages(diary) {
  const pages = [];
  const add = (page) => pages.push(Object.freeze({ ...page, number: pages.length + 1 }));
  add({ kind: 'cover', nuclide: -1 });
  add({ kind: 'index', nuclide: -1 });
  const glossaryPage = pages.length + 1;
  for (let part = 0; part < GLOSSARY_PAGES; part += 1) add({ kind: 'glossary', part, nuclide: -1 });
  const nuclidePages = [];
  diary.nuclides.forEach((nuclide, n) => {
    nuclidePages.push(pages.length + 1);
    add({ kind: 'nuclide', nuclide: n });
    add({ kind: 'tetrads', nuclide: n });
    nuclide.tetrads.forEach((tetrad, t) =>
      tetrad.pentads.forEach((pentad, p) => {
        if (pentad.own === 0) return;
        add({ kind: 'pentad', nuclide: n, tetrad: t, pentad: p });
        add({ kind: 'canvas', nuclide: n, tetrad: t, pentad: p });
      }),
    );
  });
  return { pages, nuclidePages, glossaryPage };
}

/** Pages to make `count` up to `padded`: notes pages at the end of the last section. */
export function notesPages(count, padded, nuclide) {
  return Array.from({ length: Math.max(0, padded - count) }, (_, k) => Object.freeze({ kind: 'notes', nuclide, number: count + k + 1 }));
}
