/**
 * saver-variants.js - the six pictures of the screen saver (saver-places.js VARIANTS), each drawn on the bare ground
 * with the app's own drawings:
 *
 *   ring      the Helion's ring with its beads and the point of now, the Earth seen from the Moon in it; no words
 *   reading   the Helion's name and its meaning, and the moment, large; EARTH mode adds the Earth's date line
 *   earths    the mirrored Earth, the Helion's name between its two discs
 *   wave      the running Helion as one wave (in place of the iPhone's flower of the Nuclide)
 *   sky       the Earth's path through the Moon's frame over the running Nuclide, the Earth where it is now
 *   glyphs    the Octant's four glyphs and its three figures
 *
 * A variant is { size(room), paint(ctx, box, frame, mode) }: how large it can be in a room, and its drawing in the
 * box it is given (the same shape, smaller). `paint` answers as every view of model/clock.js: { next, frameMs }.
 * Every length is a share of the box, every angle and point on a circle the core's.
 */
import { Unit } from '../../lib/fractonica.js';
import { canvasFont, theme } from '../design/tokens.js';
import { buildNest, nestPath, nowPoint, paintNest, paintNowPoint, ringCarrier } from '../drawing/arcs.js';
import { disc, engraved, line, measure, ring, stroke, text } from '../drawing/canvas.js';
import { EARTH_FIT, PAIR, createGlobes } from '../drawing/earth.js';
import { paintQuinary, quinaryScale } from '../drawing/glyphs.js';
import { fitWaveCell, paintWave } from '../drawing/wave.js';
import { heroShape } from '../instrument/geometry.js';
import { readInstrument } from '../instrument/reading.js';
import { EARTH_SIGN, dateLine, msToNextSecond } from '../model/earth.js';
import { cyclesWithin, waveSteps } from '../model/halves.js';
import { shownMeaning, shownName } from '../model/shim-helion-meaning.js';
import { octantFigure, octantNextChange } from '../model/shim-octant-period.js';

/** The ring: its picture's side over the hero radius (the arcs reach 1.28, the light a little further), the Earth in it. */
const RING = Object.freeze({ side: 2.72, largest: 660, earth: 0.55, big: 140 });
/** The reading, in the size of its numerals: the lines above and below them. */
const READING = Object.freeze({ largest: 118, name: 0.66, nameUp: 1.62, meaning: 0.165, meaningUp: 1.1, earth: 0.2, earthDown: 0.72, above: 2.3, below: 0.42, belowEarth: 1.0 });
/** Every term as wide as it can be: two digits and its letter, in its own column, so that nothing moves as it counts. */
const TERMS = Object.freeze([Unit.HELION, Unit.PREON, Unit.FLAVON, Unit.BLINK]);
/** The mirrored Earth, in radii: the name's room between the discs, one above the other or side by side. */
const EARTHS = Object.freeze({ largest: 190, stacked: 1.0, beside: 2.5, name: 0.52 });
const WAVE = Object.freeze({ largest: 980, big: 140 });
/** The Moon's frame: the share of its side the digits take, and how finely the path is asked for. */
const SKY = Object.freeze({ largest: 620, digits: 0.055, points: 12 });
/** The Octant's glyphs: their pitch and the row's width in glyph units, the figures' digits. */
const OCTANT = Object.freeze({ glyphs: 4, pitch: 6.4, width: 24.6, height: 12.4, largest: 30, figure: 6 });

/** How far the fastest ink may move before it is drawn again, px. */
const MOVE_PX = 0.5;

const millis = (cycle) => (cycle.start === null || cycle.end === null ? Infinity : Number(cycle.end - cycle.start) / 1000);
const earliest = (...instants) => instants.reduce((first, t) => (t !== null && t !== undefined && (first === null || t < first) ? t : first), null);
/** A face size at which `words` is no wider than `room`. */
const sizeFor = (ctx, words, font, size, room, tracking = 0) => {
  const width = measure(ctx, words, font(size), tracking * size);
  return width > room ? (size * room) / width : size;
};

/**
 * @param {import('../../lib/fractonica.js').Fractonica} frc
 * @param {import('../../lib/fractonica.js').Catalogue} cat
 */
export function createVariants(frc, cat) {
  const helionLevel = frc.unitLevel(Unit.HELION);
  const flavonLevel = frc.unitLevel(Unit.FLAVON);
  const globes = createGlobes(frc);
  /** The Earth's pictures are made once a Flavon, at its start. */
  const flavonOf = (frame) => frame.cycle(flavonLevel);

  /** The running Helion's name, centred on (x, y), no wider than `room`. */
  function paintName(ctx, words, x, y, size, room) {
    const { color, font } = theme();
    const face = (px) => canvasFont('reading', px, font.readingWeight);
    text(ctx, words, x, y, { font: face(sizeFor(ctx, words, face, size, room)), color: color.bone, align: 'center' });
  }

  /* ---- ring --------------------------------------------------------------- */

  let nest = null;
  let nestKey = '';
  const ringVariant = {
    size(room) {
      const side = Math.min(room.width, room.height, RING.largest);
      return { width: side, height: side };
    },
    paint(ctx, box, frame) {
      const { color, line: weight, glow } = theme();
      const cx = box.x + box.width / 2;
      const cy = box.y + box.height / 2;
      const R = box.width / RING.side;
      const big = R > RING.big;
      const scale = Math.min(1.3, Math.max(0.72, R / (big ? 172 : 102)));
      const sigma = (big ? glow.sigmaDesktop : glow.sigmaPhone) * Math.min(1, scale + 0.1);
      const shape = heroShape(frc, helionLevel, big ? 3 : 2, R, (big ? 7 : 4.6) * scale);
      const key = `${cx}|${cy}|${R}`;
      if (key !== nestKey) {
        nestKey = key;
        nest = buildNest(frc, ringCarrier(frc, cx, cy, shape.carrier), helionLevel, { depth: shape.depth, minRadius: 0 });
      }
      const reading = readInstrument(frame, helionLevel, shape.depth, 'pure');
      const carrier = nest.carrier;
      const elapsed = new Path2D();
      const toCome = new Path2D();
      if (reading.fraction > 0) frc.traceArc(elapsed, carrier, 0, reading.fraction);
      if (reading.fraction < 1) frc.traceArc(toCome, carrier, reading.fraction, 1);
      stroke(ctx, toCome, { color: color.etch2, width: weight.engrave });
      stroke(ctx, elapsed, { color: color.lumenDim, width: weight.carrierLit });
      const path = reading.steps ? nestPath(nest, reading.steps) : null;
      paintNest(ctx, frc, nest, path, { heroWidth: (big ? weight.heroDesktop : weight.heroPhone) * Math.max(0.8, scale), sigma });

      const beadRadius = (big ? 2.4 : 1.8) * Math.max(0.8, scale);
      for (let j = 0; j < reading.beads.count; j += 1) {
        const at = frc.arcPoint(carrier, j / reading.beads.count);
        const lit = j <= reading.beads.lit;
        disc(ctx, at.x, at.y, beadRadius, { color: lit ? color.bone : color.void });
        ring(ctx, at.x, at.y, beadRadius, { color: lit ? color.bone : color.etch3, width: 0.8 });
      }
      const now = path ? nowPoint(frc, nest, path) : null;
      if (now) paintNowPoint(ctx, now, (big ? 3.2 : 2.6) * Math.max(0.8, scale), sigma);

      const flavon = flavonOf(frame);
      const radius = R * RING.earth;
      const earth = globes('whole', flavon.start ?? frame.t, radius * ctx.ratio, theme().globe);
      if (earth) ctx.drawImage(earth, cx - (radius * EARTH_FIT) / 2, cy - (radius * EARTH_FIT) / 2, radius * EARTH_FIT, radius * EARTH_FIT);

      const deepest = nest.layers[nest.layers.length - 1];
      const arc = deepest.arcs[0];
      const frameMs = ((millis(frame.cycle(deepest.level)) / 2) * MOVE_PX) / (Math.abs(arc.sweep) * arc.radius);
      return { next: earliest(flavon.end, ...reading.changes), frameMs };
    },
  };

  /* ---- reading ------------------------------------------------------------ */

  /** The widths of the reading's columns at a size of 1, by theme: two digits (the widest) and the term's letter. */
  const columnsOf = new Map();
  function columns(ctx) {
    const { name, font } = theme();
    let found = columnsOf.get(name);
    if (!found) {
      const face = canvasFont('reading', 100, font.readingWeight);
      const digits = Math.max(...[...'0123456789'].map((digit) => measure(ctx, digit + digit, face))) / 100;
      const letters = TERMS.map((unit) => measure(ctx, frc.formatLevelName(frc.unitLevel(unit)), face) / 100);
      const space = measure(ctx, ' ', face) / 100;
      found = { digits, letters, space, width: 4 * digits + letters.reduce((sum, width) => sum + width, 0) + 3 * space };
      columnsOf.set(name, found);
    }
    return found;
  }
  const readingVariant = {
    size(room, ctx, mode) {
      const { width } = columns(ctx);
      const below = mode === 'earth' ? READING.belowEarth : READING.below;
      const size = Math.min(READING.largest, room.width / width, room.height / (READING.above + below));
      return { width: size * width, height: size * (READING.above + below) };
    },
    paint(ctx, box, frame, mode) {
      const { color, font } = theme();
      const across = columns(ctx);
      const size = box.width / across.width;
      const base = box.y + READING.above * size;
      const middle = box.x + box.width / 2;
      const date = frame.date();
      paintName(ctx, shownName(frc, date.eta) ?? '', middle, base - READING.nameUp * size, READING.name * size, box.width);
      const meaning = engraved(shownMeaning(frc, date.eta) ?? '');
      const tracking = font.capsTracking;
      const caps = (px) => canvasFont('caps', px);
      const small = sizeFor(ctx, meaning, caps, Math.max(7.5, READING.meaning * size), box.width, tracking);
      text(ctx, meaning, middle, base - READING.meaningUp * size, { font: caps(small), color: color.ash, align: 'center', tracking: small * tracking });

      const face = canvasFont('reading', size, font.readingWeight);
      let pen = box.x;
      TERMS.forEach((unit, k) => {
        const [, digits, letter] = frc.formatDateTerm(date, unit).match(/^([^α-ω]*)(.*)$/);
        pen += across.digits * size;
        text(ctx, digits, pen, base, { font: face, color: color.bone, align: 'right' });
        text(ctx, letter, pen, base, { font: face, color: color.ash });
        pen += (across.letters[k] + across.space) * size;
      });
      const blink = frame.cycle(frc.unitLevel(Unit.BLINK));
      if (mode !== 'earth') return { next: blink.end };
      const words = `${EARTH_SIGN} ${dateLine(frc, frame.t)}`;
      const earthFace = (px) => `${font.earthStyle} ${canvasFont('reading', px, font.earthWeight)}`;
      const earthPx = sizeFor(ctx, words, earthFace, Math.max(9, READING.earth * size), box.width);
      text(ctx, words, middle, base + READING.earthDown * size, { font: earthFace(earthPx), color: color.earth, align: 'center' });
      return { next: blink.end, frameMs: msToNextSecond(frc, frame.t) };
    },
  };

  /* ---- earths ------------------------------------------------------------- */

  /** Side by side where the room is wider than it is tall. */
  const beside = (room) => room.width > room.height * 1.1;
  const earthsVariant = {
    size(room) {
      const flat = beside(room);
      const across = flat ? 2 * PAIR.box + EARTHS.beside : PAIR.box;
      const down = flat ? PAIR.box : 2 * PAIR.box + EARTHS.stacked;
      const radius = Math.min(EARTHS.largest, room.width / across, room.height / down);
      return { width: across * radius, height: down * radius };
    },
    paint(ctx, box, frame) {
      const flat = box.width > box.height;
      const radius = flat ? box.height / PAIR.box : box.width / PAIR.box;
      const side = PAIR.box * radius;
      const flavon = flavonOf(frame);
      const pair = globes('pair', flavon.start ?? frame.t, radius * ctx.ratio, theme().globe);
      if (pair) {
        ctx.drawImage(pair[0], box.x, box.y, side, side);
        ctx.drawImage(pair[1], box.x + box.width - side, box.y + box.height - side, side, side);
      }
      const size = radius * EARTHS.name * (flat ? 1 : 0.8);
      paintName(ctx, shownName(frc, frame.date().eta) ?? '', box.x + box.width / 2, box.y + box.height / 2 + size * 0.34, size, flat ? radius * (EARTHS.beside - 0.2) : box.width);
      return { next: earliest(flavon.end, frame.cycle(helionLevel).end) };
    },
  };

  /* ---- wave --------------------------------------------------------------- */

  let cell = null;
  /** The wave's reach over its width is the same at every size. */
  const shapeOf = () => {
    const unit = fitWaveCell(frc, helionLevel, 100, 1e6, 2);
    return (2 * unit.reach) / unit.width;
  };
  let waveShape = null;
  const waveVariant = {
    size(room) {
      waveShape ??= shapeOf();
      const margin = 1.03; // the light round the outermost arcs
      const width = Math.min(room.width, WAVE.largest, room.height / (waveShape * margin));
      return { width, height: width * waveShape * margin };
    },
    paint(ctx, box, frame) {
      const { color, line: weight, glow } = theme();
      const radius = box.width / 4;
      const big = radius > WAVE.big;
      const depth = big ? 3 : 2;
      if (!cell || Math.abs(cell.radius - radius) > 0.01) cell = fitWaveCell(frc, helionLevel, radius, 1e6, depth);
      const axisY = box.y + box.height / 2;
      line(ctx, box.x, axisY, box.x + box.width, axisY, { color: color.etch2, width: weight.engrave });
      const sigma = big ? glow.sigmaDesktop : glow.sigmaPhone;
      const now = waveSteps(frame, helionLevel, cell.halves[0].layers.length);
      const point = paintWave(ctx, frc, cell, { originX: box.x, axisY, left: box.x + 1, right: box.x + box.width - 1, first: 0, last: 0 }, now, { heroWidth: big ? weight.heroDesktop : weight.heroPhone, sigma });
      if (point) paintNowPoint(ctx, point, big ? 3.2 : 2.6, sigma);
      const layers = cell.halves[0].layers;
      const deepest = layers[layers.length - 1];
      const arc = deepest.arcs[0];
      const frameMs = ((millis(frame.cycle(deepest.level)) / 2) * MOVE_PX) / (Math.abs(arc.sweep) * arc.radius);
      return { next: earliest(frame.cycle(helionLevel).end, frame.cycle(helionLevel + 1).end), frameMs };
    },
  };

  /* ---- sky ---------------------------------------------------------------- */

  /** The running Nuclide's path, asked for once: l, b pairs, `SKY.points` a Helion. */
  let sky = { cycle: null, path: null, helions: 0 };
  function pathOf(nuclide) {
    if (sky.cycle !== nuclide.cycle) {
      const helions = cyclesWithin(frc, nuclide.level, helionLevel);
      let path = null;
      try {
        if (nuclide.start !== null && nuclide.end !== null) path = frc.moonPath(nuclide.start, nuclide.end, helions * SKY.points);
      } catch {
        path = null;
      }
      sky = { cycle: nuclide.cycle, path, helions };
    }
    return sky;
  }
  const skyVariant = {
    size(room) {
      const side = Math.min(room.width, room.height, SKY.largest);
      return { width: side, height: side };
    },
    paint(ctx, box, frame) {
      const { color, line: weight, glow, font } = theme();
      const { half, cells } = frc.frame;
      const digit = box.width * SKY.digits;
      const side = box.width - 2 * digit; // the digits stand right of it and under it; the same is left free on the other side
      const x0 = box.x + digit;
      const y0 = box.y + digit;
      const step = side / cells;
      const scale = side / (2 * half);
      const at = (l, b) => ({ x: x0 + (half - l) * scale, y: y0 + (half - b) * scale });
      const nuclide = frame.cycle(frc.unitLevel(Unit.NUCLIDE));
      const flavon = flavonOf(frame);
      const next = earliest(flavon.end, nuclide.end);
      let view = null;
      try {
        view = frc.moonView(flavon.start ?? frame.t);
      } catch {
        view = null;
      }

      // the cell the Earth is in, the frame, its digits
      if (view) {
        ctx.save();
        ctx.globalAlpha = 0.55;
        ctx.fillStyle = color.lumenDim;
        ctx.fillRect(x0 + view.col * step, y0 + view.row * step, step, step);
        ctx.restore();
      }
      const grid = new Path2D();
      for (let k = 1; k < cells; k += 1) {
        grid.moveTo(x0 + k * step, y0);
        grid.lineTo(x0 + k * step, y0 + side);
        grid.moveTo(x0, y0 + k * step);
        grid.lineTo(x0 + side, y0 + k * step);
      }
      stroke(ctx, grid, { color: color.etch2, width: weight.engrave });
      const frameOf = new Path2D();
      frameOf.rect(x0, y0, side, side);
      stroke(ctx, frameOf, { color: color.etch3, width: weight.tick });
      if (view) {
        const lit = new Path2D();
        lit.rect(x0 + view.col * step, y0 + view.row * step, step, step);
        stroke(ctx, lit, { color: color.lumenMid, width: weight.tick });
      }
      const size = digit * 0.62;
      const face = canvasFont('reading', size, font.valueWeight);
      for (let k = 0; k < cells; k += 1) {
        text(ctx, String(k), x0 + side + digit * 0.55, y0 + (k + 0.5) * step + size * 0.35, { font: face, color: view && k === view.row ? color.bone : color.etch3, align: 'center' });
        text(ctx, String(k), x0 + (k + 0.5) * step, y0 + side + digit * 0.8, { font: face, color: view && k === view.col ? color.bone : color.etch3, align: 'center' });
      }

      const { path, helions } = pathOf(nuclide);
      if (path) {
        const last = path.length / 2 - 1;
        const point = (k) => at(path[2 * k], path[2 * k + 1]);
        const passed = Math.min(last, Math.max(0, Math.floor(nuclide.fraction * last)));
        const here = view ? at(view.l, view.b) : point(passed);
        const elapsed = new Path2D();
        const ahead = new Path2D();
        elapsed.moveTo(point(0).x, point(0).y);
        for (let k = 1; k <= passed; k += 1) elapsed.lineTo(point(k).x, point(k).y);
        elapsed.lineTo(here.x, here.y);
        ahead.moveTo(here.x, here.y);
        for (let k = passed + 1; k <= last; k += 1) ahead.lineTo(point(k).x, point(k).y);
        stroke(ctx, ahead, { color: color.etch3, width: weight.ringMinor });
        stroke(ctx, elapsed, { color: color.lumenMid, width: weight.heroPhone, glow: { sigma: glow.sigmaPhone, alpha: glow.arc } });

        // a tick where each Helion begins, a longer one at each ζ, an arrow in the middle of each ζ
        const zeta = frc.factor(helionLevel - 1);
        const done = new Path2D();
        const toCome = new Path2D();
        for (let k = 1; k < helions; k += 1) {
          const p = k * SKY.points;
          const { x, y } = point(p);
          const a = point(p - 1);
          const b = point(p + 1);
          const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const ux = (b.x - a.x) / length;
          const uy = (b.y - a.y) / length;
          const reach = side * (k % zeta === 0 ? 0.014 : 0.007);
          const ink = p <= passed ? done : toCome;
          ink.moveTo(x - uy * reach, y + ux * reach);
          ink.lineTo(x + uy * reach, y - ux * reach);
        }
        for (let k = zeta / 2; k < helions; k += zeta) {
          const p = Math.round(k * SKY.points);
          const { x, y } = point(p);
          const a = point(p - 1);
          const b = point(p + 1);
          const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
          const ux = (b.x - a.x) / length;
          const uy = (b.y - a.y) / length;
          const r = side * 0.011;
          const ink = p <= passed ? done : toCome;
          ink.moveTo(x - ux * r - uy * r * 0.8, y - uy * r + ux * r * 0.8);
          ink.lineTo(x + ux * r * 0.7, y + uy * r * 0.7);
          ink.lineTo(x - ux * r + uy * r * 0.8, y - uy * r - ux * r * 0.8);
        }
        stroke(ctx, toCome, { color: color.etch3, width: weight.tick });
        stroke(ctx, done, { color: color.lumenMid, width: weight.tick });
        const start = point(0);
        disc(ctx, start.x, start.y, Math.max(2, side * 0.006), { color: color.bone });

        // the Earth where it is, at its true size in the frame
        if (view) {
          const radius = view.radius * scale;
          const earth = globes('whole', flavon.start ?? frame.t, radius * ctx.ratio, theme().globe);
          if (earth) ctx.drawImage(earth, here.x - (radius * EARTH_FIT) / 2, here.y - (radius * EARTH_FIT) / 2, radius * EARTH_FIT, radius * EARTH_FIT);
        }
      }
      return { next };
    },
  };

  /* ---- glyphs ------------------------------------------------------------- */

  const glyphsVariant = {
    size(room) {
      const u = Math.min(OCTANT.largest, room.width / OCTANT.width, room.height / OCTANT.height);
      return { width: u * OCTANT.width, height: u * OCTANT.height };
    },
    paint(ctx, box, frame) {
      const { color, glow, font } = theme();
      const octant = cat.octantAt(frame.t);
      const unit = box.width / OCTANT.width;
      const u = unit * Math.min(1, quinaryScale(frc));
      const middle = box.x + box.width / 2;
      const y = box.y + 4.2 * unit;
      const light = { sigma: glow.sigmaPhone * Math.max(1, unit / 12), alpha: glow.glyph };
      for (let k = 0; k < OCTANT.glyphs; k += 1) {
        const x = middle + (k - (OCTANT.glyphs - 1) / 2) * OCTANT.pitch * unit;
        paintQuinary(ctx, frc.octantDigit(octant.value, k + 1), { x, y, u, snap: true, strokes: 1 }, { color: color.lumen, glow: light });
      }
      const figures = [
        ['octant', frc.formatCount(octant.index + 1)],
        ['phase', octantFigure(frc, octant.value, OCTANT.figure)],
        ['slip', octantFigure(frc, octant.slip, OCTANT.figure)],
      ];
      const label = Math.max(6.5, unit * 0.56);
      const value = Math.max(13, unit * 1.5);
      figures.forEach(([word, reading], k) => {
        const x = middle + ((k - 1) * box.width) / 3;
        text(ctx, engraved(word), x, box.y + 9.6 * unit, { font: canvasFont('caps', label), color: color.ash, align: 'center', tracking: label * font.capsTracking });
        text(ctx, reading, x, box.y + 11.9 * unit, { font: canvasFont('reading', value, font.valueWeight), color: color.bone, align: 'center' });
      });
      return { next: octantNextChange(frc, cat, octant, OCTANT.figure) };
    },
  };

  return Object.freeze({ ring: ringVariant, reading: readingVariant, earths: earthsVariant, wave: waveVariant, sky: skyVariant, glyphs: glyphsVariant });
}
