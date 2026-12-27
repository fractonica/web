/**
 * earth.js - the Earth seen from the Moon as a picture (SPEC 19): the core's rasters of inks on a canvas.
 *
 * The core draws (frc.rasterEarth, frc.rasterMirror) and says what each pixel is; this module gives the inks their
 * colours and cuts the mirrored pair into its two discs. Who asks brings the colours: the DIARY's paper
 * (screens/diary/diary-earth.js), or a theme's globe (`globePalette`), as the iPhone draws it on a dark plate:
 * land and night change places, so that the Earth is a disc of lines and not a lamp.
 *
 *   globeDisc   the whole Earth, `radius` device pixels
 *   globePair   its two halves, each beside its own mirror image: the left one and the right one
 *
 * No astronomy here. A picture is good for about a Flavon, in which the Earth turns a twelfth of a degree.
 */
import { Draw, Ink, Mirror } from '../../lib/fractonica.js';

/** The core's fitted radius: the picture's side over this (frc_raster_earth without the axis). */
export const EARTH_FIT = 2.04;
/**
 * How the core lays the pair (frc_raster_mirror, in radii): each disc in a box 2.24 wide, their centres 1.12 above
 * and below the middle of a picture 4.6 tall.
 */
export const PAIR = Object.freeze({ box: 2.24, offset: 1.12, tall: 4.6 });
/** What the globe shows on a dark plate: land and night, the Moon's shadow, its limb. */
const FACE = Draw.LAND | Draw.NIGHT | Draw.SHADOW | Draw.LIMB;
/** Above this many pixels a side the core draws one sample a pixel instead of two (which is then sharp enough). */
const FINE_TO = 640;

/** "#rrggbb" -> [r, g, b, 255] */
export function channels(hex) {
  const n = Number.parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255];
}

/** A blank canvas of width x height pixels. */
export function canvasOf(width, height) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/** A raster of inks on a canvas; `palette` gives [r, g, b, a] for every ink below 0x40. */
export function paintInks(pixels, width, height, palette) {
  const canvas = canvasOf(width, height);
  const context = canvas.getContext('2d');
  const data = context.createImageData(width, height);
  for (let k = 0; k < pixels.length; k += 1) data.data.set(palette[pixels[k]], 4 * k);
  context.putImageData(data, 0, 0);
  return canvas;
}

/**
 * The mirrored pair's two discs, each on a canvas `PAIR.box * radius` pixels square: the left half beside its mirror
 * image, and the right half beside its own (the core lays them one above the other).
 */
export function pairDiscs(frc, view, radius, { draw, palette }) {
  const side = Math.round(PAIR.box * radius);
  const tall = Math.round(PAIR.tall * radius);
  const whole = paintInks(frc.rasterMirror(view, { draw, mirror: Mirror.VIEW, radius }, side, tall), side, tall, palette);
  return [-1, 1].map((way) => {
    const disc = canvasOf(side, side);
    disc.getContext('2d').drawImage(whole, 0, Math.round(tall / 2 + way * PAIR.offset * radius - side / 2), side, side, 0, 0, side, side);
    return disc;
  });
}

/** Two colours mixed, `part` of the second. */
const mixed = (a, b, part) => a.map((value, k) => Math.round(value + (b[k] - value) * part));

const palettes = new WeakMap();
/** Every ink's colour from a theme's `globe` (design/tokens.js): the Moon's shadow darkens the day side only. */
export function globePalette(globe) {
  let table = palettes.get(globe);
  if (table) return table;
  const light = channels(globe.light);
  const dark = channels(globe.dark);
  table = Array.from({ length: 0x40 }, () => [0, 0, 0, 0]);
  for (let ink = 1; ink < 0x20; ink += 1) {
    if (!(ink & Ink.EARTH)) continue;
    const land = (ink & Ink.LAND) !== 0;
    const night = (ink & Ink.NIGHT) !== 0;
    const [own, other] = land !== night ? [light, dark] : [dark, light];
    const shade = night ? 0 : ink & Ink.UMBRA ? globe.umbra : ink & Ink.PENUMBRA ? globe.penumbra : 0;
    table[ink] = mixed(own, other, shade);
  }
  for (let ink = 0x20; ink < 0x40; ink += 1) table[ink] = channels(globe.mark);
  table[Ink.LIMB] = channels(globe.limb);
  table[Ink.MIRROR] = channels(globe.mirror);
  palettes.set(globe, table);
  return table;
}

/** Samples a pixel, each way, for a picture `side` pixels wide. */
const samplesOf = (side) => (side <= FINE_TO ? 2 : 1);

/** A picture made at more samples than pixels, averaged down to `side`. */
function averaged(canvas, side) {
  if (canvas.width === side) return canvas;
  const small = canvasOf(side, side);
  const context = small.getContext('2d');
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = 'high';
  context.drawImage(canvas, 0, 0, side, side);
  return small;
}

/** The whole Earth at instant `t`, on a square canvas it fills, `radius` pixels its own. */
export function globeDisc(frc, t, radius, globe) {
  const side = Math.max(8, Math.round(EARTH_FIT * radius));
  const fine = side * samplesOf(side);
  return averaged(paintInks(frc.rasterEarth(frc.moonView(t), { draw: FACE }, fine, fine), fine, fine, globePalette(globe)), side);
}

/** The mirrored Earth at instant `t`: its two discs, each on a square canvas `PAIR.box * radius` pixels wide. */
export function globePair(frc, t, radius, globe) {
  const side = Math.max(8, Math.round(PAIR.box * radius));
  const fine = Math.max(4, Math.round(radius * samplesOf(side)));
  return pairDiscs(frc, frc.moonView(t), fine, { draw: FACE, palette: globePalette(globe) }).map((disc) => averaged(disc, side));
}

/**
 * Keeps the last picture of each kind: a Flavon's pictures are made once. `picture(kind, t, radius, globe)` gives
 * globeDisc's canvas ('whole') or globePair's two ('pair'), or null where the core has no view.
 */
export function createGlobes(frc) {
  const kept = new Map();
  return (kind, t, radius, globe) => {
    const key = `${t}|${Math.round(radius)}|${globe.light}`;
    const found = kept.get(kind);
    if (found?.key === key) return found.picture;
    let picture = null;
    try {
      picture = (kind === 'pair' ? globePair : globeDisc)(frc, t, Math.round(radius), globe);
    } catch {
      picture = null;
    }
    kept.set(kind, { key, picture });
    return picture;
  };
}
