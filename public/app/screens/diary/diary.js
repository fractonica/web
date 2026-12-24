/**
 * diary.js - the DIARY screen: a paper diary of one Delta (13 Nuclides), previewed and exported as a PDF ready to
 * print (the owner, 2026-12-14). What it prints is diary-reading.js (the CALENDAR's reading of the Delta), how the
 * pages look diary-pages.js, how they lie on the paper diary-imposition.js.
 *
 *   .di-head      DIARY and what the diary holds
 *   .di-body      scrolls (the .more-below fade says so)
 *     .di-side      the Delta (‹ › go a Delta back or on: time travel, as the CALENDAR goes a Nuclide), the
 *                   page size, the order (pages / cut and stack / signatures), sheets per stack or signature,
 *                   the printer (one side at a time or two-sided), the second batch's order and which way the
 *                   backs turn, the size of the headers, the Helions' glyph, edge tabs; EXPORT (two batches, or
 *                   one PDF) and how to print it
 *     .di-preview   the jumps (cover, index, glossary, every Nuclide) and the pages: as the book opens (spreads) in the
 *                   PAGES order, else as the sheets are printed (each side, the backs turned when asked)
 *
 * PREVIEW: every page is a box of its paper's shape; its drawing is made when the box comes near the view
 * (an IntersectionObserver), and made again only when something it shows changes.
 *
 * EXPORT: the browser's print (Save as PDF): `#diary-print`, outside the app, holds one box per side of paper at
 * its size in millimetres with its pages in place, an `@page` rule of that size and no margin is added to
 * diary.css's sheet, and print CSS shows only that box. Built on EXPORT PDF, or by `beforeprint` when the print
 * is asked from the browser while the DIARY is shown; taken away by `afterprint`. EXPORT prints once the box's
 * Earths have loaded (`earthsLoaded`). PRINTER: one side at a time (the default) exports two batches, the fronts
 * and then the backs (the last sheet first, as a stack printed face down goes back in, or the first; upright or
 * turned), each its own PDF named for it; two-sided, one PDF of every side. Two pages on a sheet: a dashed line
 * where it is cut or folded. In the PDF the index rows and the edge tabs link to the Nuclides' sheets.
 *
 * STATE: the paper settings are the screen's own, remembered in localStorage (`fractonica.diary`); the Delta is
 * the one that holds the moment shown.
 */
import { Unit } from '../../../lib/fractonica.js';
import { TERMS, stepTerm } from '../../model/travel.js';
import { EARTH_SIGN } from '../../model/earth.js';
import { h, setHidden, setReading, setText, setWords, svg, watchOverflow } from '../../shell/dom.js';
import { WORDS, diaryPages, notesPages, readDiary } from './diary-reading.js';
import { DEFAULT_GROUP, DEFAULT_SIZE, GROUPS, ORDERS, PAPER_SIZES, impose, paperOf } from './diary-imposition.js';
import { drawPage } from './diary-pages.js';
import { DEFAULT_HEADERS, HEADER_SCALES } from './diary-ink.js';
import { readGlossary } from './diary-glossary.js';

const DELTA_TERM = TERMS.findIndex((term) => term.unit === Unit.DELTA);
const STORAGE_KEY = 'fractonica.diary';
const ORDER_WORDS = Object.freeze({ pages: 'pages', stack: 'cut & stack', fold: 'signatures' });
const GLYPH_WORDS = Object.freeze({ solar: 'solar phase', phase: 'nuclide phase' });
/**
 * The printer: one side at a time (the owner, 2026-12-15: "make pdf in 2 batches - so I could print first one,
 * then insert those pages and print on the other side second batch"), the default; or both sides at once.
 */
const PRINTERS = Object.freeze(['one', 'two']);
const PRINTER_WORDS = Object.freeze({ one: 'one side at a time', two: 'two-sided' });
/** The second batch: the backs in the order the printed stack is fed back (a stack out face down: the last on top). */
const BACK_ORDERS = Object.freeze(['reversed', 'same']);
const BACK_ORDER_WORDS = Object.freeze({ reversed: 'last sheet first', same: 'first sheet first' });
/** What EXPORT prints: every side, or one batch of them. */
const BATCH_WORDS = Object.freeze({ all: 'export pdf', fronts: 'export fronts  ·  1 / 2', backs: 'export backs  ·  2 / 2' });

/** The paper settings, as remembered (anything unknown falls back to the default). */
function loadSettings() {
  let stored = {};
  try {
    stored = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? '{}') ?? {};
  } catch {
    stored = {};
  }
  const order = ORDERS.includes(stored.order) ? stored.order : 'pages';
  return {
    size: stored.size in PAPER_SIZES ? stored.size : DEFAULT_SIZE,
    order,
    group: GROUPS[order].includes(stored.group) ? stored.group : DEFAULT_GROUP[order],
    turn: stored.turn === true,
    printer: PRINTERS.includes(stored.printer) ? stored.printer : 'one',
    backs: BACK_ORDERS.includes(stored.backs) ? stored.backs : 'reversed',
    glyph: stored.glyph === 'phase' ? 'phase' : 'solar',
    tabs: stored.tabs !== false,
    headers: stored.headers in HEADER_SCALES ? stored.headers : DEFAULT_HEADERS,
  };
}

function saveSettings(settings) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // private mode: the settings live as long as the page
  }
}

/** The step buttons' chevrons (the CALENDAR's). */
function chevron(delta) {
  return svg('svg', { viewBox: '-4 -4 8 8', 'aria-hidden': 'true' }, svg('path', { d: delta < 0 ? 'M1.4 -2.6L-1.4 0L1.4 2.6' : 'M-1.4 -2.6L1.4 0L-1.4 2.6' }));
}

/** "SHEET 3 · FRONT" and such (engraved words). */
const sheetWords = (order, side) => {
  const group = order === 'stack' ? 'stack' : 'signature';
  return `${group} ${side.group + 1}  ·  sheet ${side.sheet + 1}  ·  ${side.side}`;
};

/** How to print it, line by line, for the settings (pure-safe: no Earth unit, no per cent). */
function howTo(settings, paper) {
  const { order, turn, printer, backs } = settings;
  const sheet = order === 'pages' ? paper.label : paper.sheetLabel;
  const save = `save as pdf: margins none, actual size`;
  const print =
    printer === 'one'
      ? [
          `export the fronts, ${save}; print them on ${sheet}, one side`,
          `put the printed stack back in the tray as it came out, its blank side to be printed`,
          `export the backs and print them on it`,
          `try one sheet first: the first front, then its back (${backs === 'reversed' ? 'the last page of the backs' : 'the first page of the backs'})`,
          `a back upside down: choose turned  ·  the sheets out of order: the other order`,
        ]
      : [save, order === 'pages' ? `print on ${sheet}, two-sided, flip on the long edge` : `print on ${sheet}, two-sided, flip on the ${turn ? 'long' : 'short'} edge`];
  if (order === 'pages') return [...print, `in the pdf the index and the tabs link to every nuclide`];
  if (order === 'stack') return [...print, `cut each stack down the middle, on the dashed line`, `lay its left half on its right half`, `the stacks in print order, the first on top`];
  return [...print, `fold the sheets of each signature in half together, the first outside`, `the signatures in print order: sew or glue them`];
}

/** @type {import('../contract.js').ScreenModule} */
export const screen = {
  id: 'diary',
  mount(host, app) {
    const { store, frc, cat } = app;
    const settings = loadSettings();

    // --- the head -----------------------------------------------------------------
    const title = h('div', { class: 'caps title' });
    const sub = h('div', { class: 'caps sub' });
    setWords(title, WORDS.title);

    // --- the Delta ------------------------------------------------------------------
    const stepButton = (delta) =>
      h('button', { type: 'button', class: 'cal-step', dataset: { step: String(delta) }, 'aria-label': delta < 0 ? 'The Delta before' : 'The Delta after', onclick: () => travel(delta) }, chevron(delta));
    const dTerm = h('div', { class: 'di-d-term' });
    const dName = h('h2', { class: 'di-d-name' });
    const dDate = h('div', { class: 'di-d-date' });
    const dEarth = h('div', { class: 'earth di-d-earth', hidden: true });
    const deltaBlock = h('div', { class: 'di-delta' }, stepButton(-1), h('div', { class: 'di-d-text', 'aria-live': 'polite' }, dTerm, dName, dDate, dEarth), stepButton(1));

    // --- the settings -----------------------------------------------------------------
    /** A row of choices; `words` maps each value to its engraved words. */
    function choices(name, values, words, get, set) {
      const buttons = values.map((value) => {
        const button = h('button', { type: 'button', class: 'caps gl-choice', dataset: { [name]: String(value) }, onclick: () => set(value) });
        setWords(button, words(value));
        return button;
      });
      const row = h('div', { class: 'di-choices' }, ...buttons);
      return {
        row,
        update() {
          for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset[name] === String(get())));
        },
      };
    }
    function group(label, control) {
      const head = h('div', { class: 'caps di-label' });
      setWords(head, label);
      return h('div', { class: 'di-group' }, head, control.row);
    }
    const change = (patch) => {
      Object.assign(settings, patch);
      saveSettings(settings);
      rebuild();
    };
    const sizeChoice = choices('size', Object.keys(PAPER_SIZES), (key) => PAPER_SIZES[key].label, () => settings.size, (size) => change({ size }));
    const orderChoice = choices('order', ORDERS, (order) => ORDER_WORDS[order], () => settings.order, (order) => change({ order, group: DEFAULT_GROUP[order] }));
    const groupChoices = Object.fromEntries(
      ORDERS.filter((order) => order !== 'pages').map((order) => [order, choices('group', GROUPS[order], (value) => (value === 0 ? 'all' : String(value)), () => settings.group, (value) => change({ group: value }))]),
    );
    const turnChoice = choices('turn', [false, true], (turn) => (turn ? 'long edge' : 'short edge'), () => settings.turn, (turn) => change({ turn }));
    const printerChoice = choices('printer', PRINTERS, (printer) => PRINTER_WORDS[printer], () => settings.printer, (printer) => change({ printer }));
    const backsChoice = choices('backs', BACK_ORDERS, (backs) => BACK_ORDER_WORDS[backs], () => settings.backs, (backs) => change({ backs }));
    // one side at a time the backs are turned or not as the stack goes back in, in every order (the same setting)
    const feedChoice = choices('feed', [false, true], (turn) => (turn ? 'turned' : 'upright'), () => settings.turn, (turn) => change({ turn }));
    const glyphChoice = choices('glyph', ['solar', 'phase'], (glyph) => GLYPH_WORDS[glyph], () => settings.glyph, (glyph) => change({ glyph }));
    const tabsChoice = choices('tabs', [true, false], (tabs) => (tabs ? 'edge tabs' : 'none'), () => settings.tabs, (tabs) => change({ tabs }));
    const headersChoice = choices('headers', Object.keys(HEADER_SCALES), (key) => key, () => settings.headers, (headers) => change({ headers }));
    const stackGroup = group('sheets per stack', groupChoices.stack);
    const foldGroup = group('sheets per signature', groupChoices.fold);
    const turnGroup = group('backs turn on the', turnChoice);
    const backsGroup = group('second batch', backsChoice);
    const feedGroup = group('backs', feedChoice);

    const summary = h('div', { class: 'caps di-summary' });
    const exportButtons = Object.fromEntries(
      Object.keys(BATCH_WORDS).map((batch) => {
        const button = h('button', { type: 'button', class: 'caps gl-choice di-export', dataset: { batch }, onclick: () => exportPdf(batch) });
        setWords(button, BATCH_WORDS[batch]);
        return [batch, button];
      }),
    );
    const how = h('ol', { class: 'di-how' });
    const side = h(
      'div',
      { class: 'di-side' },
      deltaBlock,
      group('page', sizeChoice),
      group('order', orderChoice),
      stackGroup,
      foldGroup,
      group('printer', printerChoice),
      turnGroup,
      backsGroup,
      feedGroup,
      group('headers', headersChoice),
      group('helion glyph', glyphChoice),
      group('tabs', tabsChoice),
      summary,
      ...Object.values(exportButtons),
      how,
    );

    // --- the preview --------------------------------------------------------------------
    const jumps = h('nav', { class: 'di-jumps', 'aria-label': 'Go to a page of the preview' });
    const leaves = h('div', { class: 'di-leaves' });
    const preview = h('section', { class: 'di-preview', 'aria-label': 'Preview' }, jumps, leaves);

    const body = h('div', { class: 'di-body' }, side, preview);
    const root = h('section', { class: 'diary-screen', 'aria-label': 'Diary' }, h('header', { class: 'di-head' }, title, sub), body);
    host.append(root);
    const overflow = watchOverflow(body);

    // --- going to another Delta (time travel) ------------------------------------------
    function travel(delta) {
      const t = store.time();
      const at = t < cat.first ? cat.first : t >= cat.last ? cat.last - 1n : t;
      store.setCursor(stepTerm(frc, cat, at, DELTA_TERM, delta));
    }

    // --- the diary and its pages ----------------------------------------------------------
    /** @type {import('./diary-reading.js').Diary | null} */
    let diary = null;
    let readKey = '';
    let earth = false;
    /** The pages in reading order (notes pages added to fill the last sheet), and where each section starts. */
    let book = { pages: [], nuclidePages: [], glossaryPage: 0, pentadPages: new Map(), sides: [], padded: 0, sheets: 0 };
    /** The glossary's reading, kept while the diary and the settings its words follow (glyph, tabs) stay. */
    let glossary = { key: '', words: null };
    function glossaryWords() {
      const key = `${readKey}:${settings.glyph}:${settings.tabs}`;
      if (glossary.key !== key) glossary = { key, words: readGlossary(frc, cat, diary, earth ? 'earth' : 'pure', settings) };
      return glossary.words;
    }

    function layOut() {
      const { pages, nuclidePages, glossaryPage } = diaryPages(diary);
      // two pages up, the last sheet is filled with notes pages (impose pads to a whole sheet)
      const padded = impose(pages.length, settings.order, settings.group).padded;
      const all = [...pages, ...notesPages(pages.length, padded, pages[pages.length - 1]?.nuclide ?? -1)];
      const pentadPages = new Map();
      for (const page of all) if (page.kind === 'pentad') pentadPages.set(`${page.nuclide}.${page.tetrad}.${page.pentad}`, page.number);
      const imposed = impose(all.length, settings.order, settings.group);
      book = { pages: all, nuclidePages, glossaryPage, pentadPages, sides: imposed.sides, padded: imposed.padded, sheets: imposed.sheets };
    }

    function drawContext() {
      return {
        size: paperOf(settings.size, settings.order).page,
        glyph: settings.glyph,
        tabs: settings.tabs,
        headers: HEADER_SCALES[settings.headers],
        glossary: glossaryWords(),
        nuclidePages: book.nuclidePages,
        pentadPages: book.pentadPages,
      };
    }

    function writeHead() {
      const { counts, delta } = diary;
      setWords(sub, [`${frc.formatCount(counts.nuclides)} ${WORDS.nuclides}`, `${frc.formatCount(counts.tetrads)} ${WORDS.tetrads}`, `${frc.formatCount(counts.pentads)} ${WORDS.pentads}`, `${frc.formatCount(book.pages.length)} ${WORDS.pages}`].join('  ·  '));
      setReading(dTerm, delta.term);
      dTerm.setAttribute('aria-label', `${delta.term}, ${delta.place}`);
      setText(dName, delta.name);
      setReading(dDate, delta.date);
      setHidden(dEarth, !(earth && diary.earth));
      setText(dEarth, earth && diary.earth ? `${EARTH_SIGN} ${diary.earth}` : '');
    }

    function writeSettings() {
      for (const control of [sizeChoice, orderChoice, groupChoices.stack, groupChoices.fold, printerChoice, turnChoice, backsChoice, feedChoice, headersChoice, glyphChoice, tabsChoice]) control.update();
      const one = settings.printer === 'one';
      setHidden(stackGroup, settings.order !== 'stack');
      setHidden(foldGroup, settings.order !== 'fold');
      setHidden(turnGroup, one || settings.order === 'pages');
      setHidden(backsGroup, !one);
      setHidden(feedGroup, !one);
      setHidden(exportButtons.all, one);
      setHidden(exportButtons.fronts, !one);
      setHidden(exportButtons.backs, !one);
      const paper = PAPER_SIZES[settings.size];
      const words = [`${frc.formatCount(book.pages.length)} ${WORDS.pages}`];
      if (settings.order === 'pages') words.push(paper.label);
      else words.push(`${frc.formatCount(book.sheets)} sheets of ${paper.sheetLabel}`, `${paper.label} on ${paper.sheetLabel}`);
      if (one) words.push(`2 batches of ${frc.formatCount(book.sides.length / 2)} sides`);
      setWords(summary, words.join('  ·  '));
      how.replaceChildren(
        ...howTo(settings, paper).map((line) => {
          const item = h('li', { class: 'caps' });
          setWords(item, line);
          return item;
        }),
      );
    }

    // the jumps: the cover, the index, every Nuclide's sheet
    function writeJumps() {
      const targets = [
        { words: 'cover', page: 1 },
        { words: WORDS.index, page: 2 },
        { words: WORDS.glossary, page: book.glossaryPage },
        ...diary.nuclides.map((nuclide, n) => ({ words: nuclide.term, page: book.nuclidePages[n], name: nuclide.name })),
      ];
      jumps.replaceChildren(
        ...targets.map((target) => {
          const button = h('button', { type: 'button', class: 'caps gl-choice di-jump', dataset: { page: String(target.page) }, 'aria-label': target.name ? `${target.words}, ${target.name}` : null, onclick: () => showPage(target.page) });
          setWords(button, target.words);
          return button;
        }),
      );
    }

    /** Scroll the preview to the leaf that holds page `number`: at once (a smooth scroll would draw every page it passes). */
    function showPage(number) {
      const slot = leaves.querySelector(`.di-page[data-page="${number}"]`);
      slot?.closest('.di-leaf')?.scrollIntoView({ block: 'start' });
    }

    // --- the preview's leaves: a spread or a side of a sheet each ---------------------------
    const drawn = new WeakSet();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting || drawn.has(entry.target)) continue;
          drawn.add(entry.target);
          fillLeaf(entry.target);
        }
      },
      { root: body, rootMargin: '900px 0px' },
    );

    /** A page's box (empty: a slot past the last page, or the space before the cover). */
    function pageBox(number, size) {
      const box = h('div', { class: number ? 'di-page' : 'di-page empty', dataset: number ? { page: String(number) } : {} });
      box.style.aspectRatio = `${size[0]} / ${size[1]}`;
      return box;
    }

    function fillLeaf(leaf) {
      const context = drawContext();
      for (const box of leaf.querySelectorAll('.di-page[data-page]')) {
        const page = book.pages[Number(box.dataset.page) - 1];
        if (!page) continue;
        const { element, links } = drawPage(frc, diary, page, context);
        box.replaceChildren(element);
        for (const link of links) {
          const target = h('button', { type: 'button', class: 'di-link', 'aria-label': `Go to page ${link.page}`, onclick: () => showPage(link.page) });
          Object.assign(target.style, { left: `${(100 * link.x) / context.size[0]}%`, top: `${(100 * link.y) / context.size[1]}%`, width: `${(100 * link.w) / context.size[0]}%`, height: `${(100 * link.h) / context.size[1]}%` });
          box.append(target);
        }
      }
    }

    function writeLeaves() {
      observer.disconnect();
      const size = paperOf(settings.size, settings.order).page;
      const items = [];
      if (settings.order === 'pages') {
        // as the book opens: the cover alone on the right, then a left and a right page each
        const count = book.pages.length;
        for (let left = 0; left <= count; left += 2) {
          const pair = [left >= 1 ? left : 0, left + 1 <= count ? left + 1 : 0];
          const label = pair.filter(Boolean).join(' – ');
          items.push(leaf(pair, size, label, false));
        }
      } else {
        for (const side of book.sides) items.push(leaf(side.slots.map((slot) => (slot === null ? 0 : slot + 1)), size, sheetWords(settings.order, side), turned(side), side.side));
      }
      leaves.dataset.order = settings.order;
      leaves.replaceChildren(...items);
      for (const item of items) observer.observe(item);
    }

    /**
     * A back printed turned half a turn: two pages up when the sheet is flipped on its long edge (two-sided), or,
     * one side at a time, as the stack goes back in (any order). A page a side two-sided is never turned (a book's
     * flip).
     */
    function turned(side) {
      return side.side === 'back' && settings.turn && (settings.printer === 'one' || settings.order !== 'pages');
    }

    function leaf(numbers, size, label, turned, face = '') {
      const caption = h('div', { class: 'caps di-leaf-label' });
      setWords(caption, label);
      return h('div', { class: ['di-leaf', turned && 'turned', face].filter(Boolean).join(' ') }, h('div', { class: 'di-pair' }, ...numbers.map((number) => pageBox(number, size))), caption);
    }

    function rebuild() {
      if (!diary) return;
      layOut();
      writeHead();
      writeSettings();
      writeJumps();
      writeLeaves();
      overflow.check();
    }

    // --- export ------------------------------------------------------------------------------
    let printing = null;

    function diarySheet() {
      return [...document.styleSheets].find((sheet) => (sheet.href ?? '').endsWith('styles/diary.css')) ?? null;
    }

    /**
     * The sides a print holds: every one (`all`, and a print the browser asks for), or one batch, the fronts or the
     * backs, the backs last sheet first when the stack goes back in that way.
     */
    function sidesOf(batch) {
      if (batch === 'all') return book.sides;
      const sides = book.sides.filter((side) => side.side === (batch === 'fronts' ? 'front' : 'back'));
      return batch === 'backs' && settings.backs === 'reversed' ? sides.reverse() : sides;
    }

    /** The PDF's name, as Save as PDF takes it from the title: "Fractonica diary δ#2 · fronts 1 of 2". */
    function printName(batch) {
      const part = batch === 'fronts' ? '  ·  fronts 1 of 2' : batch === 'backs' ? '  ·  backs 2 of 2' : '';
      return `Fractonica ${WORDS.title.toLowerCase()} ${diary.delta.term}${part}`.replace(/\s+/g, ' ');
    }

    /** Lay the sides of a print out at their size, in a box outside the app, and size the printed page. */
    function preparePrint(batch = 'all') {
      if (printing && printing.batch !== batch) endPrint();
      if (printing || !diary) return;
      const paper = paperOf(settings.size, settings.order);
      const context = drawContext();
      const mm = (n) => `${+n.toFixed(3)}mm`;
      const container = h('div', { id: 'diary-print', 'aria-hidden': 'true' });
      // the side of paper's size, for print CSS to fit it to the page it gets (diary.css: --fit)
      container.style.setProperty('--side-w', mm(paper.side[0]));
      container.style.setProperty('--side-h', mm(paper.side[1]));
      for (const side of sidesOf(batch)) {
        const sheet = h('div', { class: 'dp-side', dataset: { side: side.side, sheet: String(side.sheet) } });
        const fit = h('div', { class: 'dp-fit' });
        const inner = h('div', { class: turned(side) ? 'dp-inner turned' : 'dp-inner' });
        side.slots.forEach((slot, k) => {
          if (slot === null) return;
          const page = book.pages[slot];
          const box = h('div', { class: 'dp-page', id: `dp-page-${page.number}` });
          Object.assign(box.style, { left: mm(k * paper.page[0]), width: mm(paper.page[0]), height: mm(paper.page[1]) });
          const { element, links } = drawPage(frc, diary, page, context);
          box.append(element);
          for (const link of links) {
            const anchor = h('a', { class: 'dp-link', href: `#dp-page-${link.page}` });
            Object.assign(anchor.style, { left: mm(link.x), top: mm(link.y), width: mm(link.w), height: mm(link.h) });
            box.append(anchor);
          }
          inner.append(box);
        });
        // two pages on a sheet: the dashed line it is cut or folded on, as the preview draws it
        if (paper.up === 2) {
          const cut = h('div', { class: 'dp-cut' });
          cut.style.left = mm(paper.page[0]);
          inner.append(cut);
        }
        fit.append(inner);
        sheet.append(fit);
        container.append(sheet);
      }
      document.body.append(container);
      document.body.classList.add('diary-printing');
      const sheet = diarySheet();
      let rule = -1;
      if (sheet) rule = sheet.insertRule(`@page { size: ${mm(paper.side[0])} ${mm(paper.side[1])}; margin: 0; }`, sheet.cssRules.length);
      printing = { container, sheet, rule, batch, title: null };
    }

    function endPrint() {
      if (!printing) return;
      printing.container.remove();
      document.body.classList.remove('diary-printing');
      if (printing.title !== null) document.title = printing.title;
      if (printing.sheet && printing.rule >= 0) {
        try {
          printing.sheet.deleteRule(printing.rule);
        } catch {
          // the sheet changed under us: nothing to take away
        }
      }
      printing = null;
    }

    /**
     * Every Earth in the print box loaded (its data: PNG), or `wait` ms gone. A print asked in the same task as the
     * box is built is taken before a new <image> has loaded: Chrome printed 2 of the 235 Earths, those the preview
     * had drawn (2026-12-15). A print the browser asks (its menu) cannot wait: `beforeprint` builds the box as it is.
     */
    function earthsLoaded(container, wait = 20000) {
      const images = [...container.querySelectorAll('image')];
      if (!images.length) return Promise.resolve();
      return new Promise((done) => {
        let left = images.length;
        const timer = setTimeout(done, wait);
        const one = () => {
          left -= 1;
          if (left === 0) {
            clearTimeout(timer);
            done();
          }
        };
        for (const image of images) {
          image.addEventListener('load', one, { once: true });
          image.addEventListener('error', one, { once: true });
        }
      });
    }

    let exporting = false;
    async function exportPdf(batch) {
      if (exporting) return;
      exporting = true;
      const button = exportButtons[batch];
      button.setAttribute('aria-busy', 'true');
      try {
        preparePrint(batch);
        if (!printing) return;
        await earthsLoaded(printing.container);
        // and a moment for them to be decoded and laid out
        await new Promise((next) => setTimeout(next, 60));
        if (!printing) return;
        // the file's name (the shell writes the title again with the next frame; afterprint puts it back)
        printing.title = document.title;
        document.title = printName(batch);
        window.print();
      } finally {
        exporting = false;
        button.removeAttribute('aria-busy');
      }
    }

    // the browser's own print: every side (an export's batch, already laid out, is kept)
    const beforePrint = () => {
      if (!printing) preparePrint('all');
    };
    const afterPrint = () => endPrint();
    window.addEventListener('beforeprint', beforePrint);
    window.addEventListener('afterprint', afterPrint);

    return {
      update(frame) {
        const nowEarth = store.state.mode === 'earth';
        const deltaLevel = frc.unitLevel(Unit.DELTA);
        const t = frame.t;
        const at = t < cat.first ? cat.first : t >= cat.last ? cat.last - 1n : t;
        const key = `${cat.cycleAt(at, deltaLevel).cycle}:${frame.inCatalogue}:${nowEarth}`;
        if (key !== readKey || !diary) {
          readKey = key;
          earth = nowEarth;
          diary = readDiary(frc, cat, t, earth ? 'earth' : 'pure');
          rebuild();
        }
        overflow.check();
        // nothing on the pages moves within a Delta: the next look is at its end
        return { next: frame.inCatalogue ? frame.cycle(deltaLevel).end : null };
      },
      step(delta) {
        travel(delta < 0 ? -1 : 1);
        return true;
      },
      unmount() {
        observer.disconnect();
        window.removeEventListener('beforeprint', beforePrint);
        window.removeEventListener('afterprint', afterPrint);
        endPrint();
        overflow.destroy();
        root.remove();
      },
    };
  },
};
