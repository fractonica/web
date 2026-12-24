/**
 * diary-glossary-pages.js - the DIARY's glossary drawn (its words are diary-glossary.js `readGlossary`): eight
 * pages after the index, each a flow of prose, tables and figures (HTML in a foreignObject, diary-ink.js `prose`,
 * so the text wraps as a book's does; the figures are SVG in millimetres with the pages' own ink).
 *
 *   1  the calendar      the paragraphs
 *   2  the sequence      the eight factors as arcs between the letters α .. ι; the ladder (α .. ν, a row each:
 *                        its letter and name, what it holds, its place in its parent, its length; EARTH: its period)
 *   3  the names         the 77 Helion names, a column per ζ (the closing one in red)
 *   4  the alphabet      the five digits of a stroke, two glyphs read as numbers, the 48 states of a cycle by
 *                        quarter, the Delta's phase at the first Pentad as two glyphs
 *   5  the lens          a cycle as a ring (the Delta at the middle Nuclide's start: its glyph at the centre, the
 *                        thresholds' glyphs round it) and as a wave with its start and four thresholds marked
 *   6  the octant        what the Octant is (SPEC 18), how its digits read, how long a state of each of the
 *                        canvas page's four lasts
 *   7  the octant map    its 64 periods (the first two digits), a row per first digit and a column per second,
 *                        each where it begins in this diary (Nuclide, Helion, page; EARTH: the day)
 *   8  the pages         what each page shows
 *
 * Sizes as the other pages: everything by `s`, the titles by `hd` (the header setting).
 */
import { Unit } from '../../../lib/fractonica.js';
import { engraved } from '../../drawing/canvas.js';
import { EARTH_SIGN } from '../../model/earth.js';
import { quinaryDigits, quinaryScalarState } from '../../model/shim-quinary-glyph.js';
import { h, svg } from '../../shell/dom.js';
import { GLOSSARY_PARTS, GLOSSARY_TITLES } from './diary-glossary.js';
import { WORDS } from './diary-reading.js';
import { PROSE_SCALE, caps, earthText, figure, fitCell, fixed, glyph, lines, odometer, prose, reading, text, waveInk } from './diary-ink.js';

/** The ladder's column heads. */
const LADDER_HEADS = Object.freeze({ holds: 'holds', inParent: 'in its parent', length: 'length' });
/** Two glyphs read as numbers on the alphabet's figure (a value each: its top digit + 5 × its bottom). */
const EXAMPLES = Object.freeze([7, -8]);

const px = (mm) => `${fixed(mm * PROSE_SCALE)}px`;

/** Engraved words as an HTML block of `cls`, at `size` mm when given. */
function words(cls, content, size) {
  const element = h('div', { class: `caps ${cls}`, text: engraved(content) });
  if (size) element.style.fontSize = px(size);
  return element;
}

const paragraph = (content) => h('p', { text: content });

/** A section's title: engraved, its size by the header setting. */
const title = (frame, content) => words('gl-title', content, Math.max(4 * frame.hd, 2.6 * frame.s));
/** A smaller title, of an entry inside a section. */
const subtitle = (frame, content) => words('gl-subtitle', content, Math.max(2.6 * frame.hd, 2.1 * frame.s));

/* ------------------------------------------------------------------ figures */

/** The eight factors of the sequence as arcs from each letter to the next, the factor at each arc's top. */
function sequenceFigure(glossary, frame) {
  const { s } = frame;
  const width = frame.width;
  const height = 21 * s;
  const letters = [...glossary.sequence.factors.map((f) => f.letter), glossary.sequence.after];
  const pad = 4 * s;
  const step = (width - 2 * pad) / (letters.length - 1);
  const base = 18.5 * s;
  const arcY = 14 * s;
  const gap = 1.6 * s;
  const parts = [];
  let d = '';
  letters.forEach((letter, k) => {
    const x = pad + k * step;
    parts.push(text(letter, x, base, 4.4 * s, 't-read', 'middle'));
    if (k === letters.length - 1) return;
    const r = step / 2 - gap;
    d += `M${fixed(x + gap)} ${fixed(arcY)}A${fixed(r)} ${fixed(r)} 0 0 1 ${fixed(x + step - gap)} ${fixed(arcY)}`;
    parts.push(text(String(glossary.sequence.factors[k].factor), x + step / 2, arcY - r - 1.2 * s, 3.2 * s, 't-read', 'middle'));
  });
  parts.unshift(lines(d, 'soft', 0.25 * s));
  return figure(width, height, parts);
}

/** The ladder, α to ν: a table (letters and counts the core's). */
function ladderTable(glossary) {
  const earth = glossary.ladder.some((row) => row.earth);
  const head = h(
    'tr',
    {},
    h('th', {}),
    h('th', {}),
    ...Object.values(LADDER_HEADS).map((word) => h('th', { class: 'caps', text: engraved(word) })),
    earth ? h('th', { class: 'earth', text: EARTH_SIGN }) : null,
  );
  const rows = glossary.ladder.map((row) =>
    h(
      'tr',
      { class: `k-${row.kind}` },
      h('td', { class: 'gl-letter', text: row.letter }),
      h('td', { class: 'caps gl-word', text: engraved(row.word) }),
      h('td', { text: row.holds }),
      h('td', { class: 'p-soft', text: row.inParent }),
      h('td', { class: 'gl-length', text: row.length }),
      earth ? h('td', { class: 'earth', text: row.earth ?? '' }) : null,
    ),
  );
  return h('table', { class: 'gl-ladder' }, h('thead', {}, head), h('tbody', {}, ...rows));
}

/** The 77 names, a column per ζ. */
function namesGrid(glossary) {
  return h(
    'div',
    { class: 'gl-names' },
    ...glossary.names.map((column) =>
      h(
        'div',
        { class: 'gl-zeta' },
        ...column.map((entry) =>
          h(
            'div',
            { class: entry.closing ? 'gl-name closing' : 'gl-name' },
            h('div', { class: 'gl-n' }, h('span', { class: 'gl-term', text: entry.term }), ' ', h('span', { class: 'gl-nm', text: entry.name })),
            entry.meaning ? h('div', { class: 'caps gl-meaning', text: engraved(entry.meaning) }) : null,
          ),
        ),
      ),
    ),
  );
}

/** The five digits of one stroke with their values, and two glyphs of two strokes read as numbers. */
function digitsFigure(glossary, frame, frc) {
  const { s } = frame;
  const width = frame.width;
  const height = 19 * s;
  const glyphHeight = 9 * s;
  const cy = 7 * s;
  const parts = [];
  const step = 10 * s;
  glossary.alphabet.values.forEach(({ value, state }, k) => {
    const x = 4 * s + k * step;
    parts.push(glyph(state, x, cy, glyphHeight, 'ink', 1));
    parts.push(text(frc.formatCountSigned(value), x, cy + glyphHeight / 2 + 4.6 * s, 2.6 * s, 't-read', 'middle'));
  });
  EXAMPLES.forEach((value, k) => {
    const x = width * 0.56 + k * width * 0.24;
    const [top, bottom] = quinaryDigits(value);
    parts.push(glyph(quinaryScalarState(value), x, cy, glyphHeight, 'ink'));
    parts.push(text(`${frc.formatCountSigned(value)} = ${frc.formatCountSigned(top)} + 5 × ${frc.formatCountSigned(bottom)}`, x + 3.2 * s, cy + 1 * s, 2.6 * s, 't-read'));
  });
  return figure(width, height, parts);
}

/** The 48 states of a cycle, a row per quarter (named by the threshold that ends it), each state's number under it. */
function statesFigure(glossary, frame) {
  const { s } = frame;
  const width = frame.width;
  const rowHeight = 10.5 * s;
  const label = 15 * s;
  const quarters = glossary.alphabet.quarters;
  const per = quarters[0].states.length;
  const step = (width - label) / per;
  const parts = [];
  quarters.forEach((quarter, q) => {
    const cy = q * rowHeight + 4 * s;
    parts.push(caps(quarter.word, 0, cy + 0.8 * s, 2 * s, 'soft'));
    quarter.states.forEach((state, k) => {
      const x = label + (k + 0.5) * step;
      parts.push(glyph(state, x, cy, 6 * s, 'ink'));
      parts.push(text(String(state), x, cy + 6.3 * s, 1.7 * s, 't-read faint', 'middle'));
    });
  });
  return figure(width, quarters.length * rowHeight, parts);
}

/** The phase the lens shows: the Delta's at the middle Nuclide's start (ε#7 of 13), and that Nuclide. */
function lensPhase(frc, diary) {
  const level = frc.unitLevel(Unit.DELTA);
  const nuclide = diary.nuclides[Math.floor(diary.nuclides.length / 2)] ?? null;
  return { level, nuclide, phase: nuclide?.phases.find((phase) => phase.level === level) ?? null };
}

/** The Delta's phase at the first Pentad as its corner shows it: two glyphs, and its date. */
function exampleFigure(glossary, frame) {
  const { s } = frame;
  if (!glossary.example) return null;
  const height = 9 * s;
  const odo = odometer(glossary.example.states, 2.2 * s, height / 2, 7.5 * s, 'ink');
  return figure(frame.width, height, [odo.group, reading(glossary.example.words, odo.width + 6 * s, height / 2 + 1 * s, 2.8 * s, 'soft')]);
}

/**
 * A cycle as the LENS shows it: a ring read clockwise from the top, the elapsed part lit to a point at the phase,
 * a tick at each quarter with the glyph its threshold brings and its word, the cycle's glyph at the centre.
 */
function ringFigure(glossary, frame, frc, diary) {
  const { s } = frame;
  const width = frame.width;
  const R = 14 * s;
  const out = R + 6.5 * s; // the thresholds' glyphs
  const glyphHeight = 6 * s;
  const caption = 5 * s;
  const cx = width / 2;
  const cy = out + glyphHeight / 2 + 1.5 * s;
  const height = 2 * cy + caption;
  const PI = frc.constants.PI;
  const ring = (radius) => ({ cx, cy, radius, start: -PI / 2, sweep: 2 * PI });
  const { nuclide, phase } = lensPhase(frc, diary);
  const fraction = phase ? phase.fraction : 0;
  const parts = [lines(frc.arcSvgPath(ring(R), 0, 1), 'faint', 0.3 * s)];
  if (fraction > 0) parts.push(lines(frc.arcSvgPath(ring(R), 0, fraction), 'lit', 0.7 * s));
  let ticks = '';
  glossary.thresholds.slice(1).forEach((threshold) => {
    const f = threshold.fraction % 1;
    const a = frc.arcPoint(ring(R - 2 * s), f);
    const b = frc.arcPoint(ring(R + 2 * s), f);
    ticks += `M${fixed(a.x)} ${fixed(a.y)}L${fixed(b.x)} ${fixed(b.y)}`;
    const g = frc.arcPoint(ring(out), f);
    parts.push(glyph(threshold.state, g.x, g.y, glyphHeight, 'ink'));
    // the word beside its glyph, outward (left of the ring: to the left; else to the right)
    const left = g.x < cx - 1;
    parts.push(caps(threshold.word, g.x + (left ? -4 : 4) * s, g.y + 0.7 * s, 1.9 * s, 'ink', left ? 'end' : 'start'));
  });
  parts.push(lines(ticks, 'ink', 0.3 * s));
  if (phase) {
    const at = frc.arcPoint(ring(R), fraction);
    parts.push(svg('circle', { cx: fixed(at.x), cy: fixed(at.y), r: fixed(0.9 * s), class: 'now-dot' }));
    parts.push(glyph(phase.glyph, cx, cy, 10 * s, 'ink'));
    parts.push(caps(`${phase.name}${'  ·  '}${phase.quarter}${'  ·  '}${nuclide.term}`, cx, height - 0.8 * s, 1.9 * s, 'soft', 'middle'));
  }
  return figure(width, height, parts);
}

/** A cycle read as a wave (the same Delta at the same moment), its start and four thresholds marked with their glyphs. */
function waveFigure(glossary, frame, frc, diary) {
  const { s } = frame;
  const width = frame.width;
  const { level, phase } = lensPhase(frc, diary);
  const cell = fitCell(frc, level, width - 16 * s, 15 * s, 2, 0.25 * s);
  const room = 11.5 * s;
  const height = 2 * cell.reach + 2 * room;
  const axis = cell.reach + room;
  const x0 = (width - cell.width) / 2;
  const parts = [waveInk(frc, cell, x0, axis, phase?.now ?? null, new Set(), s)];
  for (const threshold of glossary.thresholds) {
    const half = threshold.fraction < 0.5 ? 0 : 1;
    const at = frc.arcPoint(cell.halves[half].carrier, (threshold.fraction - half / 2) * 2);
    const x = x0 + at.x;
    const above = at.y < -0.01;
    parts.push(svg('circle', { cx: fixed(x), cy: fixed(axis + at.y), r: fixed(0.7 * s), class: 'th-dot' }));
    const glyphY = above ? axis - cell.reach - 7.2 * s : axis + cell.reach + 3.6 * s;
    const wordY = above ? axis - cell.reach - 1.4 * s : axis + cell.reach + 10.4 * s;
    parts.push(glyph(threshold.state, x, glyphY, 5.4 * s, 'ink'));
    parts.push(caps(threshold.word, x, wordY, 1.9 * s, threshold.word === glossary.thresholds[0].word ? 'faint' : 'ink', 'middle'));
  }
  return figure(width, height, parts);
}

/** How long one state of each of the canvas page's four digits lasts: the digit, its span (EARTH: its duration). */
function octantDigitsFigure(glossary, frame) {
  const { s } = frame;
  const rows = glossary.octant.digits;
  const row = 5.6 * s;
  const parts = [];
  rows.forEach((item, k) => {
    const y = (k + 0.75) * row;
    parts.push(caps(`${WORDS.digit} ${item.digit}`, 2 * s, y, 2 * s, 'soft'));
    parts.push(reading(item.span, 24 * s, y + 0.2 * s, 3 * s, 'value'));
    if (item.earth) parts.push(earthText(item.earth, 62 * s, y + 0.2 * s, 2.6 * s));
  });
  return figure(frame.width, rows.length * row + 0.6 * s, parts);
}

/**
 * The Octant's 64 periods: a row per first digit and a column per second (their one-stroke glyphs and digits at
 * the heads), each cell where that period begins in this diary (its Nuclide, then its Helion with the page at the
 * right; EARTH: the day under them); the period running as the diary begins shaded; empty where the diary does not
 * reach it.
 */
function octantMapFigure(glossary, frame, context) {
  const { s } = frame;
  const width = frame.width;
  const label = 9 * s;
  const head = 10 * s;
  const column = (width - label) / 8;
  const dated = glossary.octant.cells.some((cell) => cell?.earth);
  const row = (dated ? 13.4 : 11) * s;
  const height = head + 8 * row + 0.5 * s;
  const parts = [];
  for (let k = 0; k < 8; k += 1) {
    const x = label + (k + 0.5) * column;
    parts.push(glyph(k, x, 3.4 * s, 5 * s, 'ink', 1));
    parts.push(text(String(k), x, head - 0.9 * s, 1.8 * s, 't-read faint', 'middle'));
    const y = head + (k + 0.5) * row;
    parts.push(glyph(k, 2.4 * s, y, 5 * s, 'ink', 1));
    parts.push(text(String(k), 6.4 * s, y + 0.7 * s, 1.8 * s, 't-read faint'));
  }
  glossary.octant.cells.forEach((cell, k) => {
    if (!cell) return;
    const x0 = label + (k % 8) * column;
    const y0 = head + Math.floor(k / 8) * row;
    if (cell.before) parts.push(svg('rect', { x: fixed(x0), y: fixed(y0), width: fixed(column), height: fixed(row), class: 'sky-cell' }));
    parts.push(reading(cell.place, x0 + 1.2 * s, y0 + 4.6 * s, 2.3 * s, ''));
    parts.push(reading(cell.helion, x0 + 1.2 * s, y0 + 8.4 * s, 2.3 * s, 'value'));
    const page = cell.sheet ? context.pentadPages?.get(`${cell.sheet.nuclide}.${cell.sheet.tetrad}.${cell.sheet.pentad}`) : null;
    if (page) parts.push(text(String(page), x0 + column - 1 * s, y0 + 8.4 * s, 1.8 * s, 't-read soft', 'end'));
    if (cell.earth) parts.push(earthText(cell.earth, x0 + 1.2 * s, y0 + 11.6 * s, 1.7 * s));
  });
  let grid = '';
  for (let k = 0; k <= 8; k += 1) {
    grid += `M${fixed(label + k * column)} ${fixed(head)}V${fixed(head + 8 * row)}`;
    grid += `M${fixed(label)} ${fixed(head + k * row)}H${fixed(width)}`;
  }
  parts.push(lines(grid, 'faint', 0.2 * s));
  return figure(width, height, parts);
}

/* ------------------------------------------------------------------ pages */

const PAGES = Object.freeze({
  calendar: (frc, diary, frame, glossary) => [title(frame, GLOSSARY_TITLES.calendar), ...glossary.calendar.map(paragraph)],
  sequence: (frc, diary, frame, glossary) => [
    title(frame, GLOSSARY_TITLES.sequence),
    h('div', { class: 'gl-figure' }, sequenceFigure(glossary, frame)),
    words('gl-note', glossary.sequence.repeats),
    title(frame, GLOSSARY_TITLES.ladder),
    ladderTable(glossary),
    paragraph(glossary.beyond),
  ],
  names: (frc, diary, frame, glossary) => [title(frame, GLOSSARY_TITLES.names), words('gl-note', glossary.namesSource), namesGrid(glossary)],
  alphabet: (frc, diary, frame, glossary) => [
    title(frame, GLOSSARY_TITLES.alphabet),
    h('div', { class: 'gl-figure' }, digitsFigure(glossary, frame, frc)),
    paragraph(glossary.alphabetText[0]),
    paragraph(glossary.alphabetText[1]),
    h('div', { class: 'gl-figure' }, statesFigure(glossary, frame)),
    paragraph(glossary.alphabetText[2]),
    h('div', { class: 'gl-figure' }, exampleFigure(glossary, frame)),
  ],
  lens: (frc, diary, frame, glossary) => [
    title(frame, GLOSSARY_TITLES.lens),
    h('div', { class: 'gl-figure' }, ringFigure(glossary, frame, frc, diary)),
    paragraph(glossary.lensText[0]),
    h('div', { class: 'gl-figure' }, waveFigure(glossary, frame, frc, diary)),
    paragraph(glossary.lensText[1]),
  ],
  octant: (frc, diary, frame, glossary) =>
    glossary.octant
      ? [title(frame, GLOSSARY_TITLES.octant), ...glossary.octant.text.map(paragraph), octantDigitsFigure(glossary, frame), ...glossary.octant.after.map(paragraph)]
      : [title(frame, GLOSSARY_TITLES.octant)],
  octantMap: (frc, diary, frame, glossary, context) =>
    glossary.octant ? [title(frame, GLOSSARY_TITLES.octantMap), words('gl-note', glossary.octant.mapText.join(' ')), octantMapFigure(glossary, frame, context)] : [title(frame, GLOSSARY_TITLES.octantMap)],
  pages: (frc, diary, frame, glossary) => [title(frame, GLOSSARY_TITLES.pages), ...glossary.pages.flatMap((item) => [subtitle(frame, item.title), paragraph(item.text)])],
});

/**
 * Draw glossary page `part` (0..GLOSSARY_PAGES - 1).
 * @returns {SVGElement[]}
 */
export function glossaryPage(frc, diary, frame, part, context) {
  const glossary = context.glossary;
  const kind = GLOSSARY_PARTS[part];
  if (!glossary || !kind) return [];
  const { s } = frame;
  const caption = words('gl-caption', `${WORDS.glossary}  ·  ${part + 1} / ${GLOSSARY_PARTS.length}`, 2.3 * s);
  // the calendar is prose alone: its type a little larger
  const size = (kind === 'calendar' ? 2.75 : 2.5) * s;
  return [prose(frame.left, frame.top, frame.width, frame.bottom - frame.top, size, [caption, ...PAGES[kind](frc, diary, frame, glossary, context)], 'dp-gl')];
}
