/**
 * diary-pages.js - the DIARY's pages drawn: one SVG per page, its user units millimetres of paper, so the same
 * drawing is the preview and the print (vector in the PDF). The look is the app's engraving printed: dark ink on
 * paper (tokens.js PAPER, as --p-*), the theme's faces, the same primitives: the quinary glyph
 * (drawing/glyphs.js), the Pentad mark (drawing/marks.js), the wave of nested arcs (drawing/wave.js, every arc
 * the core's, written as SVG by `frc.arcSvgPath`).
 *
 * Pages (diary-reading.js `diaryPages`), every sheet two of them, its front a right-hand page:
 *   cover     the Delta: its term, name and date, its wave with its thirteen Nuclides, what the diary holds
 *   index     the Nuclides by name, each at the height of its edge tab, with its page (a link in the PDF)
 *   nuclide   a Nuclide's sheet, front: its name, the Delta's phase at its start as its wave (the Nuclide's two
 *             arcs on it in ink; α β γ are left out, the same through a diary: the owner, 2026-12-15), and the
 *             Earth's path through the Moon's frame over it (diary-earth.js)
 *   tetrads   its back: the Tetrads with a Helion in it, each with its solar glyph and its four Pentads (their
 *             Helions and pages; those outside the section faint); room for intentions
 *   glossary  the calendar told (eight pages after the index: diary-glossary-pages.js)
 *   pentad    a Pentad's sheet, front: its date and its Tetrad, the Delta's phase in the outer top corner (two
 *             glyphs) and the mirrored Earths of its start beside it, a section per Helion of the Nuclide (number,
 *             glyph and name on its first line, lines to write on; no meanings, for room: the owner); a
 *             Helion of the section before or after, where a Nuclide's start cuts the Pentad, a small faint row
 *             past a rule that says which begins
 *   canvas    its back: a canvas to draw on, and the 7 × 11 grid of the Nuclide's Helions (7 ζ of 11), the
 *             Pentad's own cells marked
 *   notes     lines (the pages that fill the last sheet)
 * Edge tabs (optional): a Nuclide's mark at the outer edge, one of thirteen heights, on every page of its
 * section, so that a closed diary opens at a Nuclide; the index shows the same marks beside the names.
 *
 * Sizes are written for A5 (148 × 210) and scaled by `s` (the page's size over A5's); the headers of a page and of
 * its sections (large type, their glyphs, the room they take) by `hd`, `s` times the screen's header size
 * (diary-ink.js HEADER_SCALES); small captions keep their size. Lines to write on keep about the same pitch at
 * every size. Pure-safe: an Earth text is drawn only when the reading has one (EARTH).
 */
import { Unit } from '../../../lib/fractonica.js';
import { pentadMark } from '../../drawing/marks.js';
import { svg } from '../../shell/dom.js';
import { WORDS } from './diary-reading.js';
import { SEP, caps, earthText, fitCell, fixed, glyph, glyphBox, lines, odometer, pageFrame, reading, tabSlot, text, waveInk, writingLines } from './diary-ink.js';
import { glossaryPage } from './diary-glossary-pages.js';
import { FRAME_MARKS, cellCaption, earthFrame, mirrorPair } from './diary-earth.js';

/** The lines of a Pentad's page, shared by its Helions (the owner, 2026-12-15). */
export const PENTAD_LINES = 36;
/** An engraved capital's advance, in em (Futura's capitals about 0.68, the tracking 0.24), to fit a name. */
const CAPS_ADVANCE = 0.95;

/** The page's number at its outer foot. */
function folio(frame, number) {
  const x = frame.recto ? frame.right : frame.left;
  return text(String(number), x, frame.H - 6.5 * frame.s, 2.8 * frame.s, 't-read soft', frame.recto ? 'end' : 'start');
}

/** The Pentad's mark (NOW's: a pentagon, a square for the Hypopentad, its numeral inside), `size` mm square. */
function pentadSign(frc, pentad, x, y, size, faint = false) {
  const mark = pentadMark(frc);
  mark.update({ index: pentad.index, helion: 0, helions: pentad.count }, pentad.numeral);
  const element = mark.element;
  if (faint) element.classList.add('faint');
  element.setAttribute('x', fixed(x));
  element.setAttribute('y', fixed(y));
  element.setAttribute('width', fixed(size));
  element.setAttribute('height', fixed(size));
  return element;
}

/** What a Nuclide's tab says: the number of its term ("7" of "ε#7"), the core's. */
const tabLabel = (nuclide) => nuclide.term.replace(/^[^0-9]+/, '');

/** The edge tab of Nuclide n (and its link to the Nuclide's sheet). */
function edgeTab(frame, n, count, label, links, target) {
  const { y0, y1 } = tabSlot(frame, n, count);
  const width = 7.5 * frame.s;
  const gap = 0.6 * frame.s;
  const x = frame.recto ? frame.W - width : 0;
  const centre = frame.recto ? frame.W - 4.6 * frame.s : 4.6 * frame.s;
  if (target) links.push({ x, y: y0, w: width, h: y1 - y0, page: target });
  return svg(
    'g',
    { class: 'tab' },
    svg('rect', { x: fixed(x), y: fixed(y0 + gap / 2), width: fixed(width), height: fixed(y1 - y0 - gap), class: 'tab-block' }),
    text(label, centre, (y0 + y1) / 2 + 1.1 * frame.s, 3 * frame.s, 't-read tab-label', 'middle'),
  );
}

/* --------------------------------------------------------------- the Delta's wave */

/**
 * Where Nuclide k is named on a δ cell: where its two arcs meet (the middle of its cycle, on the carrier), moved
 * `inset` towards the carrier's centre, inside the curve and clear of the ink (the carrier is a half circle, so
 * names set in a row under it would crowd where it turns).
 */
function nuclideLabel(frc, cell, k, inset) {
  const m0 = cell.halves[0].layers[0].m;
  const q = 2 * k;
  const half = q >= m0 ? 1 : 0;
  const nest = cell.halves[half];
  const at = frc.arcPoint(nest.layers[0].arcs[q - half * m0], 1);
  const dx = nest.carrier.cx - at.x;
  const dy = nest.carrier.cy - at.y;
  const length = Math.hypot(dx, dy) || 1;
  return { x: at.x + (dx * inset) / length, y: at.y + (dy * inset) / length };
}

/** The Delta's wave with its Nuclides named inside it; `current` (0..12 or -1) marked. */
function deltaWave(frc, diary, frame, y, height, now, current) {
  const level = frc.unitLevel(Unit.DELTA);
  const cell = fitCell(frc, level, frame.width, (height - 2 * frame.s) / 2, 2, 0.25 * frame.s);
  const x0 = frame.left + (frame.width - cell.width) / 2;
  const axis = y + cell.reach;
  const group = svg('g', {}, waveInk(frc, cell, x0, axis, now, new Set(current >= 0 ? [2 * current, 2 * current + 1] : []), frame.s));
  diary.nuclides.forEach((nuclide) => {
    const own = nuclide.local === current;
    const size = (own ? 2.8 : 2.2) * frame.s;
    const at = nuclideLabel(frc, cell, nuclide.local, cell.reach - cell.radius + 1.3 * size);
    group.append(reading(nuclide.term, x0 + at.x, axis + at.y + 0.36 * size, size, own ? '' : 'soft', 'middle'));
  });
  return { group, bottom: axis + cell.reach + 1 * frame.s };
}

/* --------------------------------------------------------------- pages */

function cover(frc, diary, frame) {
  const { s, W } = frame;
  const centre = W / 2 + (frame.recto ? 2.5 : -2.5) * s;
  const out = [];
  out.push(caps('fractonica', centre, frame.top + 9 * s, 2.8 * s, 'soft', 'middle'));
  out.push(caps(WORDS.title, centre, frame.top + 21 * s, 7 * s, 'ink wide', 'middle'));
  out.push(reading(diary.delta.term, centre, frame.top + 46 * s, 22 * s, 'thin', 'middle'));
  out.push(text(diary.delta.name, centre, frame.top + 56 * s, 6 * s, 't-read', 'middle'));
  out.push(reading(diary.delta.date, centre, frame.top + 63 * s, 3.4 * s, 'soft', 'middle'));
  const wave = deltaWave(frc, diary, frame, frame.top + 68 * s, 50 * s, null, -1);
  out.push(wave.group);
  // the Earth from the Moon as the Delta begins: its mirrored halves side by side (the owner, 2026-12-15)
  let below = wave.bottom;
  if (diary.start !== null) {
    const disc = 24 * s;
    const probe = mirrorPair(frc, diary.start, 0, 0, disc);
    const pair = probe.element ? mirrorPair(frc, diary.start, centre - probe.width / 2, wave.bottom + 6 * s, disc) : probe;
    if (pair.element) {
      out.push(pair.element);
      below = wave.bottom + 6 * s + pair.height;
    }
  }
  const { nuclides, tetrads, pentads, helions } = diary.counts;
  const counts = [
    `${frc.formatCount(nuclides)} ${WORDS.nuclides}`,
    `${frc.formatCount(tetrads)} ${WORDS.tetrads}`,
    `${frc.formatCount(pentads)} ${WORDS.pentads}`,
    `${frc.formatCount(helions)} ${WORDS.helions}`,
  ].join(SEP);
  out.push(caps(counts, centre, below + 10 * s, 2.3 * s, 'soft', 'middle'));
  if (diary.earth) out.push(earthText(diary.earth, centre, below + 16 * s, 3 * s, 'middle'));
  out.push(caps(`${diary.delta.place}  ·  ${frc.formatLevelChildren(frc.unitLevel(Unit.DELTA))}`, centre, frame.bottom, 2.3 * s, 'faint', 'middle'));
  return out;
}

function index(frc, diary, frame, context, links) {
  const { s, hd, left, right } = frame;
  const out = [caps(WORDS.index, left, frame.top + 3.2 * s, Math.max(3 * hd, 2.4 * s), 'ink'), caps(`${diary.delta.term}  ·  ${diary.delta.name}`, right, frame.top + 3.2 * s, 2.4 * s, 'soft', 'end')];
  const count = diary.delta.factor;
  diary.nuclides.forEach((nuclide, n) => {
    const { y0, y1 } = tabSlot(frame, nuclide.local, count);
    const mid = (y0 + y1) / 2;
    const page = context.nuclidePages[n];
    out.push(reading(nuclide.term, left, mid + 0.4 * hd, 4.4 * hd));
    const nameX = left + 6 * s + 13 * hd;
    out.push(caps(nuclide.name, nameX, mid - 0.6 * hd, Math.max(3 * hd, 2.2 * s), 'ink'));
    const tetrads = nuclide.tetrads;
    const span = tetrads.length ? [...new Set([tetrads[0].number, tetrads[tetrads.length - 1].number])].join(' – ') : '';
    out.push(caps([`${frc.formatCount(tetrads.length)} ${WORDS.tetrads}`, span].filter(Boolean).join(SEP), nameX, mid + 1.6 * s + 2 * hd, 2 * s, 'soft'));
    out.push(text(String(page), right, mid + 0.8 * hd, 4 * hd, 't-read', 'end'));
    out.push(lines(`M${fixed(left)} ${fixed(y1)}H${fixed(right)}`, 'hair', 0.2 * s));
    links.push({ x: left, y: y0, w: right - left, h: y1 - y0, page });
    if (context.tabs) out.push(edgeTab(frame, nuclide.local, count, tabLabel(nuclide), links, page));
  });
  return out;
}

function nuclideFront(frc, diary, frame, nuclide) {
  const { s, hd, left, right } = frame;
  const out = [];
  out.push(caps(`${WORDS.nuclide} ${nuclide.term}${SEP}${nuclide.place}${SEP}${diary.delta.term} ${diary.delta.name}`, left, frame.top + 3.2 * s, 2.4 * s));
  const nameBase = frame.top + 5.2 * s + 9.3 * hd;
  out.push(text(nuclide.name, left, nameBase, 9 * hd, 't-read thin'));
  const tetrads = nuclide.tetrads;
  const helions = tetrads.reduce((sum, tetrad) => sum + tetrad.pentads.reduce((own, pentad) => own + pentad.own, 0), 0);
  const span = tetrads.length ? [...new Set([tetrads[0].number, tetrads[tetrads.length - 1].number])].join(' – ') : '';
  out.push(caps([`${frc.formatCount(helions)} ${WORDS.helions}`, `${frc.formatCount(tetrads.length)} ${WORDS.tetrads}`, span].filter(Boolean).join(SEP), left, nameBase + 4.1 * s + 2.4 * hd, 2.4 * s));
  let y = nameBase + 7.1 * s + 2.4 * hd;
  if (nuclide.earth) {
    out.push(earthText(nuclide.earth, left, y + 2.5 * s, 2.8 * s));
    y += 3.5 * s;
  }
  out.push(lines(`M${fixed(left)} ${fixed(y)}H${fixed(right)}`, 'soft', 0.25 * s));

  // the phase of the majors at its start: δ large, the Nuclide's own two arcs in ink
  const [alpha, beta, gamma, delta] = nuclide.phases;
  let waveBottom = y;
  if (delta) {
    const size = 2.6 * hd;
    const yy = y + 7 * s + 9 * hd;
    out.push(caps(WORDS.phase, left, y + 7 * s, 2.4 * s, 'soft'));
    out.push(text(delta.letter, left, yy, size * 2.3, 't-read'));
    out.push(caps(`${delta.term}${SEP}${delta.place}`, left + size * 2.2, yy - size * 0.85, Math.max(size, 2 * s), 'ink'));
    out.push(caps(`${delta.name}${SEP}${delta.quarter}`, left + size * 2.2, yy + Math.max(size * 0.35, 0.3 * s) + 0.6 * s, Math.max(size * 0.85, 1.8 * s), 'soft'));
    out.push(glyph(delta.glyph, right - 2.2 * s, yy - size * 0.6, size * 3.2, 'ink'));
    out.push(deltaWave(frc, diary, frame, yy + 6 * hd, 66 * s, delta.now, nuclide.local).group);
    waveBottom = yy + 6 * hd + 70 * s;
  }
  // the Earth seen from the Moon through the Nuclide: its path through the frame (SPEC 19)
  if (nuclide.sky) {
    const top = waveBottom + 4 * s;
    const marks = FRAME_MARKS.nuclide(nuclide.sky.points, frc.factor(frc.unitLevel(Unit.NUCLIDE) + 1));
    out.push(lines(`M${fixed(left)} ${fixed(top - 4 * s)}H${fixed(right)}`, 'hair', 0.2 * s));
    out.push(caps(WORDS.earth, left, top + 3 * s, 2.4 * s, 'soft'));
    const size = Math.max(20 * s, Math.min(frame.width - 34 * s, frame.bottom - top - 12 * s));
    const x = left;
    const y = top + 6 * s;
    out.push(earthFrame(frc, nuclide.sky, x, y, size, s, marks));
    out.push(...cellCaption(nuclide.sky, x + size + 9 * s, y + 3 * s, s, { from: `${WORDS.cell} ${WORDS.from}`, to: WORDS.to }));
  }
  return out;
}

function nuclideBack(frc, diary, frame, nuclide, n, context) {
  const { s, left, right } = frame;
  const out = [caps(`${nuclide.term}${SEP}${nuclide.name}`, left, frame.top + 3.2 * s, 2.4 * s), caps(WORDS.tetrads, left, frame.top + 11 * s, Math.max(3 * frame.hd, 2.4 * s), 'ink')];
  const rowHeight = 25 * s;
  let y = frame.top + 15 * s;
  nuclide.tetrads.forEach((tetrad, t) => {
    if (tetrad.phase !== null) out.push(glyph(tetrad.phase, left + 2.4 * s, y + 4 * s, 7 * s, 'sol'));
    // a Tetrad running in from the Nuclide before, or on into the next: where it begins or goes on
    const crossing = [tetrad.from ? `${WORDS.from} ${tetrad.from}` : '', tetrad.into ? `${WORDS.into} ${tetrad.into}` : ''];
    out.push(caps([`${WORDS.tetrad} ${tetrad.number}`, tetrad.phase === null ? '' : `${WORDS.solar} ${tetrad.phase} ${WORDS.of} ${diary.states}`, ...crossing].filter(Boolean).join(SEP), left + 7 * s, y + 2.2 * s, 2 * s));
    out.push(caps(tetrad.name, left + 7 * s, y + 6.6 * s, 3 * s, 'ink'));
    if (tetrad.earth) out.push(earthText(tetrad.earth, right, y + 6.6 * s, 2.6 * s, 'end'));
    const column = frame.width / 4;
    tetrad.pentads.forEach((pentad, p) => {
      // each Pentad in its own column; one outside the section faint, without a page
      const x = left + pentad.index * column;
      const top = y + 10 * s;
      const outside = pentad.own === 0;
      out.push(pentadSign(frc, pentad, x, top, 5.6 * s, outside));
      out.push(caps(pentad.name, x + 6.6 * s, top + 3.6 * s, 1.9 * s, outside ? 'faint' : ''));
      out.push(reading(pentad.range, x, top + 10.5 * s, 2.7 * s, outside ? 'faint' : ''));
      const page = context.pentadPages.get(`${n}.${t}.${p}`);
      if (page) out.push(text(String(page), x + column - 2.5 * s, top + 10.5 * s, 2.2 * s, 't-read soft', 'end'));
    });
    y += rowHeight;
    out.push(lines(`M${fixed(left)} ${fixed(y - 3 * s)}H${fixed(right)}`, 'hair', 0.2 * s));
  });
  y += 2 * s;
  out.push(caps(WORDS.intentions, left, y + 3 * s, 2.4 * s));
  out.push(writingLines(frame, left, right, y + 3 * s, frame.bottom));
  return out;
}

function pentadFront(frc, diary, frame, nuclide, tetrad, pentad, context) {
  const { s, hd, left, right } = frame;
  const out = [];
  // the Delta's phase at the Pentad's start, in the outer top corner: two glyphs (the owner, 2026-12-14)
  const odoHeight = 11.5 * hd;
  const sample = odometer(pentad.delta, 0, 0, odoHeight, 'ink');
  const odoLeft = frame.recto ? right - sample.width : left;
  const odo = odometer(pentad.delta, odoLeft - glyphBox(odoHeight).left, frame.top - 0.5 * s + odoHeight / 2, odoHeight, 'ink');
  out.push(odo.group);
  out.push(reading(frc.formatLevelName(frc.unitLevel(Unit.DELTA)), odoLeft + odo.width / 2, frame.top + odoHeight + 1.6 * s, 2 * s, 'faint', 'middle'));
  const dateBase = frame.top + 4 * s + 7 * hd;
  const lineBase = dateBase + 5.5 * hd;
  const ruleY = Math.max(lineBase + 3.5 * s, frame.top + odoHeight + 3 * s);
  // the mirrored Earths at the sheet's date, side by side on the inner side of the corner glyphs, the discs as
  // tall as the glyphs (the owner, 2026-12-15)
  const disc = 0.82 * odoHeight;
  const gap = 3 * s;
  const probe = mirrorPair(frc, pentad.start, 0, 0, disc);
  const pairX = frame.recto ? odoLeft - gap - probe.width : odoLeft + odo.width + gap;
  const odoCentre = frame.top - 0.5 * s + odoHeight / 2;
  const pair = probe.element ? mirrorPair(frc, pentad.start, pairX, odoCentre - probe.height / 2, disc) : probe;
  if (pair.element) out.push(pair.element);
  const corner = odo.width + (pair.element ? gap + pair.width : 0);
  const textX = frame.recto ? left : left + corner + 5 * s;
  out.push(caps(`${WORDS.tetrad} ${tetrad.number}${SEP}${tetrad.name}`, textX, frame.top + 3.2 * s, 2.3 * s));
  out.push(reading(pentad.date, textX, dateBase, 5.4 * hd));
  out.push(caps(`${pentad.name}${SEP}${pentad.range}`, textX, lineBase, Math.max(2.5 * hd, 2.2 * s), 'ink'));
  // its Earth time on the date's line, which is short (from δ): the Pentad's line can run long
  if (pentad.earth) out.push(earthText(pentad.earth, frame.recto ? right - corner - 4 * s : textX + 62 * s, dateBase, 2.6 * s, frame.recto ? 'end' : 'start'));
  out.push(lines(`M${fixed(left)} ${fixed(ruleY)}H${fixed(right)}`, 'soft', 0.25 * s));

  // 36 lines from the head's rule to the foot, evenly spaced (the owner, 2026-12-15: "lines on primary page (with
  // 5 or 4 helions) evenly spaced with 36 lines, with names of Helions on the left side placed vertically"): the
  // section's Helions share them as evenly as they go, the extra ones to the last (5: 7 7 7 7 8; 4: 9 each), one
  // carried from the Nuclide before or after a line of its own. In a Helion's band: its number on its first line
  // and its glyph on the second, small, in the left margin, its name down the margin under them; the lines to
  // write on run from the margin to the right edge; a heavier line between two bands.
  const rows = PENTAD_LINES;
  const areaTop = ruleY;
  const areaBottom = frame.bottom - 1 * s;
  const pitch = (areaBottom - areaTop) / rows;
  const y = (row) => areaTop + row * pitch;
  const margin = 6.5 * s;
  const numberSize = Math.min(0.62 * pitch, 3.6 * hd);
  const glyphSize = Math.min(0.85 * pitch, 4.2 * hd);
  const carried = pentad.helions.filter((helion) => !helion.inside).length;
  const inside = Math.max(1, pentad.helions.length - carried);
  const each = Math.floor((rows - carried) / inside);
  const extra = rows - carried - each * inside;
  const bounds = new Set();
  let row = 0;
  let seen = 0;
  pentad.helions.forEach((helion, k) => {
    const span = helion.inside ? each + (seen++ >= inside - extra ? 1 : 0) : 1;
    if (k > 0) {
      bounds.add(row);
      const at = y(row);
      if (helion.opens) {
        out.push(lines(`M${fixed(left)} ${fixed(at)}H${fixed(right)}`, 'ink', 0.35 * s));
        out.push(caps(`${helion.opens} ${WORDS.begins}`, right, at - 1.1 * s, 1.9 * s, 'ink', 'end'));
      } else {
        out.push(lines(`M${fixed(left)} ${fixed(at)}H${fixed(right)}`, 'soft', 0.25 * s));
      }
    }
    const state = context.glyph === 'phase' ? helion.phase : helion.solar;
    const first = y(row + 1) - 0.9 * s;
    if (!helion.inside) {
      // carried: its number, glyph and name on one line, small and faint (it is written in its own section)
      out.push(reading(helion.term, left, first, numberSize, 'faint'));
      out.push(glyph(state, left + margin + 1.2 * s, (y(row) + y(row + 1)) / 2, glyphSize, 'faint'));
      out.push(caps(helion.name, left + margin + 4 * s, first, 1.9 * s, 'faint'));
      row += span;
      return;
    }
    out.push(reading(helion.term, left, first, numberSize, 'value'));
    out.push(glyph(state, left + 1.4 * s, (y(row + 1) + y(row + 2)) / 2, glyphSize, context.glyph === 'phase' ? 'lit' : 'sol'));
    // the name down the margin, read top to bottom, as tall as the band leaves it
    const top = y(row + 2) + 1.4 * s;
    const room = y(row + span) - 1.2 * s - top;
    const size = Math.min(Math.max(2.6 * hd, 2 * s), room / (CAPS_ADVANCE * Math.max(1, helion.name.length)));
    const name = caps(helion.name, left + 0.15 * s, top, size, helion.closing ? 'closing' : 'ink');
    name.setAttribute('transform', `rotate(90 ${fixed(left + 0.15 * s)} ${fixed(top)})`);
    out.push(name);
    if (helion.earth) out.push(earthText(helion.earth, right, first, 2.4 * s, 'end'));
    row += span;
  });
  let ruled = '';
  for (let k = 1; k <= rows; k += 1) if (!bounds.has(k)) ruled += `M${fixed(left + margin)} ${fixed(y(k))}H${fixed(right)}`;
  out.push(lines(ruled, 'hair', 0.2 * s));
  return out;
}

function pentadBack(frc, diary, frame, nuclide, pentad) {
  const { s, hd, left, right } = frame;
  const out = [];
  // the Octant's phase at the sheet's date in the outer top corner: its first four octal digits as one-stroke
  // glyphs (SPEC 18.2; the owner, 2026-12-15), as the front's corner gives the Delta's
  let corner = 0;
  let cornerBottom = frame.top;
  if (pentad.octant) {
    const height = 9 * hd;
    const sample = odometer(pentad.octant, 0, 0, height, 'ink', 1);
    const x = frame.recto ? right - sample.width : left;
    const odo = odometer(pentad.octant, x - glyphBox(height).left, frame.top - 0.5 * s + height / 2, height, 'ink', 1);
    out.push(odo.group);
    corner = odo.width + 5 * s;
    cornerBottom = frame.top + height;
  }
  out.push(caps(`${pentad.name}${SEP}${pentad.date}`, frame.recto ? right - corner : left + corner, frame.top + 3.2 * s, 2.3 * s, 'soft', frame.recto ? 'end' : 'start'));

  // the 7 × 11 grid: the Nuclide's Helions, a ζ to a row (the core's 7 ζ of 11 η), square cells across the page
  // (at most 0.42 of its height), no numbers (the owner, 2026-12-15: "make grid perfectly square and remove
  // numeric labels"); the Pentad's cells outlined, the closing 77th in red
  const rows = frc.factor(frc.unitLevel(Unit.NUCLIDE));
  const columns = frc.factor(frc.unitLevel(Unit.NUCLIDE) + 1);
  const cell = Math.min(frame.width / columns, (0.42 * (frame.bottom - frame.top)) / rows);
  const gridBottom = frame.bottom - 1 * s;
  const gridTop = gridBottom - rows * cell;
  const x0 = left;
  const x1 = left + columns * cell;

  // the canvas: a field to draw in, its corners marked
  const canvasTop = Math.max(frame.top + 7 * s, cornerBottom + 2 * s);
  const canvasBottom = gridTop - 11 * s;
  const tick = 4 * s;
  const corners = [
    `M${fixed(left)} ${fixed(canvasTop + tick)}V${fixed(canvasTop)}H${fixed(left + tick)}`,
    `M${fixed(right - tick)} ${fixed(canvasTop)}H${fixed(right)}V${fixed(canvasTop + tick)}`,
    `M${fixed(right)} ${fixed(canvasBottom - tick)}V${fixed(canvasBottom)}H${fixed(right - tick)}`,
    `M${fixed(left + tick)} ${fixed(canvasBottom)}H${fixed(left)}V${fixed(canvasBottom - tick)}`,
  ].join('');
  out.push(lines(corners, 'soft', 0.3 * s));

  const caption = `${pentad.grid.term}${SEP}${frc.formatLevelChildren(frc.unitLevel(Unit.NUCLIDE))}${SEP}${frc.formatLevelChildren(frc.unitLevel(Unit.NUCLIDE) + 1)}`;
  out.push(caps(caption, left, gridTop - 3.2 * s, 2.2 * s, 'soft'));
  let d = '';
  for (let r = 0; r <= rows; r += 1) d += `M${fixed(x0)} ${fixed(gridTop + r * cell)}H${fixed(x1)}`;
  for (let c = 0; c <= columns; c += 1) d += `M${fixed(x0 + c * cell)} ${fixed(gridTop)}V${fixed(gridBottom)}`;
  out.push(lines(d, 'faint', 0.2 * s));
  const square = (number) => {
    const x = x0 + ((number - 1) % columns) * cell;
    const y = gridTop + Math.floor((number - 1) / columns) * cell;
    return `M${fixed(x)} ${fixed(y)}h${fixed(cell)}v${fixed(cell)}h${fixed(-cell)}Z`;
  };
  const own = new Set(pentad.grid.numbers);
  const closing = rows * columns;
  if (!own.has(closing)) out.push(lines(square(closing), 'closing', 0.3 * s));
  const marks = [...own].map(square).join('');
  if (marks) out.push(lines(marks, 'lit', 0.45 * s));
  return out;
}

function notes(frame) {
  const { s, left, right } = frame;
  return [caps(WORDS.notes, frame.recto ? right : left, frame.top + 3.2 * s, 2.4 * s, 'soft', frame.recto ? 'end' : 'start'), writingLines(frame, left, right, frame.top + 6 * s, frame.bottom)];
}

/**
 * Draw one page.
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 * @param {import('./diary-reading.js').Diary} diary
 * @param {import('./diary-reading.js').DiaryPage} page
 * @param {{ size: [number, number], glyph: 'solar' | 'phase', tabs: boolean, headers: number, glossary: import('./diary-glossary.js').Glossary,
 *   nuclidePages: number[], pentadPages: Map<string, number> }} context `headers` a HEADER_SCALES value
 * @returns {{ element: SVGSVGElement, links: { x: number, y: number, w: number, h: number, page: number }[] }}
 *   links in mm from the page's top left (the index rows, the edge tabs)
 */
export function drawPage(frc, diary, page, context) {
  const frame = pageFrame(context.size, page.number, context.tabs, context.headers ?? 1);
  const links = [];
  const nuclide = page.nuclide >= 0 ? diary.nuclides[page.nuclide] : null;
  const tetrad = nuclide && page.tetrad !== undefined ? nuclide.tetrads[page.tetrad] : null;
  const pentad = tetrad && page.pentad !== undefined ? tetrad.pentads[page.pentad] : null;
  let parts;
  if (page.kind === 'cover') parts = cover(frc, diary, frame);
  else if (page.kind === 'index') parts = index(frc, diary, frame, context, links);
  else if (page.kind === 'glossary') parts = glossaryPage(frc, diary, frame, page.part, context);
  else if (page.kind === 'nuclide') parts = nuclideFront(frc, diary, frame, nuclide);
  else if (page.kind === 'tetrads') parts = nuclideBack(frc, diary, frame, nuclide, page.nuclide, context);
  else if (page.kind === 'pentad') parts = pentadFront(frc, diary, frame, nuclide, tetrad, pentad, context);
  else if (page.kind === 'canvas') parts = pentadBack(frc, diary, frame, nuclide, pentad);
  else parts = notes(frame);
  if (context.tabs && nuclide && page.kind !== 'notes') parts.push(edgeTab(frame, nuclide.local, diary.delta.factor, tabLabel(nuclide), links, context.nuclidePages[page.nuclide]));
  if (page.kind !== 'cover') parts.push(folio(frame, page.number));
  const element = svg('svg', { class: 'dp', viewBox: `0 0 ${fixed(frame.W)} ${fixed(frame.H)}`, 'aria-hidden': 'true', dataset: { kind: page.kind, page: String(page.number) } }, ...parts.filter(Boolean));
  return { element, links };
}
