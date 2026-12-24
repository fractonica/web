/**
 * diary-earth.js - the Earth seen from the Moon on the DIARY's pages (SPEC 19; the owner, 2026-12-15: "Earth
 * trajectory in each Nuclide header, and a pair of mirrored Earths for each Pentad start").
 *
 *   earthFrame   a Nuclide's path through the Moon's fixed frame, as the lab's chart draws it (lab/moon-view):
 *                8 x 8 cells of the core's frame (frc.frame), the cell it starts in lit, the core's libration
 *                (frc.moonPath), a tick at each Helion and a longer one at each ζ, an arrow in each ζ the way the
 *                Earth goes, the Earth itself where it starts (FRAME_MARKS). Vector, in the page's millimetres:
 *                the path is a line on paper, not pixels.
 *   mirrorPair   the Earth's two halves each beside its mirror image (the core's frc.rasterMirror, a symbol of
 *                the time of day), at a Pentad sheet's date and on the cover at the Delta's start: the core lays
 *                the two discs one above the other; here they stand side by side (the owner, 2026-12-15), the
 *                upper (the left half) on the left.
 *
 * The Earth's face (land, sea, night, the Moon's shadow) is the core's raster of inks (frc.rasterEarth,
 * frc.rasterMirror), drawn on a canvas at about 400 pixels to the inch in PAPER.earth's colours and set in the page
 * as an image (a data: URL, which the CSP allows for images). No astronomy here: the angles are the core's; this
 * module only lays them on the page (east on the left and lunar north up, as the frame is drawn, SPEC 19.1).
 */
import { Draw, Ink, Mirror } from '../../../lib/fractonica.js';
import { PAPER } from '../../design/tokens.js';
import { svg } from '../../shell/dom.js';
import { caps, fixed, lines, reading, text } from './diary-ink.js';

/** Pixels a millimetre of the rasters (about 400 to the inch: the face stays sharp in print). */
const PX_PER_MM = 16;
/** What the Earth's face shows on paper: land and night (and the Moon's shadow), its limb, the mirror's line. */
const FACE = Draw.LAND | Draw.NIGHT | Draw.SHADOW | Draw.LIMB;
/** The core's fitted radius: the image's side over this (frc_raster_earth without the axis). */
const EARTH_FIT = 2.04;
/**
 * How the core lays the pair (frc_raster_mirror, in radii): each disc in a box 2.24 wide, their centres 1.12 above
 * and below the middle of a picture 4.6 tall.
 */
const PAIR = Object.freeze({ box: 2.24, offset: 1.12, tall: 4.6 });
/** The gap between the two discs set side by side, in radii. */
const PAIR_GAP = 0.3;

/**
 * What a Nuclide's frame draws along its path, in the path's points: a tick at each Helion (`tick` apart), a longer
 * one at each ζ (`long` apart), an arrow in the middle of each ζ (`arrow` apart), the Earth's face at the start.
 */
export const FRAME_MARKS = Object.freeze({
  nuclide: (points, zeta) => Object.freeze({ tick: points, long: zeta * points, arrow: zeta * points }),
});

/** "#rrggbb" -> [r, g, b, 255] */
function channels(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

/** The colour of every ink (Ink, below 0x40), PAPER's: the face by its flags, the marks by what they are. */
const PALETTE = (() => {
  const c = PAPER.color;
  const e = PAPER.earth;
  const table = Array.from({ length: 0x40 }, () => [0, 0, 0, 0]);
  for (let ink = 1; ink < 0x20; ink += 1) {
    if (!(ink & Ink.EARTH)) continue;
    const land = ink & Ink.LAND;
    const night = ink & Ink.NIGHT;
    let colour = land ? (night ? e.nightLand : e.land) : night ? e.nightSea : e.sea;
    if (ink & Ink.PENUMBRA) colour = e.penumbra;
    if (ink & Ink.UMBRA) colour = e.umbra;
    table[ink] = channels(colour);
  }
  for (let ink = 0x20; ink < 0x40; ink += 1) table[ink] = channels(c.ink);
  table[Ink.MIRROR] = channels(c.faint);
  table[Ink.TERMINATOR] = channels(c.soft);
  table[Ink.SUBSOLAR] = channels(c.sol);
  return table;
})();

/** Images already drawn, by what they show (a page drawn again, or the print, takes them from here). */
const images = new Map();

/** A blank canvas of width x height pixels. */
function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** A raster of inks on a canvas, in PALETTE's colours. */
function paint(pixels, width, height) {
  const canvas = canvasOf(width, height);
  const context = canvas.getContext('2d');
  const data = context.createImageData(width, height);
  for (let k = 0; k < pixels.length; k += 1) data.data.set(PALETTE[pixels[k]], 4 * k);
  context.putImageData(data, 0, 0);
  return canvas;
}

/** An image `w` x `h` mm at (x, y) whose PNG `make()` draws (kept by `id`); null where the core has no answer. */
function keptImage(id, make, x, y, w, h) {
  let href = images.get(id);
  if (href === undefined) {
    try {
      href = make().toDataURL('image/png');
    } catch {
      href = null;
    }
    if (images.size > 400) images.clear();
    images.set(id, href);
  }
  if (!href) return null;
  return svg('image', { href, x: fixed(x), y: fixed(y), width: fixed(w), height: fixed(h), preserveAspectRatio: 'none', class: 'earth-face' });
}

/**
 * The mirrored pair at instant t, side by side, each disc `diameter` mm across, the pair's top left at (x, y).
 * The core draws them one above the other (frc_raster_mirror, its radius given in pixels); the two discs are cut
 * from that picture and set side by side.
 * @returns {{ element: SVGElement | null, width: number, height: number }}
 */
export function mirrorPair(frc, t, x, y, diameter) {
  const r = diameter / 2;
  const height = PAIR.box * r;
  const width = 2 * height + PAIR_GAP * r;
  const rpx = Math.max(4, Math.round(r * PX_PER_MM));
  const element = keptImage(
    `pair:${t}:${rpx}`,
    () => {
      const side = Math.round(PAIR.box * rpx);
      const tall = Math.round(PAIR.tall * rpx);
      const whole = paint(frc.rasterMirror(frc.moonView(t), { draw: FACE | Draw.AXIS, mirror: Mirror.VIEW, radius: rpx }, side, tall), side, tall);
      const gap = Math.round(PAIR_GAP * rpx);
      const pair = canvasOf(2 * side + gap, side);
      const context = pair.getContext('2d');
      // the upper disc (the left half beside its mirror) on the left, the lower (the right half) on the right
      const upper = Math.round(tall / 2 - PAIR.offset * rpx - side / 2);
      const lower = Math.round(tall / 2 + PAIR.offset * rpx - side / 2);
      context.drawImage(whole, 0, upper, side, side, 0, 0, side, side);
      context.drawImage(whole, 0, lower, side, side, side + gap, 0, side, side);
      return pair;
    },
    x,
    y,
    width,
    height,
  );
  return { element, width, height };
}

/** A line along the path between points from and to (inclusive), as an SVG path's d. */
function trace(path, at, from, to) {
  let d = '';
  for (let k = from; k <= to; k += 1) {
    const { x, y } = at(k);
    d += `${k === from ? 'M' : 'L'}${fixed(x)} ${fixed(y)}`;
  }
  return d;
}

/**
 * A Nuclide's path through the Moon's frame, the frame `size` mm square at (x, y), its column digits under it and its row
 * digits to its right (within 3.5 s of it).
 * @param {import('./diary-reading.js').DiarySky} sky
 * @param {ReturnType<typeof FRAME_MARKS.nuclide>} marks what to draw along it (FRAME_MARKS)
 */
export function earthFrame(frc, sky, x, y, size, s, marks) {
  const { half, cells } = frc.frame;
  const scale = size / (2 * half);
  const cell = size / cells;
  // the frame as the Moon's sky is drawn: lunar north up, the Moon's east (positive l) on the left
  const at = (k) => ({ x: x + (half - sky.path[2 * k]) * scale, y: y + (half - sky.path[2 * k + 1]) * scale });
  const out = [];
  const { first } = sky;
  out.push(svg('rect', { x: fixed(x + first.col * cell), y: fixed(y + first.row * cell), width: fixed(cell), height: fixed(cell), class: 'sky-cell' }));
  let grid = '';
  for (let k = 1; k < cells; k += 1) grid += `M${fixed(x + k * cell)} ${fixed(y)}V${fixed(y + size)}M${fixed(x)} ${fixed(y + k * cell)}H${fixed(x + size)}`;
  out.push(lines(grid, 'hair', 0.2 * s));
  out.push(lines(`M${fixed(x)} ${fixed(y)}h${fixed(size)}v${fixed(size)}h${fixed(-size)}Z`, 'soft', 0.3 * s));
  for (let k = 0; k < cells; k += 1) {
    out.push(text(String(k), x + (k + 0.5) * cell, y + size + 3 * s, 2 * s, `t-read ${k === first.col ? 'ink' : 'faint'}`, 'middle'));
    out.push(text(String(k), x + size + 1.6 * s, y + (k + 0.5) * cell + 0.7 * s, 2 * s, `t-read ${k === first.row ? 'ink' : 'faint'}`));
  }

  // the path, its ticks and arrows
  const last = sky.path.length / 2 - 1;
  out.push(lines(trace(sky.path, at, 0, last), 'ink', 0.35 * s));
  const across = (k) => {
    const a = at(Math.max(0, k - 1));
    const b = at(Math.min(last, k + 1));
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const length = Math.hypot(dx, dy) || 1;
    return { ux: dx / length, uy: dy / length };
  };
  let ticks = '';
  let longs = '';
  for (let k = marks.tick; k < last; k += marks.tick) {
    const { x: px, y: py } = at(k);
    const { ux, uy } = across(k);
    const long = k % marks.long === 0;
    const r = (long ? 1.5 : 0.75) * s;
    const d = `M${fixed(px - uy * r)} ${fixed(py + ux * r)}L${fixed(px + uy * r)} ${fixed(py - ux * r)}`;
    if (long) longs += d;
    else ticks += d;
  }
  out.push(lines(ticks, 'soft', 0.25 * s));
  out.push(lines(longs, 'ink', 0.35 * s));
  let arrows = '';
  for (let k = marks.arrow / 2; k < last; k += marks.arrow) {
    const { x: px, y: py } = at(k);
    const { ux, uy } = across(k);
    const back = 1.1 * s;
    const wide = 0.9 * s;
    arrows += `M${fixed(px - ux * back - uy * wide)} ${fixed(py - uy * back + ux * wide)}L${fixed(px + ux * 0.8 * s)} ${fixed(py + uy * 0.8 * s)}L${fixed(px - ux * back + uy * wide)} ${fixed(py - uy * back - ux * wide)}`;
  }
  out.push(lines(arrows, 'ink', 0.35 * s));

  // the Earth where the path starts, at its size in the frame (the core's face at the start)
  const start = at(0);
  let earth = null;
  try {
    const view = frc.moonView(sky.start);
    const side = EARTH_FIT * view.radius * scale;
    const px = Math.max(8, Math.round(side * PX_PER_MM));
    earth = keptImage(`earth:${sky.start}:${px}`, () => paint(frc.rasterEarth(view, { draw: FACE }, px, px), px, px), start.x - side / 2, start.y - side / 2, side, side);
  } catch {
    earth = null;
  }
  out.push(earth ?? svg('circle', { cx: fixed(start.x), cy: fixed(start.y), r: fixed(0.9 * s), class: 'now-dot' }));
  return svg('g', { class: 'sky' }, ...out);
}

/** The frame's cell as its two octal digits, row then column ("21"). */
export const cellDigits = (cell) => `${cell.row}${cell.col}`;

/** A caption beside the frame: where the path starts and ends, by cell. */
export function cellCaption(sky, x, y, s, words) {
  return [
    caps(words.from, x, y, 1.9 * s, 'soft'),
    reading(cellDigits(sky.first), x, y + 7 * s, 6 * s, 'value'),
    caps(words.to, x, y + 13 * s, 1.9 * s, 'soft'),
    reading(cellDigits(sky.last), x, y + 20 * s, 6 * s, 'value'),
  ];
}
