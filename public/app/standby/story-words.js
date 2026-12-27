/**
 * story-words.js - what standby says: the readings of a moment (the core's texts) and its own few sentences.
 * Pure, no DOM. A story's own words (its strip, its title, its file's name) are Fractonica only in both modes, for
 * a file leaves the browser.
 */
import { DateForm, Unit } from '../../lib/fractonica.js';
import { shownName } from '../model/shim-helion-meaning.js';

/** The engraved word of each event (standby-plan.js EVENTS). */
export const EVENT_WORDS = Object.freeze({ ascent: 'ascent', peak: 'peak', descent: 'descent', valley: 'valley' });

/** Why nothing is filmed, or what became of the last film. */
export const PROBLEMS = Object.freeze({
  pinned: 'The moment is pinned. Nothing is filmed.',
  insecure: 'This page did not come over https. A browser gives no camera to it.',
  recorder: 'This browser cannot make a film.',
  camera: 'There is no camera.',
  refused: 'The camera is not allowed. Allow it for this site in the browser.',
  busy: 'The camera was in use. The event passed.',
  late: 'The camera did not come in time. The event passed.',
  events: 'No event is chosen.',
  failed: 'The film could not be made.',
  full: 'There is no room for the story. The older ones are safe: save this one as a file, or delete one.',
  unkept: 'This browser did not keep the story. Save it as a file.',
});

/** "35η David": the Helion's term and its name. */
export function helionTitle(frc, date) {
  const name = shownName(frc, date.eta);
  return [frc.formatDateTerm(date, Unit.HELION), name].filter(Boolean).join(' ');
}

/**
 * What the strip of a story says of a moment (the iPhone's StoryBand): the running Helion's name, "δ#2 ε#7", and
 * "34η 29ι 8λ 41ν".
 * @returns {{ name: string, date: string, time: string } | null} null outside the catalogue
 */
export function momentReading(frc, cat, t) {
  if (!cat.contains(t)) return null;
  const date = cat.dateAt(t);
  return Object.freeze({
    name: shownName(frc, date.eta) ?? '',
    date: frc.formatDate(date, DateForm.SHORT_LETTERS, Unit.NUCLIDE),
    time: [Unit.HELION, Unit.PREON, Unit.FLAVON, Unit.BLINK].map((unit) => frc.formatDateTerm(date, unit)).join(' '),
  });
}

/** "δ#2 ε#7 35η 1ι": a story's stamp in the list. */
export function shortStamp(frc, cat, t) {
  return cat.contains(t) ? frc.formatDate(cat.dateAt(t), DateForm.SHORT_LETTERS, Unit.PREON) : '';
}

/** How far an instant is, in the core's words: "in 6ι 16λ", "now", "1λ 2ν ago". */
export function distance(frc, cat, t, to) {
  if (!cat.contains(t) || !cat.contains(to)) return '';
  if (t < to) return `in ${frc.formatSpan(cat.spanBetween(t, to), 2)}`;
  const blink = cat.cycleAt(to, frc.unitLevel(Unit.BLINK));
  if (blink.end === null || t < blink.end) return 'now';
  return `${frc.formatSpan(cat.spanBetween(to, t), 2)} ago`;
}

/** The name of a story's file: the clock's name, the date to the Preon and the event, in ASCII: "fractonica-d2-e7-35h-0i-ascent.mp4". */
export function fileName(frc, story) {
  const date = frc.saros141.dateAt(BigInt(story.time));
  const stamp = frc.toAscii(frc.formatDate(date, DateForm.SHORT_LETTERS, Unit.PREON)).replace(/#/g, '').replace(/\s+/g, '-');
  return `fractonica-${stamp}-${story.event}.${/mp4/.test(story.type) ? 'mp4' : 'webm'}`;
}
