/**
 * story-band.js - the frame of a story and the strip over its picture, as the iPhone's (ios App/Stories/
 * StoryBand.swift): 360 points across, a strip of 84 with the mirrored Earth, one disc at each side, and between them
 * the Helion's name, the date and the running moment; under it the picture, 360 by 720. Fractonica only, in both
 * modes: a file leaves the browser.
 */
import { Unit } from '../../lib/fractonica.js';
import { canvasFont, theme } from '../design/tokens.js';
import { measure, text } from '../drawing/canvas.js';
import { PAIR, canvasOf, createGlobes } from '../drawing/earth.js';
import { momentReading } from './story-words.js';

/** The frame in points. */
export const FRAME = Object.freeze({ width: 360, height: 804, strip: 84 });
const PICTURE = FRAME.height - FRAME.strip;
/** The strip: each disc's radius, how far from the edge; the three lines' sizes and baselines. */
const STRIP = Object.freeze({ earth: 32, margin: 12, name: 21, nameAt: 30, date: 11.5, dateAt: 47, time: 15.5, timeAt: 67.5 });

/**
 * A story's size in pixels, `width` across: a multiple of 60, so that the height is whole and even (a film's must be).
 * 720 where the camera's picture, cut to the frame, is that wide; less where it is not, but never under 540, for the
 * strip is read.
 * @param {number} sourceWidth
 * @param {number} sourceHeight the camera's picture
 */
export function storySize(sourceWidth, sourceHeight) {
  const { width } = cut(sourceWidth, sourceHeight);
  const across = Math.min(720, Math.max(540, Math.floor(width / 60) * 60));
  return { width: across, height: (across * FRAME.height) / FRAME.width, strip: (across * FRAME.strip) / FRAME.width };
}

/** The middle of the camera's picture that fills the frame's: { x, y, width, height } in its pixels. */
export function cut(sourceWidth, sourceHeight) {
  const shape = FRAME.width / PICTURE;
  const width = Math.min(sourceWidth, sourceHeight * shape);
  const height = width / shape;
  return { x: (sourceWidth - width) / 2, y: (sourceHeight - height) / 2, width, height };
}

/** The strip of a story as a canvas, drawn again only when what it says changes. */
export function createBand(frc, cat) {
  const globes = createGlobes(frc);
  const flavon = frc.unitLevel(Unit.FLAVON);
  let canvas = null;
  let key = '';

  /** Numerals in bone, letters in ash, centred on x, no wider than `room`. */
  function reading(ctx, words, x, y, size, room) {
    const { color, font } = theme();
    const face = (px) => canvasFont('reading', px, font.valueWeight);
    const wide = measure(ctx, words, face(size));
    const fits = wide > room ? (size * room) / wide : size;
    let pen = x - (Math.min(wide, room) / 2);
    for (const run of words.match(/[α-ω#]+|[^α-ω#]+/g) ?? []) {
      text(ctx, run, pen, y, { font: face(fits), color: /[α-ω#]/.test(run) ? color.ash : color.bone });
      pen += measure(ctx, run, face(fits));
    }
  }

  /**
   * The strip at instant `t` for a story `width` pixels across.
   * @returns {HTMLCanvasElement}
   */
  return function band(t, width) {
    const moment = momentReading(frc, cat, t);
    const scale = width / FRAME.width;
    const start = moment ? (cat.cycleAt(t, flavon).start ?? t) : null;
    const now = `${width}|${theme().name}|${start}|${moment ? Object.values(moment).join('|') : ''}`;
    if (canvas && key === now) return canvas;
    key = now;
    canvas ??= canvasOf(width, FRAME.strip * scale);
    if (canvas.width !== width) Object.assign(canvas, { width, height: FRAME.strip * scale });
    const { color, font, globe } = theme();
    const ctx = canvas.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    ctx.fillStyle = color.void;
    ctx.fillRect(0, 0, FRAME.width, FRAME.strip);
    if (!moment) return canvas;

    const side = PAIR.box * STRIP.earth;
    const pair = globes('pair', start, STRIP.earth * scale, globe);
    if (pair) {
      ctx.drawImage(pair[0], STRIP.margin, (FRAME.strip - side) / 2, side, side);
      ctx.drawImage(pair[1], FRAME.width - STRIP.margin - side, (FRAME.strip - side) / 2, side, side);
    }
    const middle = FRAME.width / 2;
    const room = FRAME.width - 2 * (STRIP.margin + side) - 4;
    const face = (px) => canvasFont('reading', px, font.readingWeight);
    const wide = measure(ctx, moment.name, face(STRIP.name));
    text(ctx, moment.name, middle, STRIP.nameAt, { font: face(wide > room ? (STRIP.name * room) / wide : STRIP.name), color: color.bone, align: 'center' });
    reading(ctx, moment.date, middle, STRIP.dateAt, STRIP.date, room);
    reading(ctx, moment.time, middle, STRIP.timeAt, STRIP.time, room);
    return canvas;
  };
}
