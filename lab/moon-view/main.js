/**
 * main.js - the lab page of the Earth seen from the Moon: draws model.js
 * (the astronomy) and land.js (the map) as SVG, and lets a person run time,
 * step it and jump to the moments that matter: Full Earth (new Moon), the
 * quarters of the octal year, the series' eclipses.
 *
 * Four pictures: the Earth as the observatory sees it; its mirror pair (the
 * left half beside its mirror image on top, the right half below: a symbol
 * of the time of day); the Earth in the Moon's fixed frame (8 x 8 cells, the
 * cell it is in lit) with its path through the Nuclide running now (fixed
 * for its 16.2 days, so each Nuclide draws one shape, ticked at every
 * Helion, arrows the way the Earth goes); the octal year. A red anchor, a
 * point of the Earth (the series' next greatest eclipse, or a place chosen),
 * shows the Earth's turning on every disc: solid while it faces the Moon, a
 * ring while it is on the far side.
 *
 * The catalogue (Saros 141's 70 eclipses) is the core's: the page loads
 * public/lib/fractonica.js and reads its instants. Everything else is drawn
 * here.
 *
 * Colours and faces are the app's token table (lab.css classes).
 */
import { applyTheme } from '../../public/app/design/tokens.js';
import * as Q from '../quinary-glyphs/model.js';
import { LAND } from './land.js';
import * as M from './model.js';

const query = new URLSearchParams(location.search);
applyTheme(document.documentElement, query.get('theme') ?? 'astrolabe');

const $ = (id) => document.getElementById(id);
const HOUR = 3600;
const DAY = 86400;

/** The anchor from the address: `anchor=<lat>,<lon>` is a place, anything else the series' next eclipse. */
function anchorOf(text) {
  const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(text ?? '');
  if (!m) return { mode: 'eclipse', lat: 0, lon: 0 };
  return { mode: 'place', lat: Math.max(-90, Math.min(90, Number(m[1]))), lon: M.norm180(Number(m[2])) };
}

const state = {
  t: Number(query.get('t')) || null,
  site: M.SITES[query.get('site')] ?? M.SITES[M.DEFAULT_SITE],
  playing: query.get('play') === '1',
  speed: Number(query.get('speed')) || DAY,
  land: query.get('land') !== '0',
  grid: query.get('grid') !== '0',
  trail: query.get('trail') !== '0',
  mirror: query.get('mirror') === 'axis' ? 'axis' : 'view',
  anchor: anchorOf(query.get('anchor')),
};

/** The catalogue's instants, Unix seconds; the series' eclipses with their kind; the frame as a box. */
let E = null;
let eclipses = [];
const box = { lMin: -M.FRAME_HALF, lMax: M.FRAME_HALF, bMin: -M.FRAME_HALF, bMax: M.FRAME_HALF };

/* ---- small helpers ---------------------------------------------------------- */

const f = (x) => (Math.abs(x) < 1e-9 ? '0' : x.toFixed(4));
/** An SVG path through view points (y up), closed or not. */
function pathOf(points, close = false) {
  if (!points.length) return '';
  const d = points.map((p, k) => `${k ? 'L' : 'M'}${f(p.x)} ${f(-p.y)}`).join('');
  return close ? `${d}Z` : d;
}
const iso = (t) => new Date(t * 1000).toISOString();
const utc = (t) => `${iso(t).slice(0, 16).replace('T', ' ')} UTC`;
const dateOf = (t) => iso(t).slice(0, 10);
const deg = (x, digits = 1) => `${x < 0 ? '−' : x > 0 ? '+' : ''}${Math.abs(x).toFixed(digits)}°`;
const latText = (lat) => `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? 'N' : 'S'}`;
const lonText = (lon) => `${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? 'E' : 'W'}`;
const clampT = (t) => Math.min(E.at(-1), Math.max(E[0], t));

/** A one-stroke quinary glyph (8 states: one octal digit) as SVG, centred on x, its stem from y down. */
function glyphSvg(state8, x, y, scale, extra = '') {
  const g = Q.glyphOf(Q.stateOf(state8, 1), 1);
  const paths = g.lines.map((d) => `<path d="${d}"/>`).join('');
  const dot = g.dot ? `<circle class="glyph-dot" cx="${g.dot.x}" cy="${g.dot.y}" r="${g.dot.r}"/>` : '';
  return `<g class="glyph ${extra}" stroke-width="${Q.GEOMETRY.ink}" transform="translate(${x} ${y}) scale(${scale})">${paths}${dot}</g>`;
}

/* ---- the anchor: a point of the Earth that shows its turning -------------------- */

/** The anchor now: the place chosen, or the greatest point of the series' next eclipse (the one at this moment included). */
function anchorNow() {
  if (state.anchor.mode === 'place') return { lat: state.anchor.lat, lon: state.anchor.lon, eclipse: null };
  const e = eclipses.find((x) => x.t >= state.t - 1) ?? eclipses.at(-1);
  return { lat: e.greatest.lat, lon: e.greatest.lon, eclipse: e };
}

/** The anchor on a disc of radius r centred on (cx, cy) (SVG coordinates): a dot when it faces the Moon, a ring behind. */
function anchorSvg(scene, anchor, cx = 0, cy = 0, r = 1, size = 0.032) {
  const a = M.project(scene, anchor.lon, anchor.lat);
  const x = f(cx + r * a.x);
  const y = f(cy - r * a.y);
  return a.z > 0
    ? `<circle class="anchor" cx="${x}" cy="${y}" r="${f(r * size)}"/>`
    : `<circle class="anchor-far" cx="${x}" cy="${y}" r="${f(r * size * 0.9)}" stroke-width="${f(r * size * 0.4)}"/>`;
}

/* ---- the Earth as the observatory sees it ------------------------------------ */

/** What lies on the disc (the map, the night, the grid, the shadow, the Sun overhead), unclipped, in the view's units. */
function faceOf(scene, anchor) {
  const eps = M.obliquity(scene.T);
  const out = [];
  if (state.land) {
    for (const { ring } of LAND) {
      const outline = M.landOutline(scene, ring);
      if (outline) out.push(`<path class="land" d="${pathOf(outline, true)}"/>`);
    }
  }
  const dark = M.night(scene);
  if (dark.outline.length) out.push(`<path class="night" d="${pathOf(dark.outline, true)}"/>`);
  if (state.grid) {
    const ring = (lat, cls) => {
      for (const run of M.visibleRuns(scene, M.parallel(lat), { closed: true })) out.push(`<path class="${cls}" d="${pathOf(run)}"/>`);
    };
    ring(0, 'equator');
    ring(eps, 'tropic');
    ring(-eps, 'tropic');
    ring(90 - eps, 'polar');
    ring(eps - 90, 'polar');
  }
  const sh = scene.shadow;
  if (sh) {
    out.push(`<circle class="penumbra" cx="${f(sh.x)}" cy="${f(-sh.y)}" r="${f(sh.penumbra)}"/>`);
    if (sh.ground) {
      const r = Math.max(sh.umbra, sh.kind === 'total' ? 0.016 : 0.03);
      out.push(`<circle class="${sh.kind === 'total' ? 'umbra' : 'antumbra'}" cx="${f(sh.ground.x)}" cy="${f(-sh.ground.y)}" r="${f(r)}"/>`);
    }
  }
  if (dark.terminator.length) out.push(`<path class="terminator" d="${pathOf(dark.terminator)}"/>`);
  const s = scene.sunOnDisc;
  if (s.z > 0) {
    out.push(`<circle class="subsolar-halo" cx="${f(s.x)}" cy="${f(-s.y)}" r="0.045"/>`);
    out.push(`<circle class="subsolar" cx="${f(s.x)}" cy="${f(-s.y)}" r="0.02"/>`);
  }
  out.push(anchorSvg(scene, anchor));
  return out.join('');
}

/** The disc: the ocean, then the face clipped to it. */
const disc = (face, clip) => `<circle class="ocean" r="1"/><g clip-path="url(#${clip})">${face}</g>`;

function drawEarth(scene, face) {
  const out = ['<defs><clipPath id="disc"><circle r="1"/></clipPath></defs>', disc(face, 'disc'), '<circle class="limb" r="1"/>'];

  // The axis through the centre: beyond a pole it shows from the pole outward when the pole faces us, from the limb when it is behind.
  const p = scene.pole;
  const lenP = Math.hypot(p.x, p.y);
  if (lenP > 1e-6) {
    const u = { x: p.x / lenP, y: p.y / lenP };
    for (const [sign, name] of [
      [1, 'N'],
      [-1, 'S'],
    ]) {
      const z = sign * p.z;
      const from = z > 0 ? lenP : 1;
      const a = { x: sign * u.x * from, y: sign * u.y * from };
      const b = { x: sign * u.x * 1.24, y: sign * u.y * 1.24 };
      out.push(`<line class="axis" x1="${f(a.x)}" y1="${f(-a.y)}" x2="${f(b.x)}" y2="${f(-b.y)}"/>`);
      if (z > 0) {
        out.push(`<line class="axis-inner" x1="0" y1="0" x2="${f(a.x)}" y2="${f(-a.y)}"/>`);
        out.push(`<circle class="pole" cx="${f(a.x)}" cy="${f(-a.y)}" r="0.018"/>`);
      }
      const l = { x: sign * u.x * 1.32, y: sign * u.y * 1.32 };
      out.push(`<text class="pole-label" x="${f(l.x)}" y="${f(-l.y)}" text-anchor="middle" dominant-baseline="central">${name}</text>`);
    }
  }
  $('earth').innerHTML = out.join('');
}

/* ---- the mirror pair: each half of the Earth beside its own mirror image ----------- */

/**
 * The disc cut along a vertical line, each half shown with its reflection:
 * the left half on top, the right half below. The line is the Earth's axis
 * turned upright (so it is the meridian facing the Moon, and the pair turns
 * with the Earth's day) or, if chosen, the view's own vertical (lunar north).
 */
function drawMirror(scene, face) {
  const p = scene.pole;
  const turn = state.mirror === 'axis' ? (Math.atan2(p.x, p.y) * 180) / Math.PI : 0;
  const lenP = Math.hypot(p.x, p.y);
  const half = (y, clip) => {
    const out = [`<g transform="translate(0 ${y})">`];
    out.push(`<g clip-path="url(#${clip})"><use href="#m-face"/></g>`);
    out.push(`<g transform="scale(-1 1)"><g clip-path="url(#${clip})"><use href="#m-face"/></g></g>`);
    out.push('<line class="mirror-line" x1="0" y1="-1.06" x2="0" y2="1.06"/>');
    if (state.mirror === 'axis') {
      if (p.z > 0) out.push(`<circle class="pole" cx="0" cy="${f(-lenP)}" r="0.022"/>`);
      if (p.z < 0) out.push(`<circle class="pole" cx="0" cy="${f(lenP)}" r="0.022"/>`);
    }
    out.push('<circle class="limb" r="1"/></g>');
    return out.join('');
  };
  $('mirror').innerHTML = [
    '<defs>',
    '<clipPath id="m-disc"><circle r="1"/></clipPath>',
    '<clipPath id="m-left"><rect x="-1.1" y="-1.1" width="1.1" height="2.2"/></clipPath>',
    '<clipPath id="m-right"><rect x="0" y="-1.1" width="1.1" height="2.2"/></clipPath>',
    `<g id="m-face" transform="rotate(${f(-turn)})">${disc(face, 'm-disc')}</g>`,
    '</defs>',
    half(-1.12, 'm-left'),
    half(1.12, 'm-right'),
  ].join('');
  const meridian = scene.subObserver.lon;
  $('mirror-caption').textContent =
    state.mirror === 'axis'
      ? `Mirrored along the Earth’s axis, turned upright: the meridian facing the Moon (${lonText(meridian)}). Top: the half west of it and its mirror image; below: the half east of it.`
      : 'Mirrored along the view’s vertical (lunar north). Top: the left half and its mirror image; below: the right half.';
}

/* ---- the sky: the Earth inside the range it moves round ------------------------ */

/** The Earth's place in the frame at t, with the path's direction there (a step of 10 minutes on). */
function skyStep(t) {
  const a = M.librationAt(t);
  const b = M.librationAt(t + 600);
  return { t, l: a.l, b: a.b, dl: b.l - a.l, db: b.b - a.b };
}

/** The path through the Nuclide running now, its Helions and its arrows, kept while the Nuclide and the site stay the same. */
let trailCache = { key: null };
function nuclideTrail(nuclide) {
  const key = `${nuclide.index}`;
  if (trailCache.key !== key) {
    const helions = M.nuclideHelions(nuclide.index, E).map((h) => ({ ...h, ...skyStep(h.t) }));
    // An arrow in the middle of each ζ (between its 6th and 7th Helion starts), the way the Earth moves.
    const arrows = [];
    for (let z = 0; z * M.HELIONS_PER_ZETA + 6 < helions.length; z += 1) {
      const k = z * M.HELIONS_PER_ZETA + 5;
      arrows.push(skyStep((helions[k].t + helions[k + 1].t) / 2));
    }
    trailCache = { key, path: M.librationTrail(nuclide.start, nuclide.end, 1), helions, arrows };
  }
  return trailCache;
}

function drawSky(scene, nuclide, anchor) {
  const H = M.FRAME_HALF;
  const C = M.FRAME_CELL;
  const pad = 1.9;
  const svg = $('sky');
  svg.setAttribute('viewBox', `${f(-H - pad)} ${f(-H - pad)} ${f(2 * (H + pad))} ${f(2 * (H + pad))}`);
  const out = [];
  // The fixed frame: 8 x 8 cells, each as wide as the Earth at its nearest; the Earth's cell lit, its digits on the edges.
  const { l, b } = scene.libration;
  const cell = M.cellOf(l, b);
  out.push(`<rect class="frame-cell" x="${f(-H + cell.col * C)}" y="${f(-H + cell.row * C)}" width="${f(C)}" height="${f(C)}"/>`);
  for (let k = 1; k < M.FRAME_CELLS; k += 1) {
    out.push(`<line class="frame-line" x1="${f(-H + k * C)}" y1="${f(-H)}" x2="${f(-H + k * C)}" y2="${f(H)}"/>`);
    out.push(`<line class="frame-line" x1="${f(-H)}" y1="${f(-H + k * C)}" x2="${f(H)}" y2="${f(-H + k * C)}"/>`);
  }
  out.push(`<rect class="box" x="${f(-H)}" y="${f(-H)}" width="${f(2 * H)}" height="${f(2 * H)}"/>`);
  for (let k = 0; k < M.FRAME_CELLS; k += 1) {
    const now = (on) => (on ? ' now' : '');
    out.push(`<text class="frame-digit${now(k === cell.col)}" x="${f(-H + (k + 0.5) * C)}" y="${f(H + 0.6)}" text-anchor="middle" dominant-baseline="central">${k}</text>`);
    out.push(`<text class="frame-digit${now(k === cell.row)}" x="${f(H + 0.6)}" y="${f(-H + (k + 0.5) * C)}" text-anchor="middle" dominant-baseline="central">${k}</text>`);
  }
  out.push('<line class="mean" x1="-0.5" y1="0" x2="0.5" y2="0"/><line class="mean" x1="0" y1="-0.5" x2="0" y2="0.5"/>');
  // The site's horizon, with ticks on the ground's side.
  for (const run of M.horizonOnChart(state.site, box, { margin: 0.4 })) {
    out.push(`<path class="horizon" d="${run.map((q, k) => `${k ? 'L' : 'M'}${f(-q.l)} ${f(-q.b)}`).join('')}"/>`);
    for (let k = 0; k + 1 < run.length; k += 12) {
      const a = run[k];
      const b = run[k + 1];
      const n = { l: -(b.b - a.b), b: b.l - a.l };
      const len = Math.hypot(n.l, n.b) || 1;
      let t = { l: (n.l / len) * 0.35, b: (n.b / len) * 0.35 };
      if (M.aboveHorizon(state.site, a.l + t.l, a.b + t.b)) t = { l: -t.l, b: -t.b };
      out.push(`<line class="horizon-tick" x1="${f(-a.l)}" y1="${f(-a.b)}" x2="${f(-(a.l + t.l))}" y2="${f(-(a.b + t.b))}"/>`);
    }
  }
  if (state.trail && nuclide) {
    // The Nuclide's path is fixed for its 16.2 days: a dot where it starts, a tick at each Helion (longer at each ζ), arrows the way the Earth goes.
    const { path, helions, arrows } = nuclideTrail(nuclide);
    out.push(`<path class="trail" d="${path.map((q, k) => `${k ? 'L' : 'M'}${f(-q.l)} ${f(-q.b)}`).join('')}"/>`);
    const across = (h, half) => {
      const len = Math.hypot(h.dl, h.db) || 1;
      return { nx: (h.db / len) * half, ny: (-h.dl / len) * half, ux: -h.dl / len, uy: -h.db / len };
    };
    for (const [k, h] of helions.entries()) {
      if (k === 0 || k === M.HELIONS_PER_NUCLIDE) continue;
      const { nx, ny } = across(h, h.zeta ? 0.3 : 0.14);
      out.push(`<line class="${h.zeta ? 'zeta-tick' : 'helion-tick'}" x1="${f(-h.l + nx)}" y1="${f(-h.b + ny)}" x2="${f(-h.l - nx)}" y2="${f(-h.b - ny)}"/>`);
    }
    for (const a of arrows) {
      const { nx, ny, ux, uy } = across(a, 0.2);
      const x = -a.l;
      const y = -a.b;
      out.push(`<path class="trail-arrow" d="M${f(x - 0.14 * ux + nx)} ${f(y - 0.14 * uy + ny)}L${f(x + 0.16 * ux)} ${f(y + 0.16 * uy)}L${f(x - 0.14 * ux - nx)} ${f(y - 0.14 * uy - ny)}"/>`);
    }
    out.push(`<circle class="trail-start" cx="${f(-path[0].l)}" cy="${f(-path[0].b)}" r="0.22"/>`);
  }
  // The Earth at its true size, with its phase (the view's orientation: lunar north up, east left).
  const radius = scene.sky.radius;
  const cx = -l;
  const cy = -b;
  out.push(`<g class="${scene.sky.alt < 0 ? 'set' : ''}"><circle class="sky-earth" cx="${f(cx)}" cy="${f(cy)}" r="${f(radius)}"/>`);
  const dark = M.night(scene, 24).outline;
  if (dark.length) out.push(`<path class="sky-night" d="${pathOf(dark.map((q) => ({ x: cx + radius * q.x, y: -cy + radius * q.y })), true)}"/>`);
  out.push(anchorSvg(scene, anchor, cx, cy, radius, 0.15));
  out.push('</g>');
  out.push(`<text class="sky-label" x="${f(-H - 0.9)}" y="0" text-anchor="middle" dominant-baseline="central">E</text>`);
  out.push(`<text class="sky-label" x="${f(H + 1.45)}" y="0" text-anchor="middle" dominant-baseline="central">W</text>`);
  out.push(`<text class="sky-label" x="0" y="${f(-H - 0.9)}" text-anchor="middle" dominant-baseline="central">N</text>`);
  out.push(`<text class="sky-label" x="0" y="${f(H + 1.45)}" text-anchor="middle" dominant-baseline="central">S</text>`);
  svg.innerHTML = out.join('');
}

/* ---- a strip: the cells of a cycle and where now is in it ------------------------------ */

/**
 * A strip 8 units wide: `cells` cells (the current one lit) with a label in
 * each, the cycle's name and phase above, its dates below, and now.
 */
function stripSvg(cycle, cells, labelOf, title) {
  const out = [];
  const w = 8 / cells;
  const current = Math.min(cells - 1, Math.floor(cycle.phase * cells));
  for (let k = 0; k < cells; k += 1) {
    out.push(`<rect class="cell${k === current ? ' now' : ''}" x="${f(k * w + 0.02)}" y="0" width="${f(w - 0.04)}" height="0.26" rx="0.04"/>`);
    out.push(`<text class="pair-label" x="${f((k + 0.5) * w)}" y="0.13" text-anchor="middle" dominant-baseline="central">${labelOf(k)}</text>`);
  }
  out.push(`<text class="quarter-label" x="0" y="0.44">${dateOf(cycle.start)}</text>`);
  out.push(`<text class="quarter-label" x="8" y="0.44" text-anchor="end">${cycle.clipped ? 'series ends ' : ''}${dateOf(cycle.end)}</text>`);
  const px = 8 * cycle.phase;
  out.push(`<line class="progress" x1="${f(px)}" y1="-0.06" x2="${f(px)}" y2="0.32"/>`);
  out.push(`<text class="pair-label" x="8" y="-0.14" text-anchor="end">${title} · PHASE ${cycle.phase.toFixed(3)}</text>`);
  return out.join('');
}

function drawNuclide(nuclide) {
  const strip = $('nuclide');
  strip.setAttribute('viewBox', '-0.1 -0.36 8.2 0.86');
  strip.innerHTML = nuclide
    ? stripSvg(nuclide, 7, (k) => `${k * M.HELIONS_PER_ZETA + 1}η`, `ε#${nuclide.ordinal} · NUCLIDE ${nuclide.index} · ${nuclide.helion}η`)
    : '';
}

/* ---- the octal year ----------------------------------------------------------- */

const QUARTER_WORDS = ['start → peak', 'peak → node', 'node → valley', 'valley → end'];
const EVENTS = [
  [0, 'MAR'],
  [90, 'JUN'],
  [180, 'SEP'],
  [270, 'DEC'],
];
/** The current octal year's start and its solstices and equinoxes, kept while the year stays the same. */
let yearCache = { year: null };

function yearInfo(year) {
  if (yearCache.year === year) return yearCache;
  const start = M.timeOfOctal(year, E);
  const events = [];
  if (start !== null) {
    for (const [lon, name] of EVENTS) {
      const t = M.nextSolarLongitude(start, lon);
      const o = M.octalOf(t, E);
      if (o && o.year === year) events.push({ name, phase: o.phase, t });
    }
  }
  const quarters = M.QUARTERS.map((q) => ({ ...q, t: M.timeOfOctal(year + q.phase, E) }));
  yearCache = { year, start, events, quarters };
  return yearCache;
}

function drawOctal(octal) {
  if (!octal) {
    $('o-reading').textContent = '—';
    $('o-year').textContent = 'outside the series (1613-05-19 … 2857-06-13)';
    $('digits').innerHTML = '';
    $('strip').innerHTML = '';
    return;
  }
  const info = yearInfo(octal.year);
  $('o-reading').textContent = octal.text;
  $('o-year').innerHTML = `octal year ${octal.year} · octant ${octal.octant} · ${QUARTER_WORDS[Math.floor(octal.phase * 4)]}<br>from Saros 141’s first eclipse, ${dateOf(E[0])}`;

  // The reading's four digits, each a one-stroke quinary glyph (8 states: 0 1 2 1• 0• −1• −2 −1).
  const step = 5.2;
  const digits = $('digits');
  digits.setAttribute('viewBox', `${-step / 2} -2.2 ${step * octal.reading.length} 7.5`);
  digits.setAttribute('width', String(Math.round(46 * ((step * octal.reading.length) / 7.5))));
  digits.innerHTML = octal.reading.map((d, j) => glyphSvg(d, j * step, 0, 1)).join('');

  // The strip: eight octants, the glyph of each, where now is, and the solstices and equinoxes.
  const strip = $('strip');
  strip.setAttribute('viewBox', '-0.1 -0.42 8.2 1.55');
  const out = [];
  for (let k = 0; k < 8; k += 1) {
    const now = k === octal.octant ? ' now' : '';
    out.push(`<rect class="cell${now}" x="${k + 0.03}" y="0" width="0.94" height="0.66" rx="0.05"/>`);
    out.push(glyphSvg(k, k + 0.5, 0.2, 0.06, `strip-glyph${now}`));
  }
  for (const e of info.events) {
    const x = 8 * e.phase;
    out.push(`<line class="event" x1="${f(x)}" y1="-0.16" x2="${f(x)}" y2="0.7"/>`);
    out.push(`<text class="event-label" x="${f(x)}" y="-0.24">${e.name}</text>`);
  }
  const px = 8 * octal.phase;
  out.push(`<line class="progress" x1="${f(px)}" y1="-0.06" x2="${f(px)}" y2="0.76"/>`);
  for (const q of info.quarters) {
    if (q.t === null) continue;
    const x = 8 * q.phase + 0.05;
    out.push(`<text class="quarter-label" x="${f(x)}" y="0.92">${q.name.toUpperCase()} ${q.value}</text>`);
    out.push(`<text class="quarter-label" x="${f(x)}" y="1.1">${dateOf(q.t).slice(5)}</text>`);
  }
  strip.innerHTML = out.join('');
}

/* ---- the reading ---------------------------------------------------------------- */

function drawReading(scene, anchor) {
  $('r-time').innerHTML = `${utc(state.t)}`;
  const s = scene.sun;
  $('r-sun').innerHTML = `ecliptic longitude ${s.lon.toFixed(1)}°, declination ${deg(s.dec)}<br><small>overhead at ${latText(s.dec)}</small>`;
  const lit = scene.lit;
  const phase = lit > 0.995 ? 'Full Earth' : lit < 0.005 ? 'New Earth' : `${Math.round(lit * 100)}% lit, ${scene.waxing ? 'waxing to Full Earth' : 'waning to New Earth'}`;
  $('r-phase').innerHTML = `${phase}<br><small>the observatory faces ${latText(scene.subObserver.lat)} ${lonText(scene.subObserver.lon)}</small>`;
  const sky = scene.sky;
  const below = sky.alt < 0 ? ' — below the horizon' : '';
  const cell = M.cellOf(scene.libration.l, scene.libration.b);
  $('r-sky').innerHTML = `cell ${cell.text} (row ${cell.row}, column ${cell.col}); altitude ${sky.alt.toFixed(1)}°, azimuth ${sky.az.toFixed(0)}°${below}<br><small>libration l ${deg(scene.libration.l)}, b ${deg(scene.libration.b)}</small>`;
  const sh = scene.shadow;
  const a = M.project(scene, anchor.lon, anchor.lat);
  const side = a.z > 0 ? 'facing the Moon (a dot)' : 'on the far side (a ring)';
  $('r-anchor').innerHTML = anchor.eclipse
    ? `${latText(anchor.lat)} ${lonText(anchor.lon)}, ${side}<br><small>the greatest point of the series’ next eclipse, ${dateOf(anchor.eclipse.t)} (${anchor.eclipse.kind})</small>`
    : `${latText(anchor.lat)} ${lonText(anchor.lon)}, ${side}<br><small>a place you chose; click the Earth to move it</small>`;
  $('r-eclipse').innerHTML = !sh
    ? '—'
    : sh.ground
      ? `${sh.kind}: the ${sh.kind === 'total' ? 'umbra' : 'antumbra'} at ${latText(sh.ground.lat)} ${lonText(sh.ground.lon)}<br><small>γ ${sh.gamma.toFixed(3)}</small>`
      : `partial: the penumbra only<br><small>γ ${sh.gamma.toFixed(3)}</small>`;
}

/* ---- drawing and time -------------------------------------------------------------- */

function draw() {
  if (!E) return;
  const scene = M.sceneAt(state.t, state.site);
  const octal = M.octalOf(state.t, E);
  const nuclide = M.nuclideOf(state.t, E);
  const anchor = anchorNow();
  const face = faceOf(scene, anchor);
  drawEarth(scene, face);
  drawMirror(scene, face);
  drawSky(scene, nuclide, anchor);
  drawNuclide(nuclide);
  drawOctal(octal);
  drawReading(scene, anchor);
  if (octal) $('scrub').value = String(Math.floor(octal.phase * 4096));
  if (state.anchor.mode === 'eclipse' && document.activeElement !== $('anchor-lat') && document.activeElement !== $('anchor-lon')) {
    $('anchor-lat').value = anchor.lat.toFixed(1);
    $('anchor-lon').value = anchor.lon.toFixed(1);
  }
  $('earth-caption').textContent = `From ${state.site.name}, looking at the Earth: lunar north up and the Moon’s east on the left, as on a sky chart. Yellow: the line of day and night, the tropics (dashed) and the Sun overhead; green dashed: the polar circles. Red: the anchor, solid while it faces the Moon, a ring while it is on the far side.`;
  $('sky-caption').textContent =
    `The Earth in the Moon’s fixed frame, to scale (dimmed when it has set at ${state.site.name}): ±${M.FRAME_HALF}° of libration in 8 × 8 cells of ${M.FRAME_CELL}°, each as wide as the Earth at its nearest; it never leaves the frame in the life of Saros 141. The lit cell is the one its centre is in, numbered row then column. Line: its path through this Nuclide (16.2 days, from the dot, the arrows the way it goes), ticked at every Helion, longer at each 11th (ζ).`;
}

function setTime(t) {
  state.t = clampT(t);
  draw();
  remember();
}

let lastFrame = 0;
function frame(now) {
  if (!state.playing) return;
  const dt = lastFrame ? Math.min(0.1, (now - lastFrame) / 1000) : 0;
  lastFrame = now;
  const next = clampT(state.t + dt * state.speed);
  state.t = next;
  draw();
  if (next >= E.at(-1)) setPlaying(false);
  else requestAnimationFrame(frame);
}

function setPlaying(playing) {
  state.playing = playing;
  $('play').setAttribute('aria-pressed', String(playing));
  $('play').textContent = playing ? 'Pause' : 'Play';
  lastFrame = 0;
  if (playing) requestAnimationFrame(frame);
  else remember();
}

function octalYears() {
  const o = M.octalOf(state.t, E);
  return o ? o.year + o.phase : null;
}

function step(kind, dir) {
  if (kind === 'hour') return setTime(state.t + dir * HOUR);
  if (kind === 'day') return setTime(state.t + dir * DAY);
  const y = octalYears();
  if (y === null) return;
  const t = M.timeOfOctal(y + dir * (kind === 'octant' ? 1 / 8 : 1), E);
  if (t !== null) setTime(t);
}

function jump(kind, dir) {
  if (kind === 'full') return setTime(M.nextElongation(state.t, 0, dir));
  if (kind === 'eclipse') {
    const k = dir > 0 ? E.findIndex((e) => e > state.t + 1) : E.findLastIndex((e) => e < state.t - 1);
    if (k >= 0) setTime(E[k]);
    return;
  }
  const y = octalYears();
  if (y === null) return;
  let q = dir > 0 ? Math.floor(y * 4 + 1e-9) / 4 + 0.25 : Math.ceil(y * 4 - 1e-9) / 4 - 0.25;
  const t = M.timeOfOctal(q, E);
  if (t !== null) setTime(t);
}

function setSite(id) {
  state.site = M.SITES[id] ?? M.SITES[M.DEFAULT_SITE];
  $('site-note').textContent = `${state.site.name} (${latText(state.site.lat)}, ${lonText(state.site.lon)} on the Moon): ${state.site.note}.`;
  draw();
  remember();
}

/** Keep the state in the address, so that a view can be reloaded or sent. */
function remember() {
  const q = new URLSearchParams();
  q.set('t', String(Math.round(state.t)));
  if (state.site.id !== M.DEFAULT_SITE) q.set('site', state.site.id);
  if (state.playing) q.set('play', '1');
  if (state.speed !== DAY) q.set('speed', String(state.speed));
  for (const key of ['land', 'grid', 'trail']) if (!state[key]) q.set(key, '0');
  if (state.mirror !== 'view') q.set('mirror', state.mirror);
  if (state.anchor.mode === 'place') q.set('anchor', `${state.anchor.lat.toFixed(2)},${state.anchor.lon.toFixed(2)}`);
  if (query.get('theme')) q.set('theme', query.get('theme'));
  history.replaceState(null, '', `?${q}`);
}

/* ---- start ------------------------------------------------------------------------ */

async function start() {
  try {
    const { load } = await import('../../public/lib/fractonica.js');
    const core = await load();
    const cat = core.saros141;
    E = Array.from({ length: cat.count }, (_, k) => Number(cat.instant(k)) / 1e6);
  } catch (error) {
    $('note').textContent = `The core could not be loaded (the catalogue is the core’s): ${error?.message ?? error}`;
    return;
  }
  eclipses = E.map((t, k) => {
    const shadow = M.sceneAt(t).shadow;
    return { k, t, kind: shadow?.kind ?? 'none', greatest: shadow?.greatest ?? { lat: 0, lon: 0 } };
  });
  state.t = clampT(state.t ?? Date.now() / 1000);

  const siteSelect = $('site');
  for (const site of Object.values(M.SITES)) siteSelect.add(new Option(site.name, site.id, false, site.id === state.site.id));
  siteSelect.addEventListener('change', () => setSite(siteSelect.value));

  const eclipseSelect = $('eclipse');
  eclipseSelect.add(new Option('an eclipse of Saros 141 …', ''));
  for (const e of eclipses) eclipseSelect.add(new Option(`${e.k} · ${dateOf(e.t)} · ${e.kind}`, String(e.k)));
  eclipseSelect.addEventListener('change', () => {
    if (eclipseSelect.value !== '') setTime(E[Number(eclipseSelect.value)]);
    eclipseSelect.value = '';
  });

  const speed = $('speed');
  if (![...speed.options].some((o) => Number(o.value) === state.speed)) speed.add(new Option(`${state.speed} s a second`, String(state.speed)));
  speed.value = String(state.speed);
  speed.addEventListener('change', () => {
    state.speed = Number(speed.value);
    remember();
  });

  // The anchor: the series' next eclipse, or a place typed in or clicked on the Earth.
  const anchorMode = $('anchor-mode');
  const anchorLat = $('anchor-lat');
  const anchorLon = $('anchor-lon');
  const showAnchor = () => {
    anchorMode.value = state.anchor.mode;
    const a = anchorNow();
    anchorLat.value = a.lat.toFixed(1);
    anchorLon.value = a.lon.toFixed(1);
  };
  const placeAnchor = (lat, lon) => {
    state.anchor = { mode: 'place', lat: Math.max(-90, Math.min(90, lat)), lon: M.norm180(lon) };
    showAnchor();
    draw();
    remember();
  };
  anchorMode.addEventListener('change', () => {
    if (anchorMode.value === 'place') return placeAnchor(Number(anchorLat.value) || 0, Number(anchorLon.value) || 0);
    state.anchor = { mode: 'eclipse', lat: 0, lon: 0 };
    showAnchor();
    draw();
    remember();
  });
  for (const input of [anchorLat, anchorLon]) input.addEventListener('change', () => placeAnchor(Number(anchorLat.value) || 0, Number(anchorLon.value) || 0));
  $('earth').addEventListener('click', (event) => {
    const svg = $('earth');
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(svg.getScreenCTM().inverse());
    const at = M.unproject(M.sceneAt(state.t, state.site), point.x, -point.y);
    if (at) placeAnchor(at.lat, at.lon);
  });
  showAnchor();

  const mirror = $('mirror-about');
  mirror.value = state.mirror;
  mirror.addEventListener('change', () => {
    state.mirror = mirror.value === 'axis' ? 'axis' : 'view';
    draw();
    remember();
  });

  $('play').addEventListener('click', () => setPlaying(!state.playing));
  $('now').addEventListener('click', () => setTime(Date.now() / 1000));
  $('scrub').addEventListener('input', () => {
    const o = M.octalOf(state.t, E);
    if (!o) return;
    const t = M.timeOfOctal(o.year + Number($('scrub').value) / 4096, E);
    if (t !== null) setTime(t);
  });
  for (const button of document.querySelectorAll('[data-step]')) {
    const [kind, dir] = button.dataset.step.split(':');
    button.addEventListener('click', () => step(kind, Number(dir)));
  }
  for (const button of document.querySelectorAll('[data-jump]')) {
    const [kind, dir] = button.dataset.jump.split(':');
    button.addEventListener('click', () => jump(kind, Number(dir)));
  }
  for (const key of ['land', 'grid', 'trail']) {
    const input = $(key);
    input.checked = state[key];
    input.addEventListener('change', () => {
      state[key] = input.checked;
      draw();
      remember();
    });
  }
  document.addEventListener('keydown', (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
    if (event.key === ' ') {
      event.preventDefault();
      setPlaying(!state.playing);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      step(event.shiftKey ? 'octant' : 'day', event.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  $('note').textContent =
    'The catalogue is the core’s (Saros 141). The Sun and the Moon are Meeus’s series, within ~10″ and ~3″ of JPL’s DE440 from 1613 to 2647, ' +
    'so the shadow lands within some tens of km. Space plays and pauses; ← → step a day, with Shift an octant.';
  setSite(state.site.id);
  setPlaying(state.playing);
}

start();
