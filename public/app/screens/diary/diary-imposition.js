/**
 * diary-imposition.js - how the DIARY's pages are laid on the paper they are printed on. No DOM, no core: paper
 * is Earth's, and nothing here is a Fractonica quantity.
 *
 * SIZES. A page size (A5 by default) and the sheet two pages share side by side (A4 for A5: the sheet is cut or
 * folded in half). Lengths in millimetres, for the printer only: they are never shown in PURE mode.
 *
 * ORDERS (`impose`):
 *   pages   one page per side of the PDF, in reading order (a printer that takes the page size itself, or the
 *           PDF on a screen, where the index links to every Nuclide)
 *   stack   two pages per side of a sheet, printed on both sides, then CUT AND STACKED: each stack of sheets is
 *           cut down the middle and its left half laid on its right half; the stacks in print order make the
 *           book. A stack of 0 sheets is all of them in one.
 *   fold    two pages per side, printed on both sides, in SIGNATURES: the sheets of each signature folded in
 *           half together and nested, the first sheet outside, the signatures in print order (sewn or glued)
 *
 * A sheet's back is printed as the paper turns over its short edge (the left half of the front is behind the
 * right half of the back); a printer that only turns over the long edge gets its backs turned upside down
 * (the screen's "backs turn on the long edge"), which comes to the same.
 */

/** The page sizes, smallest first: the page and the sheet that holds two of them (mm, width × height). */
export const PAPER_SIZES = Object.freeze({
  a6: Object.freeze({ label: 'A6', page: [105, 148], sheet: [210, 148], sheetLabel: 'A5' }),
  b6: Object.freeze({ label: 'B6', page: [125, 176], sheet: [250, 176], sheetLabel: 'B5' }),
  a5: Object.freeze({ label: 'A5', page: [148, 210], sheet: [297, 210], sheetLabel: 'A4' }),
  halfLetter: Object.freeze({ label: 'HALF LETTER', page: [139.7, 215.9], sheet: [279.4, 215.9], sheetLabel: 'LETTER' }),
  b5: Object.freeze({ label: 'B5', page: [176, 250], sheet: [353, 250], sheetLabel: 'B4' }),
  a4: Object.freeze({ label: 'A4', page: [210, 297], sheet: [420, 297], sheetLabel: 'A3' }),
  letter: Object.freeze({ label: 'LETTER', page: [215.9, 279.4], sheet: [431.8, 279.4], sheetLabel: 'TABLOID' }),
});
export const DEFAULT_SIZE = 'a5';

/** The orders, and the sheets per stack or per signature each offers (0: all in one stack). */
export const ORDERS = Object.freeze(['pages', 'stack', 'fold']);
export const GROUPS = Object.freeze({ pages: Object.freeze([0]), stack: Object.freeze([0, 50, 25, 10]), fold: Object.freeze([2, 3, 4, 5, 6, 8]) });
export const DEFAULT_GROUP = Object.freeze({ pages: 0, stack: 0, fold: 4 });

/**
 * The page and the side of paper a page is drawn on, for a size and an order: two pages side by side share the
 * sheet (each half of it), one page alone is its own size.
 * @param {keyof typeof PAPER_SIZES} size
 * @param {'pages' | 'stack' | 'fold'} order
 * @returns {{ page: [number, number], side: [number, number], up: 1 | 2 }}
 */
export function paperOf(size, order) {
  const paper = PAPER_SIZES[size] ?? PAPER_SIZES[DEFAULT_SIZE];
  if (order === 'pages') return { page: [...paper.page], side: [...paper.page], up: 1 };
  return { page: [paper.sheet[0] / 2, paper.sheet[1]], side: [...paper.sheet], up: 2 };
}

/**
 * Where every page goes.
 * @param {number} count pages of the diary
 * @param {'pages' | 'stack' | 'fold'} order
 * @param {number} [group] sheets per stack (0: all) or per signature
 * @returns {{ padded: number, sheets: number, sides: { sheet: number, side: 'front' | 'back', group: number, slots: (number | null)[] }[] }}
 *   `padded` pages after blank ones are added (a multiple of 4 for two pages up); `slots` hold page indices from
 *   0, left to right as the side is printed, null where a slot is past the last page; `group` counts stacks or
 *   signatures from 0
 */
export function impose(count, order, group = 0) {
  if (order === 'pages') {
    return { padded: count, sheets: count, sides: Array.from({ length: count }, (_, p) => ({ sheet: p, side: p % 2 === 0 ? 'front' : 'back', group: 0, slots: [p] })) };
  }
  const padded = Math.ceil(count / 4) * 4;
  const sheets = padded / 4;
  const per = group > 0 ? group : sheets;
  const page = (p) => (p < count ? p : null);
  const sides = [];
  for (let first = 0, g = 0; first < sheets; first += per, g += 1) {
    const k = Math.min(per, sheets - first);
    const base = 4 * first;
    for (let i = 0; i < k; i += 1) {
      const sheet = first + i;
      if (order === 'stack') {
        // the left halves are pages base .. base + 2k - 1, the right halves the next 2k
        sides.push({ sheet, side: 'front', group: g, slots: [page(base + 2 * i), page(base + 2 * k + 2 * i)] });
        sides.push({ sheet, side: 'back', group: g, slots: [page(base + 2 * k + 2 * i + 1), page(base + 2 * i + 1)] });
      } else {
        // sheet i of a signature of k, from the outside: its front holds the last and the first page it carries
        sides.push({ sheet, side: 'front', group: g, slots: [page(base + 4 * k - 1 - 2 * i), page(base + 2 * i)] });
        sides.push({ sheet, side: 'back', group: g, slots: [page(base + 2 * i + 1), page(base + 4 * k - 2 - 2 * i)] });
      }
    }
  }
  return { padded, sheets, sides };
}

/**
 * The book the sheets make, read back: cut (stack) or fold (fold) each group as `impose` laid it, and list the
 * pages in the order they then lie. For the tests: it must be 0, 1, 2, ... (with null for blank slots).
 * @returns {(number | null)[]}
 */
export function assemble(order, sides) {
  if (order === 'pages') return sides.map((side) => side.slots[0]);
  const groups = new Map();
  for (const side of sides) {
    if (!groups.has(side.group)) groups.set(side.group, []);
    groups.get(side.group).push(side);
  }
  const book = [];
  for (const group of groups.values()) {
    const fronts = group.filter((side) => side.side === 'front');
    const backs = group.filter((side) => side.side === 'back');
    // a leaf is a half sheet: its front page, then its back page (the half behind it on the back: the other slot)
    const leaf = (sheet, half) => [fronts[sheet].slots[half], backs[sheet].slots[1 - half]];
    if (order === 'stack') {
      // the left halves on top, sheet by sheet, then the right halves
      for (let i = 0; i < fronts.length; i += 1) book.push(...leaf(i, 0));
      for (let i = 0; i < fronts.length; i += 1) book.push(...leaf(i, 1));
    } else {
      // folded and nested: the right halves from the outside in, then the left halves from the inside out
      for (let i = 0; i < fronts.length; i += 1) book.push(...leaf(i, 1));
      for (let i = fronts.length - 1; i >= 0; i -= 1) {
        const [front, back] = leaf(i, 0);
        book.push(back, front);
      }
    }
  }
  return book;
}
