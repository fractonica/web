/**
 * glyphs.js - the phase glyphs on a canvas and in the DOM.
 *
 * Every phase glyph the app shows is the two-stroke balanced QUINARY glyph
 * (48 states), which replaced the core's ternary glyphs (the owner,
 * 2026-12-08): one for the pair at the centre of the instrument and of the
 * LENS and in the period countdowns, two for the Sun's three. Its outline
 * comes from `model/shim-quinary-glyph.js`, not yet from the core:
 * `paintQuinary`, `quinaryExtent`, `quinarySvg` / `updateQuinarySvg`. Nothing
 * here knows what a state means; it only places outlines: `u` px per design
 * unit, stems `pitch` units apart.
 *
 * Two renderers: a canvas one and an SVG one (glyphs that live in the DOM
 * flow: the countdowns', the Sun's).
 */
import { circlePath, fill, snapToPixelCentre, stroke } from './canvas.js';
import { QUINARY_BOUNDS, QUINARY_BOX_CENTRE, quinaryOutline } from '../model/shim-quinary-glyph.js';

const SVG_NS = 'http://www.w3.org/2000/svg';
/** Stems of the Sun's glyphs are this many design units apart. */
export const SUN_PITCH = 6.4;

/**
 * The `u` nearest to the wanted one at which the ink (0.3 u) is a whole
 * number of device pixels, so that a snapped stem is perfectly crisp
 * (DESIGN.md section 6). Used for the big glyph only.
 */
export function crispUnit(frc, u, ratio) {
  const inkPerUnit = frc.constants.GLYPH_INK / frc.constants.GLYPH_UNIT;
  const pixels = Math.max(1, Math.round(u * inkPerUnit * ratio));
  return pixels / (inkPerUnit * ratio);
}

/* ---- the quinary glyph (outline from the shim, model/shim-quinary-glyph.js) ---- */

/** Path2D outlines of quinary states by "index@u/strokes". */
const quinaryOutlines = new Map();
function quinaryPaths(index, u, strokes) {
  const key = `${index}@${u}/${strokes}`;
  let found = quinaryOutlines.get(key);
  if (!found) {
    if (quinaryOutlines.size > 400) quinaryOutlines.clear();
    const outline = quinaryOutline(index, { u }, strokes);
    found = { stroke: new Path2D(outline.stroke), fill: outline.dot ? circlePath(outline.dot.x, outline.dot.y, outline.dot.r) : null, lineWidth: outline.lineWidth };
    quinaryOutlines.set(key, found);
  }
  return found;
}

/**
 * The quinary glyph is drawn as tall as the pair of two-stroke ternary glyphs it replaced (their ink, the dot
 * included, from the core's bounds): `u` px per unit of the pair becomes `u * quinaryScale(frc)` for the glyph.
 * @param {import('../../lib/fractonica.js').Fractonica} frc
 */
export function quinaryScale(frc) {
  const bounds = frc.glyphBounds(2);
  const pair = (bounds.maxY - bounds.minY) / frc.constants.GLYPH_UNIT;
  return pair / (QUINARY_BOUNDS.maxY - QUINARY_BOUNDS.minY);
}

/**
 * How far the ink of a quinary glyph can reach from the point paintQuinary centres it on, in design units (every
 * state's box, the dot included). A circle of radius r holds the glyph whenever u <= r / quinaryExtent(...).
 * @param {{ dy?: number }} [place] dy: the glyph's centre below the point, in u
 */
export function quinaryExtent({ dy = 0 } = {}) {
  const x = Math.max(-QUINARY_BOUNDS.minX, QUINARY_BOUNDS.maxX);
  const top = dy - QUINARY_BOX_CENTRE + QUINARY_BOUNDS.minY;
  const bottom = dy - QUINARY_BOX_CENTRE + QUINARY_BOUNDS.maxY;
  return Math.hypot(x, Math.max(-top, bottom));
}

/**
 * Draw one quinary glyph on a canvas, centred on (x, y).
 * @param {CanvasRenderingContext2D & { ratio?: number }} ctx
 * @param {number} index the state, 0..47 (one stroke: 0..7)
 * @param {{ x: number, y: number, u: number, snap?: boolean, strokes?: 1 | 2 }} place (x, y) the centre of the glyph
 *   box; u px per design unit
 * @param {{ color: string, alpha?: number, glow?: { sigma: number, alpha: number } | null }} style
 */
export function paintQuinary(ctx, index, { x, y, u, snap = false, strokes = 2 }, style) {
  const ratio = ctx.ratio ?? 1;
  const glyph = quinaryPaths(index, u, strokes);
  const top = y - QUINARY_BOX_CENTRE * u;
  // ink of an odd number of device pixels sits on a pixel centre, an even one on a pixel edge
  const odd = Math.round(glyph.lineWidth * ratio) % 2 === 1;
  const crisp = (value) => (odd ? snapToPixelCentre(value, ratio) : Math.round(value * ratio) / ratio);
  ctx.save();
  ctx.translate(snap ? crisp(x) : x, snap ? crisp(top) : top);
  stroke(ctx, glyph.stroke, { ...style, width: glyph.lineWidth });
  if (glyph.fill) fill(ctx, glyph.fill, style);
  ctx.restore();
}

/**
 * Quinary glyphs as an inline SVG element for the DOM flow (colour from CSS: `stroke: currentColor` on
 * `.glyphs path`, see styles/app.css, so it takes the colour of its context, lumen or sol): one glyph (the
 * countdowns) or a row of them `pitch` design units apart (the Sun's odometer).
 * @param {number | readonly number[]} states a state 0..47 (one stroke: 0..7), or a row of them, coarsest first
 * @param {{ u: number, pitch?: number, strokes?: 1 | 2 }} place
 * @returns {SVGSVGElement} `data-state` holds the state(s), space-separated
 */
export function quinarySvg(states, { u, pitch = SUN_PITCH, strokes = 2 }) {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('class', 'glyphs');
  svg.setAttribute('aria-hidden', 'true');
  updateQuinarySvg(svg, states, { u, pitch, strokes });
  return svg;
}

/** Redraw a `quinarySvg` element when its states (or its size) change; cheap when they did not. */
export function updateQuinarySvg(svg, states, { u, pitch = SUN_PITCH, strokes = 2 }) {
  const row = typeof states === 'number' ? [states] : [...states];
  const key = `${row.join(' ')}@${u}/${pitch}/${strokes}`;
  if (svg.dataset.key === key) return;
  svg.dataset.key = key;
  svg.dataset.state = row.join(' ');
  const left = QUINARY_BOUNDS.minX * u;
  const top = QUINARY_BOUNDS.minY * u;
  const width = (QUINARY_BOUNDS.maxX - QUINARY_BOUNDS.minX) * u + pitch * u * Math.max(0, row.length - 1);
  const height = (QUINARY_BOUNDS.maxY - QUINARY_BOUNDS.minY) * u;
  svg.setAttribute('viewBox', `${left} ${top} ${width} ${height}`);
  svg.setAttribute('width', width.toFixed(2));
  svg.setAttribute('height', height.toFixed(2));
  svg.replaceChildren();
  row.forEach((index, i) => svg.append(...quinaryInk(index, { u, x: i * pitch * u, y: 0, strokes })));
}

/**
 * The SVG elements of one quinary glyph whose stem's top is at (x, y) px: the ink path and, on the falling
 * branch, the dot (`path.dot`). For a figure that places many glyphs in one SVG (the GLYPHS screen).
 * @param {number} index the state, 0..47 (one stroke: 0..7)
 * @param {{ u: number, x: number, y: number, strokes?: 1 | 2 }} place
 * @returns {SVGPathElement[]}
 */
export function quinaryInk(index, { u, x, y, strokes = 2 }) {
  const outline = quinaryOutline(index, { u, x, y }, strokes);
  const ink = document.createElementNS(SVG_NS, 'path');
  ink.setAttribute('d', outline.stroke);
  ink.setAttribute('stroke-width', String(outline.lineWidth));
  if (!outline.dot) return [ink];
  const { x: cx, y: cy, r } = outline.dot;
  const dot = document.createElementNS(SVG_NS, 'path');
  dot.setAttribute('d', `M ${cx - r} ${cy} A ${r} ${r} 0 1 0 ${cx + r} ${cy} A ${r} ${r} 0 1 0 ${cx - r} ${cy} Z`);
  dot.setAttribute('class', 'dot');
  return [ink, dot];
}

/** The y of the stem's top for a glyph centred (box centre, dot included) at y, `u` px per unit. */
export const quinaryTop = (y, u) => y - QUINARY_BOX_CENTRE * u;
