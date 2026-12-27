/**
 * standby-plan.js - when standby films (docs/GUIDE.md, "Standby"; the note standby.md D2, D3, D12, D13): pure, no DOM.
 *
 * An event is one of the four points of a Helion: ASCENT where it begins, PEAK, DESCENT its Node, VALLEY. All of its
 * times are counted in Flavons and stepped by the core (`cat.cycleByIndex`), never added up here:
 *
 *     -2 Flavons     -1             0             +1
 *     countdown      the film       the event     the film
 *     begins         begins                       ends
 *
 * The countdown is counted in Blinks: what is shown is the core's own reading of the span that is left ("65ν" ...
 * "1ν"), and a click falls where each Blink begins (`blinkStarts`).
 */
import { DateForm, Quarter, Unit } from '../../lib/fractonica.js';
import { helionTitle } from './story-words.js';

/** The events, in the order they come in a Helion. */
export const EVENTS = Object.freeze(['ascent', 'peak', 'descent', 'valley']);
/** The event a threshold of the Helion is (the END of one is the beginning of the next). */
const EVENT_OF = Object.freeze({ [Quarter.END]: 'ascent', [Quarter.PEAK]: 'peak', [Quarter.NODE]: 'descent', [Quarter.VALLEY]: 'valley' });

/** How many Flavons: the film on either side of its event, the countdown before it, the saver's return without a touch. */
export const FLAVONS = Object.freeze({ film: 1n, countdown: 1n, idle: 3n });

/** The core's answer, or null where it has none (past an end of the catalogue). */
function orNull(ask) {
  try {
    return ask();
  } catch (error) {
    if (error?.status === undefined) throw error;
    return null;
  }
}

/**
 * @typedef {object} Capture
 * @property {'ascent' | 'peak' | 'descent' | 'valley'} event
 * @property {number} helion the Helion it belongs to, 1..77 (an ASCENT: the one that begins)
 * @property {string} title "35η David"
 * @property {string} stamp the stamp of the event, to the Blink
 * @property {bigint} counts the countdown begins and the camera wakes
 * @property {bigint} films the film begins
 * @property {bigint} at the event
 * @property {bigint} ends the film ends
 */

/**
 * The capture of the event at `at`.
 * @returns {Capture | null} null where its film would reach past the catalogue
 */
export function captureAt(frc, cat, event, at) {
  return orNull(() => {
    const flavon = frc.unitLevel(Unit.FLAVON);
    const { cycle } = cat.cycleAt(at, flavon);
    const start = (n) => cat.cycleByIndex(flavon, cycle + n).start;
    const date = cat.dateAt(at);
    const ends = cat.cycleByIndex(flavon, cycle + FLAVONS.film - 1n).end;
    if (ends === null) return null;
    return Object.freeze({
      event,
      helion: date.eta,
      title: helionTitle(frc, date),
      stamp: frc.formatDate(date, DateForm.LETTERS, Unit.BLINK),
      counts: start(-(FLAVONS.film + FLAVONS.countdown)),
      films: start(-FLAVONS.film),
      at,
      ends,
    });
  });
}

/**
 * The next event that is captured: the first of the chosen ones after `t`, but for the one at `passed` (let pass, or
 * done with).
 * @param {bigint} t
 * @param {ReadonlySet<string>} chosen names of EVENTS
 * @param {bigint | null} [passed]
 * @returns {Capture | null} null when none is chosen, or the catalogue ends first
 */
export function nextCapture(frc, cat, t, chosen, passed = null) {
  if (chosen.size === 0 || !cat.contains(t)) return null;
  const helion = frc.unitLevel(Unit.HELION);
  let at = t;
  // with one event chosen, and that one passed, it comes again within eight thresholds
  for (let k = 0; k < 2 * EVENTS.length; k += 1) {
    const threshold = orNull(() => cat.nextThreshold(at, helion));
    if (!threshold || threshold.time === null) return null;
    at = threshold.time;
    const event = EVENT_OF[threshold.name];
    if (chosen.has(event) && at !== passed) return captureAt(frc, cat, event, at);
  }
  return null;
}

/** Where a capture stands at `t`: 'waiting', 'countdown', 'film' or 'over' (its event has passed, or its film is through). */
export function stageOf(capture, t) {
  if (t < capture.counts) return 'waiting';
  if (t < capture.films) return 'countdown';
  return t < capture.ends ? 'film' : 'over';
}

/** The Blinks still to come before `until`, the running one among them, as the core writes them: "65ν" ... "1ν". */
export function blinksLeft(frc, cat, t, until) {
  const blink = cat.cycleAt(t, frc.unitLevel(Unit.BLINK));
  return { text: frc.formatSpanInUnit(cat.spanBetween(blink.start, until), Unit.BLINK), next: blink.end };
}

/** Where every Blink that begins in [from, until) begins. */
export function blinkStarts(frc, cat, from, until) {
  const level = frc.unitLevel(Unit.BLINK);
  const starts = [];
  let blink = cat.cycleAt(from, level);
  if (blink.start < from) blink = cat.cycleByIndex(level, blink.cycle + 1n);
  while (blink.start < until) {
    starts.push(blink.start);
    if (blink.end === null) break;
    blink = cat.cycleByIndex(level, blink.cycle + 1n);
  }
  return starts;
}

/** The instant `count` Flavons after `t` (the same place in a later Flavon); null past the catalogue's end. */
export function flavonsAfter(frc, cat, t, count) {
  const level = frc.unitLevel(Unit.FLAVON);
  return orNull(() => {
    const flavon = cat.cycleAt(t, level);
    return cat.timeAtPhase(level, flavon.cycle + count, flavon.phase);
  });
}

/** The start of the Flavon `count` after the running one: where a picture that lasts that many ends. */
export function flavonStart(frc, cat, t, count) {
  const level = frc.unitLevel(Unit.FLAVON);
  return orNull(() => cat.cycleByIndex(level, cat.cycleAt(t, level).cycle + count).start);
}
