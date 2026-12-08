/**
 * main.js - the lab page of the Nuclide phase diagram: draws model.js on a
 * canvas, and lets a person run it, scrub it and change how it is cut.
 *
 * Two faces (see model.js): the flower, whose rim carries the 13 stops, and
 * the circle of the second round.
 *
 * Two sources of the place shown:
 *   demo  a count of bins that the page runs itself (play, scrub, step);
 *   live  the real clock: the core's zeta, eta, theta and iota of this moment.
 *         The tick (which of 13 Nuclides) is the Nuclide's global index mod 13:
 *         that is what the sequence 5 5 5 13 7 11 9 4 gives, and the core still
 *         has 5 13 5 5 ... (the Nuclide itself and all below it are the same in
 *         both). When the core changes, this line reads `local` instead.
 *
 * Beside the reading, the phase glyph (the owner's plan): a two-stroke
 * balanced quinary glyph with the derivative, from ../quinary-glyphs, showing
 * the phase of the period picked in the reading, remapped to its 48 states.
 *
 * Colours, faces and line weights are the app's token table.
 */
import { applyTheme, withAlpha } from '../../public/app/design/tokens.js';
import { fitCanvas } from '../../public/app/drawing/canvas.js';
import * as Q from '../quinary-glyphs/model.js';
import * as M from './model.js';

const query = new URLSearchParams(location.search);
const theme = applyTheme(document.documentElement, query.get('theme') ?? 'astrolabe');

const $ = (id) => document.getElementById(id);
const face = $('face');
const mod = (n, m) => ((n % m) + m) % m;
/** The count goes round after two Deltas, so that 'alternate' can show both of its turns. */
const ROUND = 2 * M.BINS_PER_DELTA;

/** The faces: the flower and the circle. */
const FACES = ['flower', 'round'];
/** The 13 stops of the tick and the anchor, as directions: 0 at the top, clockwise. */
const STOP = Array.from({ length: M.VERTICES }, (_, k) => M.vertex(k, { cx: 0, cy: 0, r: 1 }));
/**
 * The stops' numerals (the owner, 2026-12-08): the two-stroke balanced quinary
 * glyphs of 0 to 12, bare (no derivative), from ../quinary-glyphs, as paths
 * in its design units; the glyph's middle is half way down its stem.
 */
const STOP_GLYPHS = Array.from({ length: M.VERTICES }, (_, k) => Q.glyphOf({ value: k, dotted: false }, 2).lines.map((d) => new Path2D(d)));
const STOP_GLYPH_MIDDLE = Q.GEOMETRY.stem / 2;

const state = {
  count: Number(query.get('c') ?? 0) || 0, //  bins since the Delta began; the fraction is the running bin's progress
  face: query.get('face') === 'round' ? 'round' : FACES[0], // any other word (an older address) is the flower
  style: M.STYLES[query.get('style')] ?? M.STYLES.out, // the circle only
  rule: query.get('rule') === 'alternate' ? 'alternate' : 'restart',
  numbers: query.get('numbers') !== '0',
  seams: query.get('seams') !== '0',
  playing: query.has('play') ? query.get('play') === '1' : !query.has('c'),
  speed: Number(query.get('speed')) || 36,
  live: query.get('live') === '1',
  liveSteps: undefined, // live only: the parity of the zeta's global index
  period: Math.max(0, M.PERIODS.findIndex((p) => p.length === Number(query.get('period')))), // whose phase the glyph shows
};

/** The core, loaded the first time Live is asked for. */
let core = null;

/* ---- drawing ------------------------------------------------------------- */

function draw() {
  const box = face.getBoundingClientRect();
  if (box.width === 0) return;
  const ctx = fitCanvas(face, box.width, box.height);
  const c = theme.color;
  const size = Math.min(box.width, box.height);
  const u = Math.max(0.7, size / 680); // marks grow a little with the face
  const place = M.placeOf(state.count);
  const anchor = M.anchorOf(place);
  const clearing = M.isClearing(place, state.rule, state.live ? state.liveSteps : undefined);

  // The figure is said at radius 1 (model.js) and drawn R times as large round the centre. The circle carries
  // the 13 stops itself; the flower's rim does too, but its petals stand outside the rim, so the stops are
  // marked on a ring round the petals, and the flower is turned so that its anchor is at the anchor's stop.
  const petals = state.face === 'flower' ? M.VERTICES : 0; // the points of the flower's rim; none for the circle
  const cx = box.width / 2;
  const cy = box.height / 2;
  const ring = size / 2 - (petals ? (state.numbers ? 62 : 44) : state.numbers ? 78 : 58) * u; // where the stops are
  const R = petals ? ring / M.flowerRadius(petals) : ring;
  const marks = petals ? { tick: [10, 20], now: [8, 32], number: 48 } : { tick: [26, 36], now: [24, 48], number: 64 };
  const stop = (k, distance = 0) => ({ x: cx + STOP[k].x * (ring + distance), y: cy + STOP[k].y * (ring + distance) });
  const glow = (color, opacity) => {
    ctx.shadowColor = withAlpha(color, opacity);
    ctx.shadowBlur = 2 * theme.glow.sigmaDesktop * ctx.ratio;
  };
  const noGlow = () => {
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  };
  const line = (p, q) => {
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
    ctx.lineTo(q.x, q.y);
  };
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';

  const first = clearing ? place.triangle + 1 : 0; // the whole regions are first .. last - 1
  const last = clearing ? M.TRIANGLES : place.triangle;
  const now = M.runningBin(place, clearing); // the bin that is changing; the bins before it (0 .. now - 1) are lit:
  //                                            a region fills from the anchor outward and clears from its far end back
  const level = clearing ? 1 - place.fraction : place.fraction; // the running bin grows as it fills, fades as it clears
  const running = () => {
    glow(c.lumen, theme.glow.now * (0.4 + 0.6 * level));
    ctx.fillStyle = withAlpha(c.lumen, 0.35 + 0.65 * level);
    ctx.fill();
    noGlow();
  };

  // 1. the figure, at radius 1: the canvas enlarges it, and turns the flower to its anchor
  ctx.save();
  ctx.translate(cx, cy);
  if (petals) ctx.rotate((2 * Math.PI * anchor) / M.VERTICES);
  ctx.scale(R, R);
  if (petals) {
    /** Arcs as a path: a closed shape, or (open) so many separate lines. */
    const trace = (arcs, closed = true) => {
      ctx.beginPath();
      for (const arc of arcs) {
        if (!closed) ctx.moveTo(arc.x + arc.r * Math.cos(arc.start), arc.y + arc.r * Math.sin(arc.start));
        ctx.arc(arc.x, arc.y, arc.r, arc.start, arc.start + arc.sweep, arc.sweep < 0);
      }
      if (closed) ctx.closePath();
    };
    const cells = Array.from({ length: M.TRIANGLES }, (_, k) => k + 1); // 1 .. 11
    const cell = M.cellOf(petals, place.triangle); // the running region's
    const high = M.cellOf(petals, first); //          the whole regions' cells are low .. high
    const low = M.cellOf(petals, last - 1);
    const ways = M.binWays(petals, cell);

    // the engraving: the 12 ribs from the anchor, the 11 petals, and the rim between the anchor's two neighbours
    // the long way round. Beside the anchor the first and the last rib are the outline: no rim there, and no petal.
    // Every line is an arc of a circle.
    ctx.lineWidth = theme.line.engrave / R;
    ctx.strokeStyle = c.etch3;
    trace([M.rimArc(petals, 1, petals - 1), ...cells.map((k) => M.petalArc(petals, k)), ...[...cells, petals - 1].map((k) => M.ribArc(petals, k))], false);
    ctx.stroke();

    // what is lit covers it: the whole regions as one shape, the lit bins of the running one, the running bin
    if (last > first) {
      trace(M.flowerWhole(petals, low, high));
      ctx.fillStyle = c.lumenDim;
      ctx.fill();
    }
    if (now > 0) {
      trace(M.flowerPart(petals, cell, 0, now));
      ctx.fillStyle = c.lumenMid;
      ctx.fill();
    }
    trace(M.flowerPart(petals, cell, now, now + 1));
    running();

    // on request, dark seams over the light: the ribs between two whole regions, and the rim under a lit petal
    if (state.seams) {
      const seams = [];
      for (let k = low + 1; k <= high; k += 1) seams.push(M.ribArc(petals, k));
      for (let k = low; k <= high; k += 1) seams.push(M.rimArc(petals, k, k + 1));
      if (ways[now] > 1) seams.push(M.rimArc(petals, cell, cell + 1)); // the running region's light has reached its petal
      ctx.lineWidth = 1.2 / R;
      ctx.strokeStyle = c.void;
      trace(seams.filter(Boolean), false);
      ctx.stroke();
    }
  } else {
    const A = STOP[anchor];
    const base = M.bearing(anchor); // a direction psi from the anchor is drawn at base + psi
    /** The path of some bins: what lies between two directions and two distances from the anchor (the disc clips it). */
    const span = ({ lo, hi, inner, outer }) => {
      ctx.beginPath();
      ctx.arc(A.x, A.y, outer, base + lo, base + hi);
      if (inner > 0) ctx.arc(A.x, A.y, inner, base + hi, base + lo, true);
      else ctx.lineTo(A.x, A.y);
      ctx.closePath();
    };
    ctx.lineWidth = theme.line.engrave / R;
    ctx.strokeStyle = c.etch2;
    ctx.beginPath();
    ctx.arc(0, 0, 1, 0, 2 * Math.PI);
    ctx.stroke();
    ctx.clip();
    // the whole regions stand side by side: one shape, so that no hairline shows between them
    if (last > first) {
      span({ lo: M.edgeAngle(last), hi: M.edgeAngle(first), inner: 0, outer: 2 });
      ctx.fillStyle = c.lumenDim;
      ctx.fill();
    }
    if (now > 0) {
      span(M.binSpan(place.triangle, state.style, 0, now));
      ctx.fillStyle = c.lumenMid;
      ctx.fill();
    }
    span(M.binSpan(place.triangle, state.style, now, now + 1));
    running();
    // on request, a dark seam between two whole regions (the rays of the fan)
    if (state.seams) {
      ctx.lineWidth = 1.2 / R;
      ctx.strokeStyle = c.void;
      for (let i = first + 1; i < last; i += 1) {
        line(A, STOP[M.triangleOf(anchor, i)[1]]);
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  // 2. the 13 stops of the tick, outside the figure: Nuclides done, the running one (the tick), those to come
  ctx.lineCap = 'round';
  for (let k = 0; k < M.VERTICES; k += 1) {
    if (k === place.tick) continue;
    line(stop(k, marks.tick[0] * u), stop(k, marks.tick[1] * u));
    ctx.lineWidth = 1.4 * u;
    ctx.strokeStyle = k < place.tick ? c.lumenDim : c.etch2;
    ctx.stroke();
  }
  line(stop(place.tick, marks.now[0] * u), stop(place.tick, marks.now[1] * u));
  ctx.lineWidth = 5 * u;
  ctx.strokeStyle = c.lumen;
  glow(c.lumen, theme.glow.now);
  ctx.stroke();
  noGlow();

  // 3. the anchor: a lit bead on the rim. On the circle the other stops are dots and the bead has a bold cap
  //    on its outer side; on the flower, where the anchor is the tip between two notches, a stem runs from the
  //    bead out to its stop.
  {
    const at = { x: cx + STOP[anchor].x * R, y: cy + STOP[anchor].y * R };
    const out = Math.atan2(STOP[anchor].y, STOP[anchor].x);
    if (!petals) {
      for (let k = 0; k < M.VERTICES; k += 1) {
        if (k === anchor) continue;
        ctx.beginPath();
        ctx.arc(stop(k).x, stop(k).y, 2 * u, 0, 2 * Math.PI);
        ctx.fillStyle = c.ash;
        ctx.fill();
      }
    }
    glow(c.lumen, theme.glow.now);
    ctx.lineWidth = 3 * u;
    ctx.strokeStyle = c.lumen;
    if (petals) {
      line(at, stop(anchor, 2 * u));
    } else {
      ctx.beginPath();
      ctx.arc(at.x, at.y, 13 * u, out - 1.3, out + 1.3);
    }
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(at.x, at.y, 5 * u, 0, 2 * Math.PI);
    ctx.fillStyle = c.nowCore;
    ctx.fill();
    noGlow();
  }

  // 4. the stops' numerals: upright quinary glyphs, 0 to 12
  if (state.numbers) {
    const g = 4.4 * u; // px per glyph design unit: a glyph 22 px tall at the base size, inside the margin
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let k = 0; k < M.VERTICES; k += 1) {
      const p = stop(k, marks.number * u);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(g, g);
      ctx.translate(0, -STOP_GLYPH_MIDDLE);
      ctx.lineWidth = Math.max(Q.GEOMETRY.ink, 1.1 / g); // never thinner than a pixel
      ctx.strokeStyle = k === anchor ? c.bone : k === place.tick ? c.ash : c.etch3;
      for (const path of STOP_GLYPHS[k]) ctx.stroke(path);
      ctx.restore();
    }
  }

  read(place, clearing);
}

/* ---- the reading under the face ------------------------------------------ */

const of = (n, total) => `${n + 1} <small>of ${total}</small>`;

/* ---- the phase glyph ----------------------------------------------------- */

const SVG_NS = 'http://www.w3.org/2000/svg';
const GLYPH_STROKES = 2;
const GLYPH_STATES = Q.stateCount(GLYPH_STROKES); // 48
/** px per design unit of the glyph */
const GLYPH_UNIT = 11;
let shownGlyph = '';

function drawPhase() {
  const period = M.PERIODS[state.period];
  const phase = M.phaseOf(state.count, period);
  const index = M.stateAt(phase, GLYPH_STATES);
  const glyphState = Q.stateOf(index, GLYPH_STROKES);
  const key = `${state.period} ${index}`;
  if (key === shownGlyph) return;
  shownGlyph = key;
  const svg = $('glyph48');
  const b = Q.boundsOf(GLYPH_STROKES);
  const pad = 0.1;
  const [w, h] = [b.maxX - b.minX + 2 * pad, b.maxY - b.minY + 2 * pad];
  svg.setAttribute('viewBox', `${b.minX - pad} ${b.minY - pad} ${w} ${h}`);
  svg.setAttribute('width', (w * GLYPH_UNIT).toFixed(1));
  svg.setAttribute('height', (h * GLYPH_UNIT).toFixed(1));
  const drawn = Q.glyphOf(glyphState, GLYPH_STROKES);
  const nodes = drawn.lines.map((d) => {
    const path = document.createElementNS(SVG_NS, 'path');
    for (const [k, v] of Object.entries({ d, fill: 'none', stroke: 'currentColor', 'stroke-width': Q.GEOMETRY.ink, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })) {
      path.setAttribute(k, String(v));
    }
    return path;
  });
  if (drawn.dot) {
    const dot = document.createElementNS(SVG_NS, 'circle');
    for (const [k, v] of Object.entries({ cx: drawn.dot.x, cy: drawn.dot.y, r: drawn.dot.r, fill: 'currentColor' })) dot.setAttribute(k, String(v));
    nodes.push(dot);
  }
  svg.replaceChildren(...nodes);
  const value = glyphState.value < 0 ? `−${-glyphState.value}` : String(glyphState.value);
  svg.setAttribute('aria-label', `phase of ${period.letter} ${period.length}: ${value}${glyphState.dotted ? ' falling' : ''}`);
  $('phase-of').innerHTML = `<i>${period.letter}</i> ${period.length} · ${of(index, GLYPH_STATES)}`;
}

function pickPeriod(k) {
  state.period = k;
  for (const row of document.querySelectorAll('#reading [data-period]')) {
    row.setAttribute('aria-pressed', String(Number(row.dataset.period) === k));
  }
  drawPhase();
  remember();
}

function read(place, clearing) {
  drawPhase();
  $('r-tick').innerHTML = of(place.tick, M.VERTICES);
  $('r-step').innerHTML = of(place.step, M.STEPS);
  $('r-triangle').innerHTML = of(place.triangle, M.TRIANGLES);
  $('r-sliver').innerHTML = of(Math.floor(place.bin / M.CELLS), M.SLIVERS);
  $('r-cell').innerHTML = of(place.bin % M.CELLS, M.CELLS);
  $('r-phase').textContent = clearing ? 'Clearing' : 'Filling';
  $('scrub').value = String(mod(Math.floor(state.count), M.BINS_PER_DELTA));
}

/* ---- running it ---------------------------------------------------------- */

let lastFrame = 0;
let liveTimer = 0;

function frame(now) {
  if (!state.playing || state.live) return;
  const seconds = Math.min(0.1, (now - lastFrame) / 1000);
  lastFrame = now;
  state.count = mod(state.count + state.speed * seconds, ROUND);
  draw();
  requestAnimationFrame(frame);
}

function setPlaying(playing) {
  state.playing = playing && !state.live;
  $('play').setAttribute('aria-pressed', String(state.playing));
  $('play').textContent = state.playing ? 'Pause' : 'Play';
  if (state.playing) {
    lastFrame = performance.now();
    requestAnimationFrame(frame);
  }
  remember();
}

/** The place the real clock is at, from the core. */
function readLive() {
  const cat = core.saros141;
  const now = core.now();
  const at = (level) => cat.cycleAt(now, level);
  const [nuclide, zeta, eta, theta, iota] = [4, 5, 6, 7, 8].map(at);
  state.count =
    M.countOf({
      tick: Number(BigInt(nuclide.cycle) % BigInt(M.VERTICES)), // stands in for `local` under the new sequence
      step: zeta.local,
      triangle: eta.local,
      bin: theta.local * M.CELLS + iota.local,
    }) + iota.fraction;
  state.liveSteps = Number(BigInt(zeta.cycle) % 2n);
  draw();
}

async function setLive(live) {
  clearInterval(liveTimer);
  if (live && !core) {
    try {
      const { load } = await import('../../public/lib/fractonica.js');
      core = await load();
    } catch (error) {
      $('note').textContent = `The core could not be loaded: ${error?.message ?? error}`;
      live = false;
    }
  }
  state.live = live;
  $('live').setAttribute('aria-pressed', String(live));
  for (const control of document.querySelectorAll('#play, #speed, #scrub, .steps button')) control.disabled = live;
  if (live) {
    setPlaying(false);
    readLive();
    liveTimer = setInterval(readLive, 500);
    $('note').textContent =
      'Live: the real clock. The step, the region and the bin are the core’s ζ, η, θ and ι of this moment. ' +
      'The tick is the Nuclide’s global index mod 13: what 13 Nuclides in a Delta will give once the core has the new sequence.';
  } else {
    if (!$('note').textContent.startsWith('The core')) {
      $('note').textContent = 'Demo: the page counts the bins itself, 36 036 to a Delta. Space plays and pauses; ← → step a bin, with Shift a region.';
    }
    draw();
  }
  remember();
}

/** Keep the state in the address, so that a view can be reloaded or sent. */
function remember() {
  const next = new URLSearchParams();
  if (state.live) next.set('live', '1');
  else next.set('c', String(Math.floor(state.count)));
  if (state.face !== FACES[0]) next.set('face', state.face);
  if (state.style !== M.STYLES.out) next.set('style', state.style);
  if (state.rule !== 'restart') next.set('rule', state.rule);
  if (!state.numbers) next.set('numbers', '0');
  if (!state.seams) next.set('seams', '0');
  if (!state.live) next.set('play', state.playing ? '1' : '0');
  if (state.speed !== 36) next.set('speed', String(state.speed));
  if (state.period !== 0) next.set('period', String(M.PERIODS[state.period].length));
  if (query.has('theme')) next.set('theme', query.get('theme'));
  history.replaceState(null, '', `?${next}`);
}

function stepBy(bins) {
  if (state.live) return;
  state.count = mod(Math.floor(state.count) + bins, ROUND);
  draw();
  remember();
}

/* ---- controls ------------------------------------------------------------ */

$('play').addEventListener('click', () => setPlaying(!state.playing));
$('live').addEventListener('click', () => setLive(!state.live));
$('speed').value = String(state.speed);
$('speed').addEventListener('change', (event) => {
  state.speed = Number(event.target.value);
  remember();
});
$('scrub').addEventListener('input', (event) => {
  state.count = Number(event.target.value);
  draw();
  remember();
});
for (const button of document.querySelectorAll('.steps button')) {
  button.addEventListener('click', () => stepBy(Number(button.dataset.step)));
}
for (const row of document.querySelectorAll('#reading [data-period]')) {
  const k = Number(row.dataset.period);
  row.setAttribute('aria-pressed', String(k === state.period));
  row.addEventListener('click', () => pickPeriod(k));
  row.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    event.preventDefault();
    event.stopPropagation(); // not the page's Space (play and pause)
    pickPeriod(k);
  });
}
/** What the chosen face does with the counts, said under the controls; the circle's own cut is offered for it alone. */
const FACE_NOTES = {
  flower:
    'Flower: the points of its rim are the 13 stops. Twelve ribs run from the anchor to the other points; the 11 regions lie between them, ' +
    'each with a petal on its step of the rim. Beside the anchor the first and the last rib are the outline, so the flower is notched there. ' +
    'A region fills from the anchor out into its petal and clears from the petal back to the anchor. Every line is an arc of a circle.',
  round: 'Circle: the 11 triangles of the fan, rounded out to the rim. A region fills from the anchor outward and clears from the rim back.',
};
function showFace() {
  $('face-note').textContent = FACE_NOTES[state.face];
  $('cut').disabled = state.face !== 'round';
}
for (const radio of document.querySelectorAll('input[name="face"]')) {
  radio.checked = radio.value === state.face;
  radio.addEventListener('change', () => {
    state.face = radio.value;
    showFace();
    draw();
    remember();
  });
}
showFace();
for (const radio of document.querySelectorAll('input[name="style"]')) {
  radio.checked = radio.value === state.style;
  radio.addEventListener('change', () => {
    state.style = radio.value;
    draw();
    remember();
  });
}
for (const radio of document.querySelectorAll('input[name="rule"]')) {
  radio.checked = radio.value === state.rule;
  radio.addEventListener('change', () => {
    state.rule = radio.value;
    draw();
    remember();
  });
}
for (const [id, key] of [['numbers', 'numbers'], ['seams', 'seams']]) {
  $(id).checked = state[key];
  $(id).addEventListener('change', (event) => {
    state[key] = event.target.checked;
    draw();
    remember();
  });
}
document.addEventListener('keydown', (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
  if (event.key === ' ') {
    event.preventDefault();
    if (!state.live) setPlaying(!state.playing);
  } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
    event.preventDefault();
    stepBy((event.key === 'ArrowRight' ? 1 : -1) * (event.shiftKey ? M.BINS : 1));
  }
});
new ResizeObserver(draw).observe(face);

await setLive(state.live);
if (!state.live) setPlaying(state.playing);
draw();
document.documentElement.dataset.ready = '1';
