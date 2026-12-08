/**
 * sequence-ink.js - the SEQUENCE's views of all its entries at once, and their hit tests (ported from the iOS
 * app's SequenceRenderer):
 *
 *   paintNameSpine   the phone's (and a narrow window's) spine at the right edge: a tick per entry, the first
 *                    of every ζ longer and lettered with its term, the closing one red, the running one ringed,
 *                    the window of the wheel bracketed in lumen (in two pieces when it goes round the circle's
 *                    ends), a notch at the middle
 *   paintNameDial    a wide window's dial in the room right of the list: a tick per entry on a ring, a rail
 *                    broken at every ζ, the names outside the ring (reading outwards on the right, inwards on
 *                    the left), the first term of each ζ inside it, the running entry lit on the rail and a hand
 *                    that points at the entry at the wheel's middle and turns with it; the seam between the last
 *                    entry and the first at the top
 *
 * Places on the ring come from the core (`frc.arcPoint` on a ring carrier, a fraction clockwise from 12
 * o'clock); a pointer on the dial becomes a place through the limb's one inverse (drawing/limb.js
 * curvedLimbLevelAt), so no trigonometry is written here. Drawing and hit tests only: sequence.js owns input.
 */
import { canvasFont, theme } from '../../design/tokens.js';
import { ringCarrier } from '../../drawing/arcs.js';
import { disc, engraved, line, ring, stroke, text } from '../../drawing/canvas.js';
import { curvedLimbLevelAt } from '../../drawing/limb.js';

/** The rail of the dial runs this far inside its ring; ticks and names stand outside it. */
const DIAL = Object.freeze({ rail: 9, name: 13, term: 24, hand: 16, hub: 4, drop: 2.3 });

/** A place counted without end, taken round a circle of `count` (fractional places stay fractional). */
const wrap = (value, count) => value - Math.floor(value / count) * count;

/** The y of entry `index` (fractional between entries) on a spine. */
export function spineY({ top, bottom, count }, index) {
  return top + ((bottom - top) * index) / Math.max(count - 1, 1);
}

/** The entry index (fractional, kept on the spine) at height `y`. */
export function spineIndexAt({ top, bottom, count }, y) {
  const index = ((y - top) / (bottom - top)) * Math.max(count - 1, 1);
  return Math.min(Math.max(index, 0), Math.max(count - 1, 0));
}

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {object} spine
 * @param {number} spine.x the line the ticks end on (they grow to the left)
 * @param {number} spine.top y of the first entry
 * @param {number} spine.bottom y of the last entry
 * @param {import('./sequence-reading.js').SequenceEntry[]} spine.entries
 * @param {number | null} spine.running
 * @param {number} spine.shown the place at the wheel's middle (counted without end, fractional while turning)
 * @param {number} spine.before rows the wheel shows above its middle
 * @param {number} spine.after rows below it
 */
export function paintNameSpine(ctx, { x, top, bottom, entries, running, shown, before, after }) {
  const { color, line: weight, font } = theme();
  const count = entries.length;
  if (count === 0) return;
  const extent = { top, bottom, count };
  entries.forEach((entry, index) => {
    const y = spineY(extent, index);
    const long = entry.opensGroup || entry.closing;
    const ink = entry.closing ? color.hAlpha : entry.opensGroup ? color.ash : color.etch3;
    line(ctx, x - (long ? 7 : 3.5), y, x, y, { color: ink, width: entry.closing ? 1.6 : weight.tick });
    if (entry.opensGroup) text(ctx, entry.term, x - 11, y + 2.6, { font: canvasFont('reading', 7.5, font.earthWeight), color: color.ash, align: 'right' });
    if (index === running) ring(ctx, x - 3.5, y, 2.4, { color: color.lumen, width: 0.9 });
  });
  // the window: a bracket over the entries in view (two pieces when it goes round the ends), a notch at the middle
  const from = wrap(shown - before, count);
  const to = wrap(shown + after, count);
  const pieces = from <= to ? [[from, to, true, true]] : [[from, count - 1, true, false], [0, to, false, true]];
  const bracket = new Path2D();
  for (const [a, b, closedTop, closedBottom] of pieces) {
    const y0 = spineY(extent, a) - (closedTop ? 4 : 0);
    const y1 = spineY(extent, b) + (closedBottom ? 4 : 0);
    bracket.moveTo(x + (closedTop ? 3 : 7), y0);
    if (closedTop) bracket.lineTo(x + 7, y0);
    bracket.lineTo(x + 7, y1);
    if (closedBottom) bracket.lineTo(x + 3, y1);
  }
  const middle = spineY(extent, Math.min(wrap(shown, count), count - 1));
  bracket.moveTo(x + 7, middle);
  bracket.lineTo(x + 10, middle);
  stroke(ctx, bracket, { color: color.lumen, width: weight.ringMinor });
}

/** The fraction of the ring (clockwise from 12 o'clock) of entry `index`: the seam is at the top. */
const dialFraction = (index, count) => (index + 0.5) / count;

/**
 * @param {CanvasRenderingContext2D} ctx
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 * @param {object} dial
 * @param {number} dial.cx
 * @param {number} dial.cy
 * @param {number} dial.radius the ring of ticks
 * @param {import('./sequence-reading.js').SequenceEntry[]} dial.entries
 * @param {number | null} dial.running
 * @param {number} dial.shown the place at the wheel's middle (counted without end, fractional while turning)
 */
export function paintNameDial(ctx, frc, { cx, cy, radius, entries, running, shown }) {
  const { color, line: weight, font, glow } = theme();
  const count = entries.length;
  if (count === 0) return;
  const at = (r, fraction) => frc.arcPoint(ringCarrier(frc, cx, cy, r), fraction);
  const pi = frc.constants.PI;
  const focused = Math.round(wrap(Math.round(shown), count)) % count;

  // the rail: one arc per ζ, the closing entry's own in red
  const rail = ringCarrier(frc, cx, cy, radius - DIAL.rail);
  const key = (entry) => (entry.closing ? -1 : entry.group);
  for (let start = 0; start < count; ) {
    let end = start;
    while (end + 1 < count && key(entries[end + 1]) === key(entries[start])) end++;
    const closing = entries[start].closing;
    const path = new Path2D();
    frc.traceArc(path, rail, dialFraction(start - 0.38, count), dialFraction(end + 0.38, count));
    stroke(ctx, path, { color: closing ? color.hAlpha : color.etch3, width: closing ? 1.4 : weight.tick });
    start = end + 1;
  }

  const nameFont = canvasFont('caps', 6.4);
  const termFont = canvasFont('reading', 8, font.earthWeight);
  entries.forEach((entry, index) => {
    const fraction = dialFraction(index, count);
    const long = entry.opensGroup || entry.closing;
    const ink = entry.closing ? color.hAlpha : long ? color.ash : color.etch3;
    const inner = at(radius - (long ? 4 : 1), fraction);
    const outer = at(radius + (long ? 5 : 3), fraction);
    line(ctx, inner.x, inner.y, outer.x, outer.y, { color: ink, width: entry.closing ? 1.6 : weight.tick });
    // the name, outside the ring along its ray, readable from the left (turned half round on the left side)
    const along = at(radius + DIAL.name, fraction);
    const onLeft = along.x < cx;
    const turn = 2 * pi * fraction - pi / 2 + (onLeft ? pi : 0);
    const nameInk = entry.closing ? color.hAlpha : index === focused ? color.bone : index === running ? color.lumen : color.ash;
    ctx.save();
    ctx.translate(along.x, along.y);
    ctx.rotate(turn);
    text(ctx, engraved(entry.shown), 0, DIAL.drop, { font: nameFont, color: nameInk, tracking: 0.14 * 6.4, align: onLeft ? 'right' : 'left' });
    ctx.restore();
    // the first term of each ζ, upright inside the ring
    if (entry.opensGroup) {
      const inside = at(radius - DIAL.term, fraction);
      text(ctx, entry.term, inside.x, inside.y + 3, { font: termFont, color: color.ash, align: 'center' });
    }
  });
  // the running entry, lit on the rail
  if (running !== null) {
    const lit = at(radius - DIAL.rail, dialFraction(running, count));
    disc(ctx, lit.x, lit.y, 2.6, { color: color.lumen });
  }
  // the hand, turning with the wheel
  const hand = dialFraction(wrap(shown, count), count);
  const from = at(10, hand);
  const to = at(radius - DIAL.hand, hand);
  line(ctx, from.x, from.y, to.x, to.y, { color: color.lumen, width: 1, glow: glow.arc > 0 ? { sigma: glow.sigmaPhone, alpha: 0.6 } : null });
  ring(ctx, cx, cy, DIAL.hub, { color: color.lumen, width: 1 });
}

/** How far the dial's names reach beyond its ring (px): the longest name at 6.4 px, tracked, and its gap. */
export const DIAL_LABEL_REACH = 92;

/**
 * The entry index (fractional, taken round into 0 .. count) in the direction of a point from the dial's
 * centre: exactly `i` towards entry i's tick (which stands at (i + 0.5) / count of the ring), so rounding
 * gives the nearest entry and the seam at the top reads count - 0.5, half way from the last entry to the
 * first. The limb's one inverse does the angle: read from the entry at 6 o'clock (count / 2 - 0.5) at a step
 * of -360 / count degrees, clockwise.
 */
export function dialIndexAt({ cx, cy, count }, x, y) {
  return wrap(curvedLimbLevelAt({ cx, cy, step: -360 / count, value: count / 2 - 0.5 }, x, y), count);
}
