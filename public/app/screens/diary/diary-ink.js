/**
 * diary-ink.js - what the DIARY's pages are drawn with: the page's frame (millimetres of paper, written for A5 and
 * scaled), text in the app's faces and tones, the quinary glyph alone or as an odometer, lines to write on, prose
 * that wraps, and the wave of nested arcs (every arc the core's, written as SVG by `frc.arcSvgPath`). Used by
 * diary-pages.js and diary-glossary-pages.js. The ink's tones and type styles are diary.css's (`p-*` classes).
 */
import { engraved } from '../../drawing/canvas.js';
import { SUN_PITCH, quinaryInk, quinaryTop } from '../../drawing/glyphs.js';
import { buildNest, nestPath } from '../../drawing/arcs.js';
import { EARTH_SIGN } from '../../model/earth.js';
import { QUINARY_BOUNDS } from '../../model/shim-quinary-glyph.js';
import { svg } from '../../shell/dom.js';

/** A5, the size the pages are written for (mm). */
const BASE = Object.freeze({ width: 148, height: 210 });
/** Lines to write on: mm apart (scaled a little with the page, never as much). */
const LINE_PITCH = 6;
/** Glyph height in design units (every state's box, the dot included). */
const GLYPH_HEIGHT = QUINARY_BOUNDS.maxY - QUINARY_BOUNDS.minY;
export const SEP = '  ·  ';

export const fixed = (n) => +n.toFixed(3);

/** The ink's tones and type styles (diary.css): written p-<name>, apart from the app's own .ink, .lit, .wave. */
const TONES = new Set(['ink', 'soft', 'faint', 'hair', 'lit', 'sol', 'closing', 'thin', 'value', 'wide']);
export const tone = (cls) =>
  cls
    .split(' ')
    .filter(Boolean)
    .map((name) => (TONES.has(name) ? `p-${name}` : name))
    .join(' ');

/** How large the headers are drawn, by the screen's setting (the first diary's were "too big": large is them). */
export const HEADER_SCALES = Object.freeze({ small: 0.6, medium: 0.75, large: 1 });
export const DEFAULT_HEADERS = 'medium';

/**
 * The page's frame: its size, scale, and the box inside its margins (the inner margin, at the binding, is the
 * wider; tabs need room at the outer edge). `s` scales everything from A5; `hd` is `s` times the header scale, for
 * the headers of a page and of its sections (their type, glyphs and the room they take).
 * @param {[number, number]} size mm
 * @param {number} number the page's number (odd: a right-hand page)
 * @param {boolean} tabs
 * @param {number} [headers] a HEADER_SCALES value
 */
export function pageFrame([width, height], number, tabs, headers = 1) {
  const s = Math.min(width / BASE.width, height / BASE.height);
  const recto = number % 2 === 1;
  const inner = 16 * s;
  const outer = (tabs ? 14 : 11) * s;
  const left = recto ? inner : outer;
  const right = width - (recto ? outer : inner);
  return { W: width, H: height, s, hd: s * headers, recto, top: 11 * s, bottom: height - 13 * s, left, right, width: right - left, pitch: LINE_PITCH * Math.min(1.25, Math.max(0.85, Math.sqrt(s))) };
}

/** Where Nuclide n's tab stands at the outer edge: thirteen heights (the Delta's Nuclides), top to bottom. */
export function tabSlot(frame, n, count) {
  const top = frame.top + 4 * frame.s;
  const step = (frame.bottom - 4 * frame.s - top) / count;
  return { y0: top + n * step, y1: top + (n + 1) * step, step };
}

/* ---------------------------------------------------------------- ink */

/** Text, its size in mm; `cls` picks face and colour (diary.css). */
export function text(content, x, y, size, cls, anchor = 'start') {
  return svg('text', { x: fixed(x), y: fixed(y), 'font-size': fixed(size), class: tone(cls), 'text-anchor': anchor === 'start' ? null : anchor }, content);
}

/** Engraved words (capitals, Greek letters left as they are). */
export const caps = (content, x, y, size, cls = 'soft', anchor = 'start') => text(engraved(content), x, y, size, `t-caps ${cls}`, anchor);

/** A reading ("34η"): numerals in ink, letters and '#' softer, as the app sets a reading. */
export function reading(content, x, y, size, cls = '', anchor = 'start') {
  const node = svg('text', { x: fixed(x), y: fixed(y), 'font-size': fixed(size), class: tone(`t-read ${cls}`), 'text-anchor': anchor === 'start' ? null : anchor });
  for (const [, digits, letters] of content.matchAll(/([^A-Za-zα-ωΑ-Ω#]*)([A-Za-zα-ωΑ-Ω#]*)/g)) {
    if (digits) node.append(digits);
    if (letters) node.append(svg('tspan', { class: 'u' }, letters));
  }
  return node;
}

/** A path of hairlines (one element for many lines). */
export function lines(d, cls, width) {
  return svg('path', { d, class: tone(`l ${cls}`), 'stroke-width': fixed(width) });
}

/** Lines to write on, from y0 to y1 (the first a pitch below y0). */
export function writingLines(frame, x0, x1, y0, y1) {
  let d = '';
  for (let y = y0 + frame.pitch; y <= y1 + 0.01; y += frame.pitch) d += `M${fixed(x0)} ${fixed(y)}H${fixed(x1)}`;
  return d ? lines(d, 'hair', 0.2 * frame.s) : null;
}

/** One quinary glyph whose box is centred on (x, cy), `height` mm tall, its stem at x (one stroke: the GLYPHS'). */
export function glyph(state, x, cy, height, cls, strokes = 2) {
  const u = height / GLYPH_HEIGHT;
  return svg('g', { class: tone(`g ${cls}`) }, ...quinaryInk(state, { u, x, y: quinaryTop(cy, u), strokes }));
}

/**
 * An odometer of glyphs (coarsest first, at the left) whose boxes are centred on y = cy, the first glyph's stem at
 * x, `height` mm tall, the stems SUN_PITCH design units apart as the Sun's glyphs on NOW.
 * @returns {{ group: SVGGElement, width: number }} width: from the first glyph's left edge to the last's right
 */
export function odometer(states, x, cy, height, cls, strokes = 2) {
  const u = height / GLYPH_HEIGHT;
  const group = svg('g', { class: tone(`g ${cls}`) });
  states.forEach((state, k) => group.append(...quinaryInk(state, { u, x: x + k * SUN_PITCH * u, y: quinaryTop(cy, u), strokes })));
  return { group, width: (QUINARY_BOUNDS.maxX - QUINARY_BOUNDS.minX + SUN_PITCH * (states.length - 1)) * u };
}

/** The left edge of a glyph's box whose stem is at x (a glyph `height` mm tall), and the box's width. */
export const glyphBox = (height) => ({ left: (QUINARY_BOUNDS.minX * height) / GLYPH_HEIGHT, width: ((QUINARY_BOUNDS.maxX - QUINARY_BOUNDS.minX) * height) / GLYPH_HEIGHT });

/** Prose is laid out this many times larger and drawn scaled down (no browser's least type size applies to it). */
export const PROSE_SCALE = 10;

/**
 * A figure to set in prose: an SVG `width` x `height` mm (its user units millimetres, as a page's), sized for the
 * prose's scale. Its text and lines take the page's ink (it is an `svg.dp` too).
 */
export function figure(width, height, children, cls = '') {
  const element = svg('svg', { class: ['dp', 'dp-figure', cls].filter(Boolean).join(' '), viewBox: `0 0 ${fixed(width)} ${fixed(height)}`, 'aria-hidden': 'true' }, ...children.filter(Boolean));
  element.style.width = `${fixed(width * PROSE_SCALE)}px`;
  element.style.height = `${fixed(height * PROSE_SCALE)}px`;
  return element;
}

/**
 * Prose that wraps: HTML (`blocks`, paragraphs and headings made with `h`) in a foreignObject of `width` x
 * `height` mm at (x, y), its type `size` mm (diary.css `.dp-prose`). Printed as text, like the rest of the page.
 */
export function prose(x, y, width, height, size, blocks, cls = '') {
  const body = document.createElement('div');
  body.className = ['dp-prose', cls].filter(Boolean).join(' ');
  body.style.fontSize = `${fixed(size * PROSE_SCALE)}px`;
  body.append(...blocks.filter(Boolean));
  const box = svg('foreignObject', { x: 0, y: 0, width: fixed(width * PROSE_SCALE), height: fixed(height * PROSE_SCALE) }, body);
  return svg('g', { transform: `translate(${fixed(x)} ${fixed(y)}) scale(${1 / PROSE_SCALE})` }, box);
}

/** An Earth text, led by the Earth sign. */
export function earthText(content, x, y, size, anchor = 'start') {
  const node = svg('text', { x: fixed(x), y: fixed(y), 'font-size': fixed(size), class: 't-earth', 'text-anchor': anchor === 'start' ? null : anchor });
  node.append(svg('tspan', { class: 'sign' }, `${EARTH_SIGN} `), content);
  return node;
}

/* --------------------------------------------------------------- waves */

/** A wave root of the core, scaled to `radius` mm, its cycle's start at x = 0 (drawing/wave.js does the same). */
export function rootArc(frc, half, radius) {
  const root = frc.arcWaveRoot(half);
  return { cx: root.cx * radius, cy: root.cy * radius, radius: root.radius * radius, start: root.start, sweep: root.sweep };
}

/** One cycle of `level` as the WAVE draws it (two half-cycle nests), at `radius` mm, and how far its ink reaches. */
export function waveCell(frc, level, radius, depth, minRadius) {
  const halves = [0, 1].map((half) => buildNest(frc, rootArc(frc, half, radius), level, { depth, ring: false, parity: half, minRadius }));
  let reach = radius;
  for (const nest of halves) for (const layer of nest.layers) for (const arc of layer.arcs) reach = Math.max(reach, Math.abs(arc.cy) + arc.radius);
  return { level, radius, width: 4 * radius, reach, halves };
}

/** The largest cell no wider than `width` whose ink stays within `reach` of its axis. */
export function fitCell(frc, level, width, reach, depth, minRadius) {
  const cell = waveCell(frc, level, width / 4, depth, minRadius);
  return cell.reach <= reach ? cell : waveCell(frc, level, (cell.radius * reach) / cell.reach, depth, minRadius);
}

/** Stroke widths (× s) per layer: [elapsed, to come, marked]; the carrier first. */
const WAVE_WIDTHS = Object.freeze({ carrier: [0.22, 0.16], layers: [[0.5, 0.3, 0.75], [0.24, 0.16, 0.3], [0.14, 0.1, 0.16]] });

/**
 * A wave cell as SVG, at (x0, axis): elapsed arcs lit up to `now` (the WAVE's path, model/halves.js waveSteps;
 * null: everything in soft ink), the first-layer arcs whose index (counted over both halves) is in `marked` in ink,
 * with everything under them, and a point at now.
 */
export function waveInk(frc, cell, x0, axis, now, marked, s) {
  // a wave with no now (the cover) is drawn whole in soft ink, not as all to come
  const rest = now === null ? 'soft' : 'faint';
  const groups = new Map();
  const add = (key, width, d) => {
    if (!groups.has(key)) groups.set(key, { width, parts: [] });
    groups.get(key).parts.push(d);
  };
  const m0 = cell.halves[0].layers[0]?.m ?? 1;
  let point = null;
  for (let half = 0; half < 2; half += 1) {
    const nest = cell.halves[half];
    const state = now === null ? 1 : Math.sign(half - now.half);
    const split = state < 0 ? 1 : state > 0 ? 0 : now.progress;
    if (split > 0) add('lit', WAVE_WIDTHS.carrier[0] * s, frc.arcSvgPath(nest.carrier, 0, split));
    if (split < 1) add(rest, WAVE_WIDTHS.carrier[1] * s, frc.arcSvgPath(nest.carrier, split, 1));
    const path = state === 0 ? nestPath(nest, now.steps) : null;
    nest.layers.forEach((layer, d) => {
      const [done, todo, mark] = WAVE_WIDTHS.layers[Math.min(d, WAVE_WIDTHS.layers.length - 1)];
      // how many arcs of this layer lie under one arc of the first
      let under = 1;
      for (let k = 1; k <= d; k += 1) under *= nest.layers[k].m;
      layer.arcs.forEach((arc, i) => {
        let elapsed;
        if (state !== 0) elapsed = state < 0 ? 1 : 0;
        else if (d < path.length) elapsed = i < path[d].index ? 1 : i > path[d].index ? 0 : path[d].progress;
        else elapsed = 0;
        const own = marked.has(half * m0 + Math.floor(i / under));
        if (own) {
          add(`ink${d}`, mark * s, frc.arcSvgPath(arc, 0, 1));
          return;
        }
        if (elapsed > 0) add(`lit${d}`, done * s, frc.arcSvgPath(arc, 0, elapsed));
        if (elapsed < 1) add(`${rest}${d}`, todo * s, frc.arcSvgPath(arc, elapsed, 1));
      });
    });
    if (state === 0 && path.length > 0) {
      const last = path[path.length - 1];
      const at = frc.arcPoint(nest.layers[path.length - 1].arcs[last.index], last.progress);
      point = { x: at.x, y: at.y };
    }
  }
  const g = svg('g', { class: 'dp-wave', transform: `translate(${fixed(x0)} ${fixed(axis)})` });
  for (const [key, { width, parts }] of groups) g.append(lines(parts.join(''), key.replace(/\d+$/, ''), width));
  if (point) g.append(svg('circle', { cx: fixed(point.x), cy: fixed(point.y), r: fixed(0.9 * s), class: 'now-dot' }));
  return g;
}

