/**
 * sequence-reading.js - what the SEQUENCE screen says, as data: the Helions of one Nuclide in order, each with
 * its number, its name (SPEC 15.7) and what the name means, gathered in the Nuclide's ζ cycles (eleven Helions
 * each), the last one closing the circle under the name YHWH (ported from the iOS app's SequenceReading).
 *
 * Nothing is counted here. The entries are the core's own cycles: the Nuclide at the moment shown, its
 * children (the ζ cycles) and theirs (the Helions), asked by index (model/halves.js cyclesInside, the header's
 * rule); each Helion's number, term and name are read from its date, its place ("1 of 11") from the core's
 * place text. The meanings and the closing name are the shim's (model/shim-helion-meaning.js) until the core
 * writes them. The circle is these entries in order; the screen goes round it.
 *
 * Pure-safe: in PURE mode no entry carries an Earth text (`earth` is null); EARTH mode adds, for every entry,
 * when that name runs next (the running one now, the later names in this Nuclide, the earlier ones in the next).
 */
import { CivilForm, Unit } from '../../../lib/fractonica.js';
import { civilText, clockMinute, dayMonthTime } from '../../model/earth.js';
import { cyclesInside } from '../../model/halves.js';
import { isClosing, shownMeaning, shownName } from '../../model/shim-helion-meaning.js';

/**
 * Where the names are written (Luke lists them from Jesus back to Adam and God). The verse is set with a
 * point, not a colon, so that PURE mode shows nothing like a clock (as the iOS app sets it).
 */
export const SOURCE = 'Luke 3.23–38';

/** Words of the screen (engraved where they are shown). */
export const WORDS = Object.freeze({ names: 'names', now: 'now', starts: 'starts', to: 'to' });

/**
 * @typedef {object} SequenceEntry
 * @property {number} number the Helion's number in its Nuclide, as the date says it (`eta`, 1..77)
 * @property {string} term "34η": the stamp's term
 * @property {string} name "Jesse": the core's name
 * @property {string} shown the name the entry is shown by: the core's, or "YHWH" for the one that closes the circle
 * @property {string} meaning what the shown name means: "gift", "he who is" ('' where the shim has none)
 * @property {boolean} closing the entry the circle closes on (drawn in the one red)
 * @property {string} place "1 of 11": its place in its ζ (the core's text)
 * @property {number} local its place in its ζ from 0, and how many the ζ has (the beads of the large entry)
 * @property {number} siblings
 * @property {number} group which ζ of the Nuclide it is in (0..6)
 * @property {string} groupPlace "4 of 7": that ζ's place in the Nuclide (the core's text)
 * @property {boolean} opensGroup the first entry of its ζ (the ζ's heading stands beside it)
 * @property {bigint} start when the name runs next (EARTH mode words it)
 * @property {bigint | null} end
 * @property {{ start: string, span: string } | null} earth "23 OCT 11:39", "8 OCT 07:53 – 12:56"; null in PURE mode
 */

/**
 * @typedef {object} SequenceReading
 * @property {SequenceEntry[]} entries in order, Adam .. YHWH
 * @property {number | null} running the index of the entry running at the moment shown; null outside the catalogue
 * @property {string} group "ζ": the letter of the groups
 * @property {string} unit "Helion"
 * @property {string} title "Helion names"
 * @property {string} subtitle "Adam to YHWH · Luke 3.23–38"
 * @property {bigint} nuclide the global index of the Nuclide listed
 */

/** "8 OCT 07:53 – 12:56": when a Helion runs, as short as the day allows (the core's forms, chosen here). */
function earthSpan(frc, start, end) {
  const from = dayMonthTime(frc, start);
  if (end === null) return from;
  const sameDay = civilText(frc, start, CivilForm.ISO_DATE) === civilText(frc, end, CivilForm.ISO_DATE);
  return `${from} – ${sameDay ? clockMinute(frc, end) : dayMonthTime(frc, end)}`;
}

/** A name's static facts (the core's name, the name shown, its meaning, whether it closes the circle), kept per number. */
const names = new Map();
function nameOf(frc, number) {
  let found = names.get(number);
  if (!found) {
    found = Object.freeze({ name: frc.formatHelionName(number), shown: shownName(frc, number) ?? '', meaning: shownMeaning(frc, number) ?? '', closing: isClosing(frc, number) });
    names.set(number, found);
  }
  return found;
}

/** The Helions of a Nuclide in order, each with its ζ and that ζ's index (children of children). */
function helionsOf(frc, cat, nuclide) {
  return cyclesInside(frc, cat, nuclide).flatMap((zeta, group) => cyclesInside(frc, cat, zeta).map((helion) => ({ helion, zeta, group })));
}

/**
 * Read the sequence at a frame.
 * @param {import('../../model/frame.js').Frame} frame
 * @param {'pure' | 'earth'} mode
 * @returns {SequenceReading}
 */
export function readSequence(frame, mode) {
  const { frc, cat } = frame;
  const nuclideLevel = frc.unitLevel(Unit.NUCLIDE);
  const helionLevel = frc.unitLevel(Unit.HELION);
  // outside the catalogue the names are those of its first (or last) Nuclide: they are the same names
  const at = frame.t < cat.first ? cat.first : frame.t > cat.last ? cat.last : frame.t;
  let nuclide = frame.inCatalogue ? frame.cycle(nuclideLevel) : cat.cycleAt(at, nuclideLevel);
  // the last Nuclide of the catalogue is cut short at its end: list the one before it, whose Helions bear the same names
  if (nuclide.clipped && nuclide.cycle > 0n) nuclide = cat.cycleByIndex(nuclideLevel, nuclide.cycle - 1n);
  const helions = helionsOf(frc, cat, nuclide).filter(({ helion }) => helion.level === helionLevel);
  const dates = helions.map(({ helion }) => cat.dateAt(helion.start));

  // the running Helion, by its number (in the listed Nuclide or, at the catalogue's end, in the one cut short)
  let running = null;
  if (frame.inCatalogue) {
    const index = dates.findIndex((date) => date.eta === frame.date().eta);
    running = index < 0 ? null : index;
  }

  // when each name runs next: from the running Helion on, in this Nuclide; the names before it in the next one
  // (where the catalogue has it), so that the times go forward round the circle
  const times = helions.map(({ helion }) => ({ start: helion.start, end: helion.end }));
  if (running !== null && nuclide.cycle + 1n < cat.cycleCount(nuclideLevel)) {
    const next = helionsOf(frc, cat, cat.cycleByIndex(nuclideLevel, nuclide.cycle + 1n));
    for (let index = 0; index < Math.min(running, next.length); index++) times[index] = { start: next[index].helion.start, end: next[index].helion.end };
  }

  const earth = mode === 'earth';
  const entries = helions.map(({ helion, zeta, group }, index) => {
    const date = dates[index];
    const number = date.eta;
    const { start, end } = times[index];
    const { name, shown, meaning, closing } = nameOf(frc, number);
    return Object.freeze({
      number,
      term: frc.formatDateTerm(date, Unit.HELION),
      name,
      shown,
      meaning,
      closing,
      place: frc.formatCyclePlace(helion),
      local: helion.local,
      siblings: helion.siblings,
      group,
      groupPlace: frc.formatCyclePlace(zeta),
      opensGroup: helion.local === 0,
      start,
      end,
      earth: earth ? Object.freeze({ start: dayMonthTime(frc, start), span: earthSpan(frc, start, end) }) : null,
    });
  });

  const unit = frc.formatUnitName(Unit.HELION);
  const first = entries[0];
  const last = entries[entries.length - 1];
  return Object.freeze({
    entries: Object.freeze(entries),
    running,
    group: frc.formatLevelName(nuclideLevel + 1),
    unit,
    title: `${unit} ${WORDS.names}`,
    subtitle: first && last ? `${first.shown} ${WORDS.to} ${last.shown}  ·  ${SOURCE}` : SOURCE,
    nuclide: nuclide.cycle,
  });
}

/** The index of the entry at a place on the circle counted without end (the circle goes on from the last to the first). */
export function entryIndex(count, place) {
  return count > 0 ? ((place % count) + count) % count : 0;
}

/**
 * The place nearest `from` (a place counted without end, fractional while the wheel turns) whose entry is
 * `index`: the wheel goes to an entry on the lap it is on, never round the circle to get there.
 */
export function nearestPlace(count, index, from) {
  const lap = Math.floor(from / count) * count;
  let best = lap + index;
  for (const place of [lap - count + index, lap + count + index]) if (Math.abs(place - from) < Math.abs(best - from)) best = place;
  return best;
}

/**
 * An entry as one sentence for assistive technology, in the words the screen draws: "34η, Jesse, gift,
 * Helion 1 of 11, ζ 4 of 7, now". Pure-safe unless `earth`: then when it runs follows, said to be Earth's.
 * @param {SequenceReading} reading
 * @param {number} index
 * @param {boolean} earth
 */
export function describeEntry(reading, index, earth) {
  const entry = reading.entries[index];
  if (!entry) return '';
  const parts = [entry.term, entry.shown];
  if (entry.meaning) parts.push(entry.meaning);
  parts.push(`${reading.unit} ${entry.place}`, `${reading.group} ${entry.groupPlace}`);
  if (index === reading.running) parts.push(WORDS.now);
  if (earth && entry.earth) parts.push(`Earth ${entry.earth.span}`);
  return parts.join(', ');
}
