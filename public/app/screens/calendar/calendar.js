/**
 * calendar.js - the CALENDAR screen: a Nuclide (77 Helions, the month) cut into Tetrads (19 Helions, four solar
 * days: the core's solar sync, in four Pentads of 5 5 5 4, its days), as a month is cut into weeks (the owner,
 * 2026-12-09). What it is for: how each Nuclide is quantized by the solar lock, the names that come of it, and
 * the solar phase each Tetrad starts at (calendar-reading.js says how all of it is read).
 *
 *   .cal-head       CALENDAR and what it holds
 *   .cal-body       scrolls when the window cannot hold it (the .more-below fade says so)
 *     .cal-main
 *       .cal-nuclide   the Nuclide: ‹ its term and place, its name (its first Tetrad's start, its last one's end),
 *                      how many Tetrads begin in it, ›; EARTH: when it runs
 *       .cal-strip     the quantization at a glance: the Helions in a row, cut where the Tetrads and their Pentads
 *                      are, those of the Nuclide underlined with a tick at every ζ, the yellow glyph of each
 *                      Tetrad's solar phase over its first Helion, the running one lit
 *       .cal-tetrads   a row per Tetrad with a Helion in the Nuclide (as a month shows its weeks): the yellow
 *                      glyph, "TETRAD 4 819", its name; its four Pentads side by side (two by two on a phone),
 *                      each with its Helions, those of other Nuclides dim; EARTH: when each starts
 *     .cal-delta      the Nuclides of its Delta by name, the one shown marked (a click goes there)
 *
 * INPUT: ‹ › and the shell's arrow keys (`step`) go a Nuclide back or on; a click on a Helion goes to it; a click
 * on a Nuclide of the Delta goes to it. Going is time travel (model/travel.js stepTerm: the finer terms are
 * kept), so every screen follows and the NOW mark comes back; the calendar is always the moment shown.
 *
 * TIME: the reading changes when the moment shown enters another Helion or Nuclide, or the mode changes; it is
 * read again only then. `update` returns the end of the running Blink only because the shell's stamp carries it.
 */
import { Unit } from '../../../lib/fractonica.js';
import { outOfCatalogueText } from '../../model/frame.js';
import { TERMS, stepTerm } from '../../model/travel.js';
import { quinaryInk, quinarySvg, quinaryTop } from '../../drawing/glyphs.js';
import { pentadMark } from '../../drawing/marks.js';
import { QUINARY_BOUNDS } from '../../model/shim-quinary-glyph.js';
import { EARTH_SIGN } from '../../model/earth.js';
import { h, setHidden, setReading, setText, setWords, svg, watchOverflow } from '../../shell/dom.js';
import { WORDS, describeHelion, describeTetrad, readCalendar } from './calendar-reading.js';

/** px per design unit: the glyph of a Tetrad's row, and those over the strip. */
const ROW_U = 3.6;
const STRIP_U = 2.4;
/** The strip, px: gaps between Tetrads and between Pentads, the cells' height, where they stand. */
const STRIP = Object.freeze({ tetradGap: 7, pentadGap: 2, cellHeight: 10, glyphs: 22, below: 9 });

const NUCLIDE_TERM = TERMS.findIndex((term) => term.unit === Unit.NUCLIDE);
const HELION_TERM = TERMS.findIndex((term) => term.unit === Unit.HELION);

const fixed = (n) => +n.toFixed(2);

/** The step buttons' chevrons (the MATH screen's). */
function chevron(delta) {
  return svg('svg', { viewBox: '-4 -4 8 8', 'aria-hidden': 'true' }, svg('path', { d: delta < 0 ? 'M1.4 -2.6L-1.4 0L1.4 2.6' : 'M-1.4 -2.6L1.4 0L-1.4 2.6' }));
}

/**
 * An Earth text, or nothing (PURE mode: hidden and empty). `sign` leads it with the Earth sign; a Helion's start
 * goes without, as a SEQUENCE row's does (its Pentad's head above it carries the sign).
 */
function setEarth(element, text, sign = true) {
  setHidden(element, !text);
  const key = text ? `${sign ? EARTH_SIGN : ''}${text}` : '';
  if (element.dataset.text === key) return;
  element.dataset.text = key;
  element.replaceChildren();
  if (!text) return;
  if (sign) element.append(h('span', { class: 'sign', 'aria-hidden': 'true', text: EARTH_SIGN }));
  element.append(text);
}

/** @type {import('../contract.js').ScreenModule} */
export const screen = {
  id: 'calendar',
  mount(host, app) {
    const { store, frc, cat } = app;
    const blinkLevel = frc.unitLevel(Unit.BLINK);
    const outside = outOfCatalogueText(frc, cat);

    // --- the head -----------------------------------------------------------------
    const title = h('div', { class: 'caps title' });
    const sub = h('div', { class: 'caps sub' });
    setWords(title, WORDS.title);

    // --- the Nuclide --------------------------------------------------------------
    const stepButton = (delta) =>
      h('button', { type: 'button', class: 'cal-step', dataset: { step: String(delta) }, 'aria-label': delta < 0 ? 'The Nuclide before' : 'The Nuclide after', onclick: () => travel(NUCLIDE_TERM, delta) }, chevron(delta));
    const nTerm = h('div', { class: 'cal-n-term' });
    const nName = h('h2', { class: 'cal-n-name' });
    const nNote = h('div', { class: 'caps cal-n-note' });
    const nEarth = h('div', { class: 'earth cal-n-earth', hidden: true });
    const nuclideBlock = h('div', { class: 'cal-nuclide' }, stepButton(-1), h('div', { class: 'cal-n-text', 'aria-live': 'polite' }, nTerm, nName, nNote, nEarth), stepButton(1));

    // --- the strip, the Tetrads, the Delta ----------------------------------------
    const strip = svg('svg', { class: 'cal-strip', 'aria-hidden': 'true' });
    const stripBox = h('div', { class: 'cal-strip-box' }, strip);
    const tetradList = h('div', { class: 'cal-tetrads', role: 'list', 'aria-label': 'Tetrads' });
    const deltaHead = h('div', { class: 'caps cal-d-head' });
    const deltaList = h('div', { class: 'cal-d-list', role: 'list' });
    const deltaBlock = h('aside', { class: 'cal-delta', 'aria-label': 'Nuclides of the Delta' }, deltaHead, deltaList);

    const main = h('div', { class: 'cal-main' }, nuclideBlock, stripBox, tetradList);
    const body = h('div', { class: 'cal-body' }, main, deltaBlock);
    const root = h('section', { class: 'calendar-screen', 'aria-label': 'Calendar' }, h('header', { class: 'cal-head' }, title, sub), body);
    host.append(root);
    const overflow = watchOverflow(body);

    // --- going somewhere (time travel) ---------------------------------------------
    /** The moment shown, held inside the catalogue (stepTerm reads it there). */
    function shownMoment() {
      const t = store.time();
      return t < cat.first ? cat.first : t >= cat.last ? cat.last - 1n : t;
    }

    function travel(term, delta) {
      if (delta === 0) return;
      store.setCursor(stepTerm(frc, cat, shownMoment(), term, delta));
    }

    /** Go to the Helion with global index `cycle`, keeping the finer terms. */
    function goToHelion(cycle) {
      const here = cat.cycleAt(shownMoment(), frc.unitLevel(Unit.HELION)).cycle;
      travel(HELION_TERM, Number(cycle - here));
    }

    /** Go to the Nuclide with global index `cycle`. */
    function goToNuclide(cycle) {
      const here = cat.cycleAt(shownMoment(), frc.unitLevel(Unit.NUCLIDE)).cycle;
      travel(NUCLIDE_TERM, Number(cycle - here));
    }

    tetradList.addEventListener('click', (event) => {
      const cell = event.target instanceof Element ? event.target.closest('.cal-h') : null;
      if (cell) goToHelion(BigInt(cell.dataset.cycle));
    });
    deltaList.addEventListener('click', (event) => {
      const row = event.target instanceof Element ? event.target.closest('.cal-nuc') : null;
      if (row) goToNuclide(BigInt(row.dataset.cycle));
    });

    // --- drawing ---------------------------------------------------------------------
    /** @type {import('./calendar-reading.js').CalendarReading | null} */
    let reading = null;
    let readKey = '';
    let earth = false;

    function drawHead() {
      setWords(sub, reading.subtitle);
      const { nuclide, delta } = reading;
      setReading(nTerm, `${nuclide.term}  ·  ${delta.term}`);
      nTerm.setAttribute('aria-label', `${nuclide.term}, ${nuclide.place} in ${delta.term}`);
      setText(nName, nuclide.name);
      nuclideBlock.classList.toggle('running', nuclide.running);
      setWords(nNote, reading.note);
      setEarth(nEarth, earth ? nuclide.earth : null);
    }

    function drawTetrads() {
      tetradList.replaceChildren(
        ...reading.tetrads.map((tetrad) => {
          const glyph = tetrad.phase === null ? h('div', { class: 'cal-t-glyph' }) : h('div', { class: 'cal-t-glyph', dataset: { state: String(tetrad.phase) } }, quinarySvg(tetrad.phase, { u: ROW_U }));
          glyph.querySelector('svg')?.classList.add('sol');
          const number = h('div', { class: 'caps cal-t-number' });
          setWords(number, [`${WORDS.tetrad} ${tetrad.number}`, tetrad.phase === null ? '' : `${WORDS.solar} ${tetrad.phase} ${WORDS.of} ${reading.states}`, tetrad.owned ? '' : `${WORDS.from} ${tetrad.from}`].filter(Boolean).join('  ·  '));
          const name = h('div', { class: 'caps cal-t-name' });
          setWords(name, tetrad.name);
          const tEarth = h('div', { class: 'earth cal-t-earth' });
          setEarth(tEarth, tetrad.earth);
          const days = tetrad.pentads.map((pentad) => {
            const pEarth = h('span', { class: 'earth cal-p-earth' });
            setEarth(pEarth, pentad.earth);
            // the Pentad's drawn mark (NOW's): a pentagon with its numeral, a square for the Hypopentad
            const mark = pentadMark(frc);
            mark.update({ index: pentad.index, helion: pentad.lit, helions: pentad.count }, pentad.numeral);
            const pName = h('span', { class: 'caps cal-p-name' });
            setWords(pName, pentad.name);
            const head = h('div', { class: 'cal-p-head' }, h('span', { class: 'cal-p-mark' }, mark.element), pName, pEarth);
            const cells = pentad.helions.map((helion) => {
              const classes = ['cal-h', helion.inside ? 'inside' : 'outside', helion.running && 'running', helion.closing && 'closing', helion.opensZeta && 'opens-zeta'].filter(Boolean).join(' ');
              const hName = h('span', { class: 'caps h-name' });
              setWords(hName, helion.name);
              const hEarth = h('span', { class: 'earth h-earth' });
              setEarth(hEarth, helion.earth, false);
              const term = h('span', { class: 'h-term' });
              setReading(term, helion.term);
              return h('button', { type: 'button', class: classes, dataset: { cycle: String(helion.cycle), number: String(helion.number) }, 'aria-label': describeHelion(helion, earth), 'aria-current': helion.running ? 'time' : null }, term, hName, hEarth);
            });
            return h('div', { class: 'cal-pentad', dataset: { index: String(pentad.index) } }, head, ...cells);
          });
          return h(
            'article',
            { class: `cal-tetrad ${tetrad.owned ? 'owned' : 'carried'}`, role: 'listitem', dataset: { sync: String(tetrad.sync) }, 'aria-label': describeTetrad(reading, tetrad, earth) },
            h('div', { class: 'cal-t-head' }, glyph, h('div', { class: 'cal-t-words' }, number, name), tEarth),
            h('div', { class: 'cal-t-days' }, ...days),
          );
        }),
      );
    }

    function drawDelta() {
      const { delta } = reading;
      setWords(deltaHead, `${delta.term}  ·  ${frc.formatUnitName(Unit.NUCLIDE, true)}`);
      deltaList.replaceChildren(
        ...delta.nuclides.map((nuclide) => {
          const term = h('span', { class: 'n-term' });
          setReading(term, nuclide.term);
          const name = h('span', { class: 'caps n-name' });
          setWords(name, nuclide.name);
          const nEarthLine = h('span', { class: 'earth n-earth' });
          setEarth(nEarthLine, nuclide.earth);
          const classes = ['cal-nuc', nuclide.current && 'current', nuclide.running && 'running'].filter(Boolean).join(' ');
          return h('button', { type: 'button', class: classes, role: 'listitem', dataset: { cycle: String(nuclide.cycle) }, 'aria-current': nuclide.current ? 'true' : null, 'aria-label': [nuclide.term, nuclide.name, earth && nuclide.earth ? `Earth ${nuclide.earth}` : ''].filter(Boolean).join(', ') }, term, name, nEarthLine);
        }),
      );
    }

    /** The strip laid out for the width its box has now. */
    let stripWidth = 0;
    function drawStrip() {
      const width = Math.floor(stripBox.clientWidth);
      stripWidth = width;
      strip.replaceChildren();
      if (!reading || width <= 0) return;
      const { tetradGap, pentadGap, cellHeight, glyphs, below } = STRIP;
      const cells = reading.tetrads.reduce((sum, tetrad) => sum + tetrad.pentads.reduce((n, pentad) => n + pentad.helions.length, 0), 0);
      const pentadGaps = reading.tetrads.reduce((sum, tetrad) => sum + Math.max(0, tetrad.pentads.length - 1), 0);
      const room = width - Math.max(0, reading.tetrads.length - 1) * tetradGap - pentadGaps * pentadGap;
      const cell = Math.max(1, room / Math.max(1, cells));
      const height = glyphs + cellHeight + below;
      strip.setAttribute('viewBox', `0 0 ${width} ${height}`);
      strip.setAttribute('width', String(width));
      strip.setAttribute('height', String(height));
      const top = glyphs;
      let x = 0;
      let insideFrom = null;
      let insideTo = null;
      reading.tetrads.forEach((tetrad, t) => {
        if (t > 0) x += tetradGap;
        if (tetrad.phase !== null) {
          const glyph = svg('g', { class: 'glyphs sol cal-s-glyph' }, ...quinaryInk(tetrad.phase, { u: STRIP_U, x: fixed(x - QUINARY_BOUNDS.minX * STRIP_U), y: fixed(quinaryTop(glyphs / 2 - 1, STRIP_U)) }));
          strip.append(glyph);
        }
        tetrad.pentads.forEach((pentad, p) => {
          if (p > 0) x += pentadGap;
          for (const helion of pentad.helions) {
            const classes = ['cal-s-cell', helion.inside ? 'inside' : 'outside', helion.running && 'running', helion.closing && 'closing'].filter(Boolean).join(' ');
            strip.append(svg('rect', { class: classes, x: fixed(x + 0.25), y: top, width: fixed(Math.max(0.5, cell - 0.5)), height: cellHeight }));
            if (helion.inside) {
              insideFrom ??= x;
              insideTo = x + cell;
              if (helion.opensZeta) strip.append(svg('path', { class: 'cal-s-zeta', d: `M${fixed(x + 0.5)} ${top + cellHeight + 2}v${below - 3}` }));
            }
            x += cell;
          }
        });
      });
      if (insideFrom !== null) strip.append(svg('path', { class: 'cal-s-nuclide', d: `M${fixed(insideFrom)} ${top + cellHeight + 2.5}H${fixed(insideTo)}` }));
    }

    const resize = new ResizeObserver(() => {
      if (Math.floor(stripBox.clientWidth) !== stripWidth) drawStrip();
    });
    resize.observe(stripBox);

    function draw(frame) {
      reading = readCalendar(frame, earth ? 'earth' : 'pure', outside);
      drawHead();
      drawTetrads();
      drawDelta();
      drawStrip();
    }

    return {
      update(frame, changed) {
        earth = store.state.mode === 'earth';
        const nuclideLevel = frc.unitLevel(Unit.NUCLIDE);
        const helionLevel = frc.unitLevel(Unit.HELION);
        const key = frame.inCatalogue ? `${frame.cycle(nuclideLevel).cycle}:${frame.cycle(helionLevel).cycle}` : `out:${frame.t < cat.first ? 'before' : 'after'}`;
        if (key !== readKey || changed?.has('mode') || !reading) {
          readKey = key;
          draw(frame);
        }
        overflow.check();
        return { next: frame.inCatalogue ? frame.cycle(blinkLevel).end : null };
      },
      step(delta) {
        travel(NUCLIDE_TERM, delta < 0 ? -1 : 1);
        return true;
      },
      unmount() {
        resize.disconnect();
        overflow.destroy();
        root.remove();
      },
    };
  },
};
