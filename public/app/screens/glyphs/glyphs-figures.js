/**
 * glyphs-figures.js - the GLYPHS screen's figures:
 *
 *   buildCycle        one SVG, scaled by CSS to its box: the 48 states of the two-stroke glyph round a circle,
 *                     each in the middle of its 48th of the cycle, clockwise from the end at 12 o'clock (the
 *                     peak at 3, the node at 6, the valley at 9, as every ring of the app); outside the rail
 *                     the 8 states of the one-stroke glyph, bigger, each over the 6 inner states of its 8th;
 *                     ticks on the rail at every threshold between states (longer every 8th, longest every
 *                     quarter); the elapsed states lit along the rail; a large glyph at the centre
 *   buildScalarChart  the 5 x 5 two-stroke scalar glyphs, -12..12 in reading order, and under them the line of
 *                     the five one-stroke ones, -2..2, each under the column whose top digit it is
 *
 * Places on the circle come from the core (`frc.arcPoint` on a ring carrier), so no trigonometry is written
 * here. Every outline is model/shim-quinary-glyph.js's (drawing/glyphs.js `quinaryInk`, `quinarySvg`).
 * Colours are CSS (styles/glyphs.css), from the tokens.
 */
import { ringCarrier } from '../../drawing/arcs.js';
import { quinaryInk, quinarySvg, quinaryTop } from '../../drawing/glyphs.js';
import { quinaryStateCount } from '../../model/shim-quinary-glyph.js';
import { h, svg } from '../../shell/dom.js';
import { oneStrokeUnder, scalarGrid, scalarRow } from './glyphs-reading.js';

/**
 * The cycle in its own units: 400 across, the centre at 0 0. `r` is the radius glyphs are centred on, `u` the
 * design unit of their outlines; the inner ring's u is the largest at which no two of 48 upright glyphs touch.
 */
export const CYCLE = Object.freeze({
  size: 400,
  inner: { r: 134, u: 1.9, hit: 8.6 },
  outer: { r: 177, u: 4.6, hit: 20 },
  rail: 154,
  ticks: { state: [150, 154], eighth: [145, 158], quarter: [140, 162] },
  centre: { y: -28, u: 6.4 },
});
/** Glyph sizes of the chart, px per design unit. */
export const CHART_U = Object.freeze({ two: 3.9, one: 3.9 });

const fixed = (value) => Number(value.toFixed(3));

/**
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 * @returns {{ element: SVGSVGElement, update: (scene: { lit: number | null, selected: { strokes: 1 | 2, index: number } | null,
 *            centre: { strokes: 1 | 2, index: number } | null }) => void }}
 *   lit: the two-stroke state the focused level is in now (null outside the catalogue); its one-stroke state is lit too
 */
export function buildCycle(frc) {
  const half = CYCLE.size / 2;
  const element = svg('svg', { class: 'gl-cycle-svg', viewBox: `${-half} ${-half} ${CYCLE.size} ${CYCLE.size}`, 'aria-hidden': 'true' });
  const at = (r, fraction) => frc.arcPoint(ringCarrier(frc, 0, 0, r), fraction);

  // the rail and its ticks: a threshold between every two states, the 8th and the quarters longer
  const rail = svg('circle', { class: 'gl-rail', r: CYCLE.rail });
  const elapsed = svg('path', { class: 'gl-elapsed' });
  const inner = quinaryStateCount(2);
  const ticks = { state: [], eighth: [], quarter: [] };
  for (let k = 0; k < inner; k++) {
    const kind = k % (inner / 4) === 0 ? 'quarter' : k % (inner / quinaryStateCount(1)) === 0 ? 'eighth' : 'state';
    const [from, to] = CYCLE.ticks[kind].map((r) => at(r, k / inner));
    ticks[kind].push(`M${fixed(from.x)} ${fixed(from.y)}L${fixed(to.x)} ${fixed(to.y)}`);
  }
  element.append(rail, elapsed, ...Object.entries(ticks).map(([kind, d]) => svg('path', { class: `gl-tick ${kind}`, d: d.join('') })));

  // the glyphs: a group each, with a hit circle under the ink (styles/glyphs.css lets it take the pointer)
  const groups = { 1: [], 2: [] };
  for (const [strokes, ring] of [
    [2, CYCLE.inner],
    [1, CYCLE.outer],
  ]) {
    const count = quinaryStateCount(strokes);
    for (let index = 0; index < count; index++) {
      const p = at(ring.r, (index + 0.5) / count);
      const group = svg('g', { class: 'gl-glyph', dataset: { strokes: String(strokes), index: String(index) } });
      group.append(svg('circle', { class: 'gl-hit', cx: fixed(p.x), cy: fixed(p.y), r: ring.hit }), ...quinaryInk(index, { u: ring.u, x: fixed(p.x), y: fixed(quinaryTop(p.y, ring.u)), strokes }));
      groups[strokes].push(group);
    }
  }
  const centre = svg('g', { class: 'gl-centre' });
  element.append(...groups[2], ...groups[1], centre);

  let key = '';
  return {
    element,
    update({ lit, selected, centre: shown }) {
      const next = `${lit}|${selected?.strokes}.${selected?.index}|${shown?.strokes}.${shown?.index}`;
      if (next === key) return;
      key = next;
      const litOuter = lit === null ? null : oneStrokeUnder(lit);
      for (const strokes of [1, 2]) {
        groups[strokes].forEach((group, index) => {
          group.classList.toggle('lit', index === (strokes === 2 ? lit : litOuter));
          group.classList.toggle('selected', selected?.strokes === strokes && selected.index === index);
        });
      }
      // the states the cycle has gone through, along the rail
      elapsed.setAttribute('d', lit ? frc.arcSvgPath(ringCarrier(frc, 0, 0, CYCLE.rail), 0, lit / inner) : '');
      centre.replaceChildren();
      if (shown) centre.append(...quinaryInk(shown.index, { u: CYCLE.centre.u, x: 0, y: quinaryTop(CYCLE.centre.y, CYCLE.centre.u), strokes: shown.strokes }));
      centre.dataset.state = shown ? `${shown.strokes}:${shown.index}` : '';
    },
  };
}

/**
 * The scalar chart: a cell per glyph, its value under it in the core's signed numerals.
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 * @returns {HTMLElement}
 */
export function buildScalarChart(frc) {
  const cell = (strokes, { value, state }) =>
    h('div', { class: 'gl-cell', dataset: { value: String(value) } }, quinarySvg(state, { u: strokes === 2 ? CHART_U.two : CHART_U.one, strokes }), h('span', { class: 'gl-num', text: frc.formatCountSigned(value) }));
  const range = (entries) => `the values ${frc.formatCountSigned(entries[0].value)} to ${frc.formatCountSigned(entries.at(-1).value)}`;
  const two = scalarGrid().flat();
  const one = scalarRow();
  const grid = h('div', { class: 'gl-grid', role: 'img', 'aria-label': `Two strokes: ${range(two)}` }, ...two.map((entry) => cell(2, entry)));
  const row = h('div', { class: 'gl-grid gl-one', role: 'img', 'aria-label': `One stroke: ${range(one)}` }, ...one.map((entry) => cell(1, entry)));
  return h('div', { class: 'gl-chart' }, grid, h('div', { class: 'gl-rule', 'aria-hidden': 'true' }), row);
}
