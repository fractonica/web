/**
 * diary-glossary.js - the DIARY's glossary as data (the owner, 2026-12-14: "glossary in the beginning with
 * alphabet, sequence, lens, ladder and general description of the calendar system"). No DOM; drawn by
 * diary-glossary-pages.js on the eight pages after the index:
 *
 *   1  the calendar      what Fractonica is and how a moment is said, and what this diary holds
 *   2  the sequence      the eight factors, and the ladder of levels they make (α to ν, a row each)
 *   3  the names         the 77 Helion names of a Nuclide in its 7 ζ of 11 (the SEQUENCE screen's list)
 *   4  the alphabet      the quinary glyph: its five digits, a cycle's 48 states, two glyphs as an odometer
 *   5  the lens          one cycle read: its quarters and their thresholds, as a ring (the LENS) and as a wave
 *   6  the octant        what the Octant is (SPEC 18) and how its digits read; how long a state of the canvas
 *                        page's four lasts
 *   7  the octant map    the 64 periods of its first two digits, each where it begins in this diary
 *   8  the pages         what each page of this diary shows, and its colours
 *
 * Every number, letter and name is the core's (factors, unit names and parts, level letters and words, ordinals,
 * quarters, spans, Helion names, the Earth periods in EARTH mode) or a shim's (the glyph states, the names'
 * meanings); the words around them are the diary's. Pure-safe: in PURE mode no Earth word or unit is written (no
 * Earth analogue, no period); EARTH mode adds them.
 */
import { CivilForm, DateForm, LevelKind, Unit } from '../../../lib/fractonica.js';
import { civilText } from '../../model/earth.js';
import { octantPeriods, octantTime, octantValue } from '../../model/shim-octant-period.js';
import { CLOSING_NAME, shownMeaning, shownName, isClosing } from '../../model/shim-helion-meaning.js';
import { QUINARY_STATES, quinaryAtQuarter, quinaryExtreme, quinaryScalarState, quinaryState } from '../../model/shim-quinary-glyph.js';
import { OCTANT_GLYPHS } from './diary-reading.js';

/** The glossary's pages, in order (diary-reading.js GLOSSARY_PAGES of them). */
export const GLOSSARY_PARTS = Object.freeze(['calendar', 'sequence', 'names', 'alphabet', 'lens', 'octant', 'octantMap', 'pages']);

/** Titles of the glossary's sections (engraved where they are printed). */
export const GLOSSARY_TITLES = Object.freeze({
  calendar: 'the calendar',
  sequence: 'the sequence',
  ladder: 'the ladder',
  names: 'the helion names',
  alphabet: 'the alphabet',
  lens: 'the lens',
  octant: 'the octant',
  octantMap: 'the octant map',
  pages: 'the pages',
});

/** Digits of an Octant's reading the glossary measures (the canvas page's four), and the map's (its 64 periods). */
const OCTANT_MAP_DIGITS = 2;

/**
 * @typedef {object} LadderRow
 * @property {number} level
 * @property {string} letter "η"
 * @property {string} word "Helion" (the unit's name), or the level's word where it is no unit: "Zeta"
 * @property {'major' | 'unit' | 'between'} kind
 * @property {string} holds "9 θ": its children
 * @property {string} inParent "11 in ζ"
 * @property {string} length "1 001η" down to the Helion, then the core's span: "4ι", "13ν"
 * @property {string | null} earth "5.052 h"; null in PURE mode
 */

/**
 * @typedef {object} Glossary
 * @property {string[]} calendar the paragraphs of page 1
 * @property {{ factors: { letter: string, factor: number }[], text: string, after: string, repeats: string }} sequence
 *   the eight factors between the letters α .. ι; `after` the letter the next round starts from; `repeats` its words
 * @property {LadderRow[]} ladder α to ν
 * @property {string} beyond what the ladder holds below the Blink
 * @property {{ number: number, term: string, name: string, meaning: string, closing: boolean }[][]} names the 77
 *   names in columns of a ζ each
 * @property {string} namesSource
 * @property {{ values: { value: number, state: number }[], one: number, quarters: { word: string, states: number[] }[],
 *   states: number, extreme: number }} alphabet the five one-stroke digits; the 48 states of a cycle by quarter
 * @property {string[]} alphabetText
 * @property {{ states: number[], words: string } | null} example the Delta's phase at the diary's first Pentad, as its corner shows it
 * @property {{ word: string, state: number, fraction: number }[]} thresholds the start and the four thresholds of a cycle
 * @property {string[]} lensText
 * @property {{ title: string, text: string }[]} pages what each page shows
 * @property {OctantGlossary | null} octant the Octant (SPEC 18) and the map of its 64 periods through this diary;
 *   null where the core has no Octant for it
 */

/**
 * @typedef {object} OctantGlossary
 * @property {string[]} text the paragraphs of its page
 * @property {{ digit: number, span: string, earth: string | null }[]} digits how long one state of digits 1 .. 4 lasts
 * @property {string[]} mapText the map's note
 * @property {(OctantCell | null)[]} cells the 64 periods of the first two digits, 8 × first + second; null where this
 *   diary does not reach it
 *
 * @typedef {object} OctantCell
 * @property {number[]} digits [first, second]
 * @property {string} octant the Octant's ordinal ("414")
 * @property {string} place where it begins: its Nuclide ("ε#7"; "δ#1 ε#13" in the Delta before)
 * @property {string} helion and Helion ("34η")
 * @property {boolean} before it began before the diary (it is running at its start)
 * @property {{ nuclide: number, tetrad: number, pentad: number } | null} sheet the sheet of its first Helion in
 *   the diary (its page: diary-pages.js context.pentadPages)
 * @property {string | null} earth the day it begins, "1 OCT" (EARTH)
 */

const plural = (frc, unit) => frc.formatUnitName(unit, true);
const name = (frc, unit) => frc.formatUnitName(unit);

/** What a level of the ladder is called: its unit's name, else its level word ("Zeta"). */
function levelWord(frc, level) {
  const unit = frc.unitOfLevel(level);
  return unit === null ? frc.formatLevelWord(level) : name(frc, unit);
}

/** "7 ζ of 11 Helions": a unit's parts through the level between (or "13 Nuclides" for a major). */
function holdsInWords(frc, unit) {
  const level = frc.unitLevel(unit);
  const child = frc.unitOfLevel(level + 1);
  if (child !== null) return `${frc.factor(level)} ${plural(frc, child)}`;
  return `${frc.factor(level)} ${frc.formatLevelName(level + 1)} of ${frc.factor(level + 1)} ${plural(frc, frc.unitOfLevel(level + 2))}`;
}

/**
 * Read the glossary of a diary.
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 * @param {import('../../../lib/fractonica.js').Catalogue} cat
 * @param {import('./diary-reading.js').Diary} diary
 * @param {'pure' | 'earth'} mode
 * @param {{ glyph?: 'solar' | 'phase', tabs?: boolean }} [paper] the screen's settings the pages are told with
 * @returns {Glossary}
 */
export function readGlossary(frc, cat, diary, mode, { glyph = 'solar', tabs = true } = {}) {
  const earth = mode === 'earth';
  const L = (unit) => frc.unitLevel(unit);
  const letter = (level) => frc.formatLevelName(level);
  const count = (n) => frc.formatCount(n);
  const signed = (n) => frc.formatCountSigned(n);
  const sequenceLength = frc.constants.SEQUENCE_LENGTH;
  const factors = Array.from({ length: sequenceLength }, (_, level) => ({ letter: letter(level), factor: frc.factor(level) }));
  const sequenceText = factors.map((f) => f.factor).join(' ');
  const quarters = [0, 1, 2, 3].map((q) => frc.formatQuarter(q));
  const between = [];
  for (let level = L(Unit.NUCLIDE); level < L(Unit.BLINK); level += 1) if (frc.levelKind(level) === LevelKind.BETWEEN) between.push(letter(level));
  // a whole Tetrad's Pentads (for their names), and the diary's first Pentad sheet
  const tetrad = diary.nuclides.flatMap((nuclide) => nuclide.tetrads).find((one) => one.pentads.length === 4);
  const pentads = tetrad ? tetrad.pentads : [];
  const firstPentad = diary.nuclides.flatMap((nuclide) => nuclide.tetrads.flatMap((one) => one.pentads)).find((pentad) => pentad.own > 0);
  const helions = frc.unitParts(Unit.NUCLIDE);
  const firstName = shownName(frc, 1);
  let lastNumber = helions;
  while (lastNumber > 1 && !isClosing(frc, lastNumber)) lastNumber -= 1;
  const nuclideLevel = L(Unit.NUCLIDE);

  /* ---- page 1: the calendar ---- */
  const majors = [Unit.ALPHA, Unit.BETA, Unit.GAMMA, Unit.DELTA].map((unit) => name(frc, unit));
  const minors = [
    [Unit.NUCLIDE, Unit.DELTA],
    [Unit.HELION, Unit.NUCLIDE],
    [Unit.PREON, Unit.HELION],
    [Unit.FLAVON, Unit.PREON],
    [Unit.BLINK, Unit.FLAVON],
  ].map(([unit, parent]) => `the ${name(frc, unit)} (${letter(L(unit))}, ${count(frc.unitParts(parent))} in a ${name(frc, parent)})`);
  const fives = pentads.slice(0, -1).map((pentad) => pentad.name);
  const pentadWords = pentads.length
    ? `${fives.slice(0, -1).join(', ')} and ${fives[fives.length - 1]} of ${count(pentads[0].count)} ${plural(frc, Unit.HELION)} each, and the ${pentads[pentads.length - 1].name} of ${count(pentads[pentads.length - 1].count)}`
    : '';
  const eta = letter(L(Unit.HELION));
  const firstTerm = diary.nuclides[0]?.term ?? '';
  const lastTerm = diary.nuclides[diary.nuclides.length - 1]?.term ?? '';
  const calendar = [
    `Fractonica is a calendar and a clock counted from eclipses. Its measure is the Saros, the interval after which an eclipse returns: the greatest eclipses of one series, Solar Saros ${cat.series}, anchor it, and the time between two of them is divided evenly. Each interval keeps its own length, so the clock agrees with every eclipse exactly.`,
    `An ${majors[0]} spans four Saros. Every cycle holds a fixed number of shorter ones, by a sequence of ${count(sequenceLength)} factors repeated all the way down: ${sequenceText}. So an ${majors[0]} holds ${holdsInWords(frc, Unit.ALPHA)}, a ${majors[1]} ${holdsInWords(frc, Unit.BETA)}, a ${majors[2]} ${holdsInWords(frc, Unit.GAMMA)} and a ${majors[3]} ${holdsInWords(frc, Unit.DELTA)}; a ${name(frc, Unit.NUCLIDE)} holds ${holdsInWords(frc, Unit.NUCLIDE)}, and a ${name(frc, Unit.HELION)} ${holdsInWords(frc, Unit.HELION)}.`,
    `The four major periods, ${majors.slice(0, 3).join(', ')} and ${majors[3]}, are said in words: each by its place in its parent (${[1, 2, 3].map((n) => frc.formatOrdinal(n)).join(', ')} and on) and by the quarter it is in, named by the threshold that ends it: ${quarters.slice(0, 3).join(', ')} or ${quarters[3]}. This diary's ${majors[3]}, ${diary.delta.name}, is ${diary.delta.place} in its ${majors[2]}.`,
    `Below the ${majors[3]} the units are said in letters and counts, on every other letter: ${minors.slice(0, -1).join(', ')} and ${minors[minors.length - 1]}, the finest, one tick of real time. The letters between (${between.join(' ')}) are cycles with no names of their own.${earth ? ` The ${name(frc, Unit.HELION)}, ${name(frc, Unit.PREON)} and ${name(frc, Unit.FLAVON)} are used as hours, minutes and seconds are; a ${name(frc, Unit.NUCLIDE)} is about a week, a ${majors[3]} about a month.` : ''}`,
    `A date is written from the largest period down, each by its place: the majors in their parents, the ${name(frc, Unit.NUCLIDE)} in its ${majors[3]} (${letter(nuclideLevel)}#1 to ${letter(nuclideLevel)}#${count(frc.unitParts(Unit.DELTA))}), the ${name(frc, Unit.HELION)} by its number in its ${name(frc, Unit.NUCLIDE)} (1${letter(L(Unit.HELION))} to ${count(helions)}${letter(L(Unit.HELION))}), then the ${plural(frc, Unit.PREON)}, ${plural(frc, Unit.FLAVON)} and ${plural(frc, Unit.BLINK)} completed.${firstPentad ? ` This diary begins at ${frc.formatDate(cat.dateAt(firstPentad.start), DateForm.LETTERS, Unit.HELION)}.` : ''}`,
    `The ${name(frc, Unit.HELION)} locks to the Sun: ${count(frc.constants.SYNC_CYCLES)} ${plural(frc, Unit.HELION)}, a Tetrad, bring the Sun back to the same place in the sky. A Tetrad is cut on whole ${plural(frc, Unit.HELION)} into four Pentads, ${pentadWords}; each Pentad begins a quarter ${name(frc, Unit.HELION)} later in the Sun's round, and the short ${pentads[pentads.length - 1]?.name ?? 'Hypopentad'} brings it back. Tetrads and ${plural(frc, Unit.NUCLIDE)} are named by the ${plural(frc, Unit.HELION)} they run between.`,
    `Each of the ${count(helions)} ${plural(frc, Unit.HELION)} of a ${name(frc, Unit.NUCLIDE)} bears a name: the generations of Luke 3.23–38, from ${firstName} to ${frc.formatHelionName(lastNumber)}. The same names come round in every ${name(frc, Unit.NUCLIDE)}, so a name says which ${name(frc, Unit.HELION)} of its ${name(frc, Unit.NUCLIDE)} it is; the last is written ${CLOSING_NAME}, ${shownMeaning(frc, lastNumber)}.`,
    `This diary holds one ${majors[3]}, ${diary.delta.term} ${diary.delta.name}: its ${count(diary.counts.nuclides)} ${plural(frc, Unit.NUCLIDE)} and their ${count(diary.counts.helions)} ${plural(frc, Unit.HELION)}, one after another${firstTerm && lastTerm ? ` from ${firstTerm} 1${eta} to ${lastTerm} ${count(helions)}${eta}` : ''}${diary.earth ? ` (${diary.earth})` : ''}. The ${plural(frc, Unit.NUCLIDE)} are its sections; the Tetrads and Pentads run across them, ${count(diary.counts.tetrads)} Tetrads and ${count(diary.counts.pentads)} Pentads with ${plural(frc, Unit.HELION)} in it. Each ${name(frc, Unit.NUCLIDE)} opens with a sheet of its phases and its Tetrads; then each Pentad has a sheet of its own: its ${plural(frc, Unit.HELION)} on the front, with lines to write on, and on the back a canvas and the ${name(frc, Unit.NUCLIDE)}'s grid of ${frc.factor(nuclideLevel)} ${letter(nuclideLevel + 1)} by ${frc.factor(nuclideLevel + 1)} ${letter(nuclideLevel + 2)}, the Pentad's cells marked. A Pentad that a ${name(frc, Unit.NUCLIDE)}'s start cuts in two has a sheet in both sections, the other section's ${plural(frc, Unit.HELION)} small and faint on it, so every ${name(frc, Unit.HELION)} has one place to be written.`,
  ];

  /* ---- page 2: the sequence and the ladder ---- */
  const interval = earth ? cat.intervalAt(cat.cycleByIndex(L(Unit.DELTA), diary.delta.cycle).start) ?? cat.intervalMean() : null;
  const helionLevel = L(Unit.HELION);
  const ladder = [];
  for (let level = 0; level <= L(Unit.BLINK); level += 1) {
    const kind = frc.levelKind(level);
    ladder.push(
      Object.freeze({
        level,
        letter: letter(level),
        word: levelWord(frc, level),
        kind: kind === LevelKind.MAJOR ? 'major' : kind === LevelKind.UNIT ? 'unit' : 'between',
        holds: frc.formatLevelChildren(level),
        inParent: level > 0 ? frc.formatLevelInParent(level) : '',
        length: level <= helionLevel ? frc.formatLevelInUnit(level, Unit.HELION) : frc.formatSpan(frc.spanOfLevel(level)),
        earth: interval ? frc.formatPeriod(level, interval) : null,
      }),
    );
  }
  const deepest = frc.constants.LEVEL_COUNT - 1;
  const beyond = `Below the ${name(frc, Unit.BLINK)} the ladder goes on, the sequence repeating, the letters starting again after ω with a number (α1, β1, …): ${count(frc.constants.LEVEL_COUNT)} levels in all, down to ${letter(deepest)}. Only every other level below the ${majors[3]} is a unit; the length of each level is said in the unit it is a whole number of.`;

  /* ---- page 3: the names ---- */
  const zeta = frc.factor(nuclideLevel + 1);
  const names = [];
  for (let number = 1; number <= helions; number += 1) {
    const column = Math.floor((number - 1) / zeta);
    names[column] ??= [];
    names[column].push(
      Object.freeze({
        number,
        term: `${number}${letter(helionLevel)}`,
        name: shownName(frc, number) ?? '',
        meaning: shownMeaning(frc, number) ?? '',
        closing: isClosing(frc, number),
      }),
    );
  }

  /* ---- page 4: the alphabet and the lens ---- */
  const one = quinaryExtreme(1);
  const extreme = quinaryExtreme(2);
  const values = [];
  for (let value = -one; value <= one; value += 1) values.push({ value, state: quinaryScalarState(value, 1) });
  // a quarter holds the M states from the threshold before it (the shim's: 0, 12, 24, 36)
  const alphabet = {
    values,
    one,
    quarters: quarters.map((word, q) => ({ word, states: Array.from({ length: extreme }, (_, k) => (q === 0 ? 0 : quinaryAtQuarter(q - 1)) + k) })),
    states: QUINARY_STATES,
    extreme,
  };
  const alphabetText = [
    `A glyph is a stem with a digit at each end. A digit is one of five, from ${signed(-one)} to ${one}: a bar across the stem is 0, an arc bulging out 1, an arc bulging in ${one}; on the left of the stem they count up, on the right down. The top digit counts ones and the bottom one fives, so a glyph holds the numbers from ${signed(-extreme)} to ${extreme}.`,
    `A glyph also tells a cycle's phase, in ${count(QUINARY_STATES)} states: it rises from 0 to ${extreme} at the ${quarters[0]}, falls with a dot through 0 at the ${quarters[1]} to ${signed(-extreme)} at the ${quarters[2]}, and rises again to 0 at the ${quarters[3]}. The dot marks the falling half, so a number met twice in a cycle is told apart.`,
    `Two glyphs side by side are an odometer: the right one runs through all ${count(QUINARY_STATES)} states while the left holds one, ${count(QUINARY_STATES)} × ${count(QUINARY_STATES)} states in all; the left one alone is the cycle's glyph. The corner of each Pentad's page shows the ${majors[3]}'s phase this way, at the Pentad's first ${name(frc, Unit.HELION)}. The yellow glyph beside a ${name(frc, Unit.HELION)} is the Sun's phase at its start: where the Sun is in its round.`,
  ];
  const thresholds = [
    { word: 'start', state: 0, fraction: 0 },
    ...quarters.map((word, q) => ({ word, state: quinaryAtQuarter(q), fraction: (q + 1) / 4 })),
  ];
  const lensText = [
    `Every cycle is read the same way, at every level. Its phase runs from its start through three thresholds, the ${quarters[0]}, the ${quarters[1]} and the ${quarters[2]}, to its ${quarters[3]}, where the next begins; each quarter is named by the threshold that ends it, so a cycle in its first quarter is in its ${quarters[0]}. The LENS shows a cycle as a ring read clockwise from the top, its glyph at the centre and the glyph each threshold brings beside it.`,
    `A page draws a cycle as a wave: a half arc above for its rise and fall to the ${quarters[1]}, a half arc below to its ${quarters[3]}, its children riding on it as smaller arcs and theirs on them. What has passed is drawn in green and a point marks where the phase stands; a ${name(frc, Unit.NUCLIDE)}'s sheet draws its ${majors[3]} large, with the ${name(frc, Unit.NUCLIDE)}'s own two arcs in ink.`,
  ];
  /* ---- page 6: the pages ---- */
  const nuclides = count(frc.unitParts(Unit.DELTA));
  const glyphWords =
    glyph === 'phase'
      ? `its ${name(frc, Unit.NUCLIDE)}'s phase at its start in green (the glyph the instrument shows)`
      : `the Sun's phase at its start in yellow`;
  // the one-stroke glyph's eight states, as SPEC 18.2 writes them: 0 1 2 1• 0• −1• −2 −1
  const octalWords = Array.from({ length: 4 * quinaryExtreme(1) }, (_, k) => {
    const state = quinaryState(k, 1);
    return `${state.value < 0 ? '−' : ''}${Math.abs(state.value)}${state.dotted ? '•' : ''}`;
  }).join(' ');
  const pagesText = [
    {
      title: 'the index',
      text: `The cover shows the Earth as the Moon sees it when the ${majors[3]} begins, cut down the middle, each half beside its mirror image. The index names the ${nuclides} ${plural(frc, Unit.NUCLIDE)} of the ${majors[3]}, each with the page it begins on.${tabs ? ` Every page of a ${name(frc, Unit.NUCLIDE)} carries its number at the outer edge, at one of ${nuclides} heights, as the index does: a closed diary opens at a ${name(frc, Unit.NUCLIDE)} by its tab.` : ''}`,
    },
    {
      title: `a ${name(frc, Unit.NUCLIDE)}'s sheet`,
      text: `Each ${name(frc, Unit.NUCLIDE)} opens on a sheet of its own. Its front gives its name, the ${plural(frc, Unit.HELION)} it runs between, and the ${majors[3]}'s phase at its start: its wave, the ${nuclides} ${plural(frc, Unit.NUCLIDE)} named on it and this one's two arcs in ink (${letter(0)}, ${letter(1)} and ${letter(2)} stay the same through the diary, on its cover). Under it is the Earth as an observatory on the Moon sees it through the ${name(frc, Unit.NUCLIDE)}: the Moon's fixed frame of ${count(frc.frame.cells)} by ${count(frc.frame.cells)} cells, the cell it starts in shaded and named by its row and column, its path from the Earth drawn at its start, a tick at each ${name(frc, Unit.HELION)}, a longer one at each ${letter(nuclideLevel + 1)} and an arrow in each ${letter(nuclideLevel + 1)} the way it goes. Each ${name(frc, Unit.NUCLIDE)} draws a shape of its own. Its back lists the Tetrads with ${plural(frc, Unit.HELION)} in it, the one running in from the ${name(frc, Unit.NUCLIDE)} before and those that begin in it, each with the Sun's phase at its start and its four Pentads with their pages (those outside the section faint), and leaves room for intentions.`,
    },
    {
      title: `a Pentad's sheet`,
      text: `Each Pentad has a sheet. Its front gives its date, from the ${majors[3]} down to its first ${name(frc, Unit.HELION)} in the section, its Tetrad, and in the outer corner the ${majors[3]}'s phase there in two glyphs. Beside them is the Earth seen from the Moon at that moment, cut down the middle, each half beside its mirror image, the left half on the left and the right half on the right; the pair changes as the Earth turns${earth ? ', a sign of the time of day' : ''}. Then a section for each ${name(frc, Unit.HELION)}: its number, ${glyphWords} and its name on its first line, and lines to write on. Where a ${name(frc, Unit.NUCLIDE)} or the ${majors[3]} begins inside a Pentad, a rule says so, and the ${plural(frc, Unit.HELION)} on the other side of it, written in their own section, are printed small and faint.`,
    },
    {
      title: 'its back',
      text: `The back of the sheet is a canvas to draw on. In its outer corner stands the Octant's phase at the sheet's date: the Octant counts the cycles of the ${letter(frc.constants.OCTANT_LEVEL)} rung from the series' first eclipse in ${count(frc.constants.OCTANT_DIGITS)} octal digits${earth ? ', and lasts about a year' : ''}; its first ${count(OCTANT_GLYPHS)} digits are drawn as one-stroke glyphs, 0 to 7 as ${octalWords}. Below the canvas is the grid of the ${name(frc, Unit.NUCLIDE)}'s ${count(helions)} ${plural(frc, Unit.HELION)}: ${frc.factor(nuclideLevel)} rows of ${frc.factor(nuclideLevel + 1)}, a row for each ${letter(nuclideLevel + 1)}, the Pentad's own cells in green and the last, ${CLOSING_NAME}'s, numbered in red.`,
    },
    {
      title: 'colours',
      text: `Green is what has passed (on a wave, the arcs elapsed) and what is the Pentad's own; yellow is the Sun; red is the closing name. The pages that fill the last sheet are for notes.`,
    },
  ];
  const example = firstPentad ? { states: [...firstPentad.delta], words: firstPentad.date } : null;
  const octant = readOctantGlossary(frc, cat, diary, earth, { letter, count, octalWords });

  return Object.freeze({
    calendar: Object.freeze(calendar),
    sequence: Object.freeze({ factors: Object.freeze(factors), text: sequenceText, after: letter(sequenceLength), repeats: `then again from ${letter(sequenceLength)}: ${sequenceText} …` }),
    ladder: Object.freeze(ladder),
    beyond,
    names: Object.freeze(names.map((column) => Object.freeze(column))),
    namesSource: `${firstName} to ${CLOSING_NAME}  ·  Luke 3.23–38`,
    alphabet: Object.freeze(alphabet),
    alphabetText: Object.freeze(alphabetText),
    example,
    thresholds: Object.freeze(thresholds),
    lensText: Object.freeze(lensText),
    pages: Object.freeze(pagesText.map((item) => Object.freeze(item))),
    octant,
  });
}

/**
 * The Octant's pages (the owner, 2026-12-15: "Octant glossary that explains how it works and maps 64 periods (first
 * 2 digits rollovers)"): what it is and how its digits read, how long a state of each of the canvas page's four
 * lasts (the core's spans, measured in the Octant the diary begins in), and the 64 periods of its first two
 * digits, each where it begins in this diary. A Delta is shorter than an Octant, so a diary reaches each period at
 * most once, in the Octant it begins in or the next.
 */
function readOctantGlossary(frc, cat, diary, earth, { letter, count, octalWords }) {
  const nuclideLevel = frc.unitLevel(Unit.NUCLIDE);
  const helionLevel = frc.unitLevel(Unit.HELION);
  if (diary.start === null || !diary.nuclides.length) return null;
  const end = cat.cycleByIndex(nuclideLevel, diary.nuclides[diary.nuclides.length - 1].cycle).end;
  let first;
  try {
    first = cat.octantAt(diary.start);
  } catch {
    return null;
  }
  const { OCTANT_LEVEL: level, OCTANT_DIGITS: digits } = frc.constants;
  const ordinal = (index) => frc.formatCount(index + 1);

  // one state of digits 1 .. 4: from the Octant's start to where that digit first reads 1
  const origin = octantTime(frc, cat, first.index, 0n);
  const measured = Array.from({ length: OCTANT_GLYPHS }, (_, k) => {
    const prefix = Array.from({ length: k + 1 }, (_, j) => (j === k ? 1 : 0));
    const to = octantTime(frc, cat, first.index, octantValue(frc, prefix));
    return Object.freeze({ digit: k + 1, span: frc.formatSpan(cat.spanBetween(origin, to)), earth: earth ? frc.formatDuration(Number(to - origin), 2) : null });
  });
  const length = frc.formatSpan(cat.spanBetween(first.start, first.end ?? first.start), 3);

  // the sheets, by the Helion that opens each of their own Helions (where a period begins, its page)
  const sheets = new Map();
  diary.nuclides.forEach((nuclide, n) =>
    nuclide.tetrads.forEach((tetrad, t) =>
      tetrad.pentads.forEach((pentad, p) => {
        for (const helion of pentad.helions) if (helion.inside) sheets.set(helion.cycle, Object.freeze({ nuclide: n, tetrad: t, pentad: p }));
      }),
    ),
  );
  const deltaTerm = frc.formatDateTerm(cat.dateAt(diary.start), Unit.DELTA);

  // the 64 periods the diary reaches: in the Octant it begins in, and in the next where it runs on into it
  const cells = Array(8 ** OCTANT_MAP_DIGITS).fill(null);
  const octants = [first.index];
  if (end !== null && first.end !== null && end > first.end) octants.push(first.index + 1);
  const ranges = [];
  for (const index of octants) {
    const reached = octantPeriods(frc, cat, index, OCTANT_MAP_DIGITS).filter((period) => period.start !== null && period.start < (end ?? period.start + 1n) && (period.end === null || period.end > diary.start));
    if (!reached.length) continue;
    ranges.push({ octant: ordinal(index), from: reached[0].digits.join(''), to: reached[reached.length - 1].digits.join('') });
    for (const period of reached) {
      const before = period.start < diary.start;
      const date = cat.dateAt(period.start);
      const delta = frc.formatDateTerm(date, Unit.DELTA);
      const nuclide = frc.formatDateTerm(date, Unit.NUCLIDE);
      const opening = before ? diary.start : period.start;
      cells[8 * period.digits[0] + period.digits[1]] = Object.freeze({
        digits: period.digits,
        octant: ordinal(index),
        place: delta === deltaTerm ? nuclide : `${delta} ${nuclide}`,
        helion: frc.formatDateTerm(date, Unit.HELION),
        before,
        sheet: sheets.get(cat.cycleAt(opening, helionLevel).cycle) ?? null,
        earth: earth ? civilText(frc, period.start, CivilForm.DAY_MONTH) : null,
      });
    }
  }
  const octantWord = (index) => `Octant ${ordinal(index)}`;
  const text = [
    `The Octant counts the cycles of the ${letter(level)} rung. ${count(8)} to the power ${count(digits)} of them make one Octant, ${length}${earth ? ` (${frc.formatDuration(Number((first.end ?? first.start) - first.start), 2)})` : ''}, a little longer than the Sun's round of the seasons. The Octants are counted from the first eclipse of Saros ${cat.series}, each beginning where the one before ends; this diary begins in ${octantWord(first.index)}${octants.length > 1 ? ` and runs on into ${octantWord(first.index + 1)}` : ''}.`,
    `An Octant is read as ${count(digits)} octal digits, 0 to 7, most significant first: the first counts its eighths, the second the eighths of those, and so on down to the ${letter(level)} cycles. A digit is one state of a cycle of eight, so it is drawn as a one-stroke glyph: ${octalWords} for 0 to 7. The first digit draws the Octant as a wave: 0 at its start, the peak 2 from a quarter of it, 0• at half, the valley −2 from three quarters.`,
    `Each Pentad's canvas page gives the first ${count(OCTANT_GLYPHS)} digits at its date. One state of each lasts:`,
  ];
  const after = [
    `The first two digits divide the Octant into ${count(8 ** OCTANT_MAP_DIGITS)} periods of ${measured[1].span}: as the second rolls over from 7 to 0, the first steps on. The map on the next page gives each of them where it begins in this diary.`,
    `An Octant is a little longer than the Sun's round, so a reading comes a little later in the seasons from one Octant to the next. The core keeps that as the Octant's slip.`,
  ];
  const mapText = [
    `A row for each value of the first digit, a column for each of the second: each cell is one of the ${count(8 ** OCTANT_MAP_DIGITS)} periods, read row by row. Where this diary reaches it, the cell gives the ${frc.formatUnitName(Unit.NUCLIDE)} and ${frc.formatUnitName(Unit.HELION)} it begins on and the page${earth ? ' and the day' : ''}; the period running as the diary begins is marked. ${ranges.map((range) => `${range.from} to ${range.to}: Octant ${range.octant}`).join('; ')}.`,
  ];
  return Object.freeze({ text: Object.freeze(text), after: Object.freeze(after), digits: Object.freeze(measured), mapText: Object.freeze(mapText), cells: Object.freeze(cells) });
}
