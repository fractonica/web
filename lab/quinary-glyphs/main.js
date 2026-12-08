/**
 * main.js - the lab sheet of balanced quinary glyphs: draws model.js as
 * inline SVG (the one-stroke cycle, the 48 states of two strokes and their 25
 * shapes, the 248 states of three strokes and their 125 shapes, and the
 * cycles at reading size), and lets a person flip the sides, the order of the
 * digits, the heights, the middle stroke, the merging of facing arcs, the
 * stems, the zero's cross and the ink.
 *
 * Colours and faces are the app's token table; the ink is lumen, as the app
 * draws its odometers.
 */
import { applyTheme } from '../../public/app/design/tokens.js';
import * as M from './model.js';

const query = new URLSearchParams(location.search);
applyTheme(document.documentElement, query.get('theme') ?? 'astrolabe');

const $ = (id) => document.getElementById(id);
const SVG_NS = 'http://www.w3.org/2000/svg';
/** Design units between stems in a run of glyphs (the pitch of the app's former ternary pair). */
const PITCH = 5.6;

const number = (text, fallback, lo, hi) => {
  const value = Number(text);
  return text !== null && Number.isFinite(value) ? Math.min(hi, Math.max(lo, value)) : fallback;
};

const state = {
  plus: query.get('plus') === 'right' ? 'right' : 'left',
  low: query.get('low') === 'bottom' ? 'bottom' : 'top',
  height: query.get('height') === 'natural' ? 'natural' : 'equal', // the owner chose equal
  middle: query.get('middle') === 'bottom' ? 'bottom' : 'top', // the owner chose top
  merge: query.get('merge') !== '0',
  stem: number(query.get('stem'), M.GEOMETRY.stem, 2, 8),
  stem3: number(query.get('stem3'), M.GEOMETRY.stem3, 4, 10),
  cross: number(query.get('cross'), M.GEOMETRY.cross, 0, 1.5),
  ink: number(query.get('ink'), M.GEOMETRY.ink, 0.15, 0.6),
  numbers: query.get('numbers') !== '0',
};

const geometry = () => ({ ...M.GEOMETRY, stem: state.stem, stem3: state.stem3, cross: state.cross, ink: state.ink });
const options = () => ({
  plus: state.plus,
  low: state.low,
  height: state.height,
  middle: state.middle,
  merge: state.merge,
  geometry: geometry(),
});
/** A value as the sketches write it, with a true minus. */
const written = (value) => (value < 0 ? `−${-value}` : String(value));

/* ---- drawing ------------------------------------------------------------- */

function element(name, attributes = {}) {
  const node = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, String(value));
  return node;
}

/**
 * One glyph as an SVG, `u` px per design unit. Every glyph of `strokes`
 * strokes gets the same box, so a row never jumps.
 * @param {{ value: number, dotted: boolean }} glyphState
 * @param {number} strokes
 * @param {number} u
 * @param {number} [width] design units across the box (the glyph's own bounds if not given)
 */
function glyphSvg(glyphState, strokes, u, width) {
  const g = geometry();
  const bounds = M.boundsOf(strokes, g, state.height);
  const pad = 0.1;
  const across = width ?? bounds.maxX - bounds.minX + 2 * pad;
  const top = bounds.minY - pad;
  const tall = bounds.maxY - bounds.minY + 2 * pad;
  const svg = element('svg', {
    class: 'glyph',
    viewBox: `${-across / 2} ${top} ${across} ${tall}`,
    width: (across * u).toFixed(1),
    height: (tall * u).toFixed(1),
    role: 'img',
    'aria-label': `${written(glyphState.value)}${glyphState.dotted ? ' falling' : ''}`,
  });
  const drawn = M.glyphOf(glyphState, strokes, options());
  for (const d of drawn.lines) {
    svg.append(
      element('path', {
        d,
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': g.ink,
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
      }),
    );
  }
  if (drawn.dot) svg.append(element('circle', { cx: drawn.dot.x, cy: drawn.dot.y, r: drawn.dot.r, fill: 'currentColor' }));
  return svg;
}

function cell(glyphState, strokes, u, label) {
  const box = document.createElement('div');
  box.className = 'cell';
  if (glyphState.derivative === 0) box.classList.add('turn');
  const text = document.createElement('div');
  text.className = 'label';
  text.textContent = state.numbers ? label : '';
  box.append(text, glyphSvg(glyphState, strokes, u));
  return box;
}

/** px per design unit for a grid of `columns` in `node`, at most `most`. */
const unitFor = (node, columns, most) => Math.min(most, node.clientWidth / columns / PITCH);

function drawCycle(node, strokes, columns, most) {
  node.replaceChildren();
  const u = unitFor(node, columns, most);
  for (let index = 0; index < M.stateCount(strokes); index += 1) {
    const s = M.stateOf(index, strokes);
    node.append(cell(s, strokes, u, written(s.value)));
  }
}

/** The 25 shapes, bare: the arcs of each column and row on the side they are drawn. */
function drawShapes(node) {
  node.replaceChildren();
  const u = Math.min(8, node.clientWidth / 6 / PITCH);
  // positive digits first where their arcs are on the left, so each column sits on its arcs' side
  const order = state.plus === 'left' ? [2, 1, 0, -1, -2] : [-2, -1, 0, 1, 2];
  const head = (text) => Object.assign(document.createElement('div'), { className: 'head', textContent: text });
  node.append(head(''));
  for (const top of order) node.append(head(written(top)));
  for (const bottom of order) {
    node.append(head(written(bottom)));
    for (const top of order) {
      const value = state.low === 'top' ? M.valueOf([top, bottom]) : M.valueOf([bottom, top]);
      // the headers give the digits; the value would only crowd the table
      node.append(cell({ value, dotted: false, derivative: 1 }, 2, u, ''));
    }
  }
}

/** The 125 shapes of three strokes, bare, in value order: a row of 25 for each most significant digit, in fives. */
function drawVocabulary(node) {
  node.replaceChildren();
  const u = Math.min(7, (node.clientWidth - 170) / 25 / PITCH);
  for (const high of [-2, -1, 0, 1, 2]) {
    const row = document.createElement('div');
    row.className = 'row';
    const head = Object.assign(document.createElement('div'), {
      className: 'head',
      textContent: `${written(25 * high - 12)} … ${written(25 * high + 12)}`,
    });
    row.append(head);
    for (const middle of [-2, -1, 0, 1, 2]) {
      const group = document.createElement('div');
      group.className = 'group';
      for (const low of [-2, -1, 0, 1, 2]) {
        group.append(glyphSvg({ value: M.valueOf([low, middle, high]), dotted: false }, 3, u, PITCH));
      }
      row.append(group);
    }
    node.append(row);
  }
}

function drawStrip(node, strokes, u) {
  node.replaceChildren();
  for (let index = 0; index < M.stateCount(strokes); index += 1) node.append(glyphSvg(M.stateOf(index, strokes), strokes, u, PITCH));
}

function draw() {
  drawCycle($('one'), 1, 8, 14);
  drawCycle($('two'), 2, 12, 13);
  drawShapes($('shapes'));
  drawCycle($('three'), 3, 31, 8);
  drawVocabulary($('vocab'));
  drawStrip($('small'), 2, 3.6);
  drawStrip($('smaller'), 2, 2.5);
  drawStrip($('small3'), 3, 2.5);
  $('stem-out').textContent = state.stem.toFixed(2);
  $('stem3-out').textContent = state.stem3.toFixed(2);
  $('cross-out').textContent = state.cross.toFixed(2);
  $('ink-out').textContent = state.ink.toFixed(2);
  const heights =
    state.height === 'equal'
      ? ` All glyphs are one height, a zero to zero glyph's: a convex arc is drawn in until its crown lies where a zero's stem ends, so the stem is shorter where an end is convex.`
      : ` The stem is the same in every glyph, so a convex end stands out and glyphs differ in height.`;
  $('note').textContent =
    `A glyph is a short stem with a digit at each end; one stroke uses the top end only. 0 is a bar as wide as one arc, ` +
    (state.cross > 0 ? `crossing the stem a little in from its end, so the end shows which way up the glyph is; ` : `across the very end of the stem; `) +
    `1 and −1 are convex arcs (bulging away from the glyph: up at the top, down at the bottom); 2 and −2 are concave ` +
    `(bulging into it). Every arc is a half circle that leaves the stem along it. Positive arcs are on the ` +
    `${state.plus}, negative on the ${state.plus === 'left' ? 'right' : 'left'}. The least significant digit is at ` +
    `the ${state.low}. The dot marks the falling half of the cycle; both turns (12 and −12) are bare.` +
    heights +
    ` Three strokes put the third digit half way down a longer stem; it turns like the ${state.middle} end` +
    (state.middle === 'bottom' ? `, so the upper half of each glyph is the two-stroke glyph of its two low digits.` : `.`) +
    (state.merge
      ? ` Where two arcs on one side face each other (the upper bulging down onto the lower, bulging up), the pair is drawn as ` +
        `one quarter circle, as wide as an arc, from the lower arc's place on the stem out to the edge: ` +
        `${state.middle === 'top' ? 'a top 2 over a middle 1, or a middle 2 over a bottom 2, of one sign' : 'a top 2 over a middle 2, or a middle 1 over a bottom 2, of one sign'}; 20 of the 125 shapes.`
      : ` Facing arcs are drawn as they are.`);
}

/* ---- controls ------------------------------------------------------------ */

function remember() {
  const params = new URLSearchParams();
  if (state.plus !== 'left') params.set('plus', state.plus);
  if (state.low !== 'top') params.set('low', state.low);
  if (state.height !== 'equal') params.set('height', state.height);
  if (state.middle !== 'top') params.set('middle', state.middle);
  if (!state.merge) params.set('merge', '0');
  if (state.stem !== M.GEOMETRY.stem) params.set('stem', String(state.stem));
  if (state.stem3 !== M.GEOMETRY.stem3) params.set('stem3', String(state.stem3));
  if (state.cross !== M.GEOMETRY.cross) params.set('cross', String(state.cross));
  if (state.ink !== M.GEOMETRY.ink) params.set('ink', String(state.ink));
  if (!state.numbers) params.set('numbers', '0');
  const theme = query.get('theme');
  if (theme) params.set('theme', theme);
  const search = params.toString();
  history.replaceState(null, '', search ? `?${search}` : location.pathname);
}

function change() {
  remember();
  draw();
}

for (const input of document.querySelectorAll('input[name="plus"]')) {
  input.checked = input.value === state.plus;
  input.addEventListener('change', () => {
    state.plus = input.value;
    change();
  });
}
for (const input of document.querySelectorAll('input[name="height"]')) {
  input.checked = input.value === state.height;
  input.addEventListener('change', () => {
    state.height = input.value;
    change();
  });
}
for (const input of document.querySelectorAll('input[name="middle"]')) {
  input.checked = input.value === state.middle;
  input.addEventListener('change', () => {
    state.middle = input.value;
    change();
  });
}
for (const input of document.querySelectorAll('input[name="low"]')) {
  input.checked = input.value === state.low;
  input.addEventListener('change', () => {
    state.low = input.value;
    change();
  });
}
$('merge').checked = state.merge;
$('merge').addEventListener('change', () => {
  state.merge = $('merge').checked;
  change();
});
$('numbers').checked = state.numbers;
$('numbers').addEventListener('change', () => {
  state.numbers = $('numbers').checked;
  change();
});
for (const name of ['stem', 'stem3', 'cross', 'ink']) {
  $(name).value = String(state[name]);
  $(name).addEventListener('input', () => {
    state[name] = Number($(name).value);
    change();
  });
}

let pending = false;
addEventListener('resize', () => {
  if (pending) return;
  pending = true;
  requestAnimationFrame(() => {
    pending = false;
    draw();
  });
});

draw();
