/**
 * The GLYPHS screen in a real browser: headless Chrome loads public/ from tools/serve.mjs at SPEC vector A
 * (?t=1791460800, the focus on η) and the page is asked what it shows, clicked, stepped with the arrow keys and
 * typed into.
 *
 * What only a browser can prove here: every glyph of both charts and of the cycle is drawn (25 + 5 scalars,
 * 48 + 8 states), the state η is in now is lit on both rings and named at the centre, a click picks a glyph and a
 * second click lets go, the shell's arrow keys step the pick round its ring instead of moving the focus, the
 * converter answers what is typed (and says why when it cannot), and on a wide window the cycle stands clear of
 * the column beside it. The PURE-mode text sweep, the sigils and the cursor are in browser.test.js with the
 * other screens; the reading itself is test/glyphs.test.js. The calculator is the MATH screen's
 * (test/browser-math.test.js).
 *
 * Skipped, with the reason, when no Chrome is installed (set CHROME=).
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { AUDIT } from '../tools/audit.mjs';
import { CHROME, haveChrome, launchChrome } from '../tools/chrome.mjs';
import { startServer } from '../tools/serve.mjs';

const skip = haveChrome() ? false : `no browser at ${CHROME} (set CHROME=)`;
const VECTOR_A = 't=1791460800';
const STAMP_A = 'α#6 β#4 γ#4 δ#2 ε#7 34η 29ι 8λ 8ν'; // SPEC 15.6 (3.0.0)
const PHONE = { width: 393, height: 852, timezone: 'UTC' };
const DESKTOP = { width: 1280, height: 800, timezone: 'UTC' };

const flat = (text) => text.replace(/\s+/g, ' ').trim();
/** The glyphs lit on the cycle, as "strokes:index", one stroke first. */
const LIT = '[...document.querySelectorAll(".gl-glyph.lit")].map((g) => `${g.dataset.strokes}:${g.dataset.index}`).sort()';
/** The glyph picked on the cycle, as "strokes:index" (none: []). */
const SELECTED = '[...document.querySelectorAll(".gl-glyph.selected")].map((g) => `${g.dataset.strokes}:${g.dataset.index}`)';
/** What the centre shows: the state drawn there and its three lines. */
const CENTRE = '[document.querySelector(".gl-centre").dataset.state, ...[".gl-c-head", ".gl-c-value", ".gl-c-slope"].map((s) => document.querySelector(s).textContent)]';
/** What the converter shows: the states drawn, the digits under them and the note. */
const OUT = '[document.querySelector(".gl-out").dataset.states, [...document.querySelectorAll(".gl-out .gl-num")].map((n) => n.textContent).join(" "), document.querySelector(".gl-note").textContent]';
/** Where an element is, in viewport px. */
const box = (selector) => `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; })()`;
const centreOf = ({ left, top, width, height }) => [left + width / 2, top + height / 2];
const hit = (strokes, index) => `.gl-glyph[data-strokes="${strokes}"][data-index="${index}"] .gl-hit`;

let server;
let chrome;
before(async () => {
  if (skip) return;
  server = await startServer({ port: 0, quiet: true });
  chrome = await launchChrome();
});
after(async () => {
  await chrome?.close();
  await server?.close();
});
const open = (viewport) => chrome.open(`${server.url}?${VECTOR_A}&mode=pure&screen=glyphs&focus=6`, viewport);

/** Click a glyph of the cycle where it is drawn, scrolled into view first. */
async function clickGlyph(page, strokes, index) {
  await page.evaluate(`document.querySelector(${JSON.stringify(hit(strokes, index))}).scrollIntoView({ block: 'center' })`);
  await page.settle();
  const [x, y] = centreOf(await page.evaluate(box(hit(strokes, index))));
  await page.click(x, y);
  await page.settle();
}

/** Put `text` in the converter's field as typing would (one input event). */
async function typeNumber(page, text) {
  await page.evaluate('(() => { const i = document.querySelector(".gl-input"); i.focus(); i.select(); })()');
  if (text === '') await page.evaluate('(() => { const i = document.querySelector(".gl-input"); i.value = ""; i.dispatchEvent(new Event("input")); })()');
  else await page.send('Input.insertText', { text });
  await page.settle();
}

async function choose(page, group, value) {
  await page.evaluate(`document.querySelector('.gl-choice[data-${group}="${value}"]').click()`);
  await page.settle();
}

test('GLYPHS on a phone: both charts, the whole cycle, η lit on both rings and named at the centre', { skip, timeout: 60000 }, async () => {
  const page = await open(PHONE);
  try {
    assert.equal(await page.evaluate('document.documentElement.dataset.stamp'), STAMP_A);
    assert.deepEqual(await page.evaluate('[document.querySelector(".gl-head .title").textContent, document.querySelector(".gl-head .sub").textContent]').then((texts) => texts.map(flat)), ['GLYPHS', 'BALANCED QUINARY · SCALAR AND PHASE']);
    // the scalar charts: -12..12 in reading order, then -2..2
    assert.deepEqual(
      await page.evaluate('[...document.querySelectorAll(".gl-grid:not(.gl-one) .gl-cell")].map((c) => Number(c.dataset.value))'),
      Array.from({ length: 25 }, (_, i) => i - 12),
    );
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".gl-grid.gl-one .gl-cell")].map((c) => Number(c.dataset.value))'), [-2, -1, 0, 1, 2]);
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".gl-grid.gl-one .gl-cell")].map((c) => c.querySelector("svg").dataset.state)'), ['6', '7', '0', '1', '2']);
    // the cycle: 48 inside, 8 outside, every one with ink
    assert.deepEqual(
      await page.evaluate('[1, 2].map((s) => [...document.querySelectorAll(`.gl-glyph[data-strokes="${s}"]`)].filter((g) => g.querySelector("path:not(.dot)")?.getAttribute("d")).length)'),
      [8, 48],
    );
    // η at vector A is in state 39 of 48 (value -9, rising); one stroke under it: 39 / 6 -> 6
    assert.deepEqual(await page.evaluate(LIT), ['1:6', '2:39']);
    assert.deepEqual(await page.evaluate(SELECTED), []);
    const [state, head, value, slope] = await page.evaluate(CENTRE);
    assert.deepEqual([state, flat(head), value, flat(slope)], ['2:39', 'η NOW · STATE 39 OF 48', '−9', 'RISING']);
    // the body scrolls inside itself, never the page
    assert.deepEqual(await page.evaluate('[document.scrollingElement.scrollWidth <= innerWidth, document.scrollingElement.scrollHeight <= innerHeight]'), [true, true]);
    assert.deepEqual(await page.evaluate(AUDIT), []);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('GLYPHS: a click picks a glyph, the arrow keys step it round its ring, a second click lets go', { skip, timeout: 60000 }, async () => {
  const page = await open(PHONE);
  try {
    const before = await page.evaluate('document.documentElement.dataset.stamp');
    await clickGlyph(page, 2, 13);
    assert.deepEqual(await page.evaluate(SELECTED), ['2:13']);
    let [state, head, value, slope] = await page.evaluate(CENTRE);
    assert.deepEqual([state, flat(head), value, flat(slope)], ['2:13', 'STATE 13 OF 48', '11', 'FALLING']);
    // still lit where it was: picking does not move time
    assert.deepEqual(await page.evaluate(LIT), ['1:6', '2:39']);

    // the arrow keys step the pick, wrapping round; the focus (and so the stamp) stays where it was
    await page.key('ArrowRight');
    await page.settle();
    assert.deepEqual(await page.evaluate(SELECTED), ['2:14']);
    assert.equal(flat(await page.evaluate('document.querySelector(".gl-c-value").textContent')), '10');
    for (let i = 0; i < 15; i++) await page.key('ArrowLeft');
    await page.settle();
    assert.deepEqual(await page.evaluate(SELECTED), ['2:47']);
    assert.equal(await page.evaluate('document.documentElement.dataset.stamp'), before);

    // an outer glyph: one stroke, 8 states
    await clickGlyph(page, 1, 3);
    assert.deepEqual(await page.evaluate(SELECTED), ['1:3']);
    [state, head, value, slope] = await page.evaluate(CENTRE);
    assert.deepEqual([state, flat(head), value, flat(slope)], ['1:3', 'STATE 3 OF 8', '1', 'FALLING · ONE STROKE']);
    await page.key('ArrowDown');
    await page.settle();
    assert.deepEqual(await page.evaluate(SELECTED), ['1:4']);

    // the same glyph again: back to the lit one
    await clickGlyph(page, 1, 4);
    assert.deepEqual(await page.evaluate(SELECTED), []);
    assert.equal((await page.evaluate(CENTRE))[0], '2:39');
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('GLYPHS: the converter turns base 10 into scalar or phase glyphs, and says why when it cannot', { skip, timeout: 60000 }, async () => {
  const page = await open(PHONE);
  try {
    const out = async () => (await page.evaluate(OUT)).map((text, i) => (i === 2 ? flat(text) : text));
    // the opening number: 100 = 4 x 25 + 0, balanced base 25
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".gl-convert .gl-choice")].map((b) => b.getAttribute("aria-pressed"))'), ['true', 'false', 'false', 'true']);
    assert.deepEqual(await out(), ['4 0', '4 0', 'BALANCED BASE 25 · 2 GLYPHS']);

    await typeNumber(page, '-13'); // -1 x 25 + 12
    assert.deepEqual(await out(), ['47 12', '−1 12', 'BALANCED BASE 25 · 2 GLYPHS']);
    await typeNumber(page, '2026'); // 3 x 625 + 6 x 25 + 1
    assert.deepEqual(await out(), ['3 6 1', '3 6 1', 'BALANCED BASE 25 · 3 GLYPHS']);

    await choose(page, 'strokes', 1);
    await typeNumber(page, '100'); // 1 x 125 - 1 x 25 + 0 + 0, balanced base 5
    assert.deepEqual(await out(), ['1 7 0 0', '1 −1 0 0', 'BALANCED BASE 5 · 4 GLYPHS']);

    await choose(page, 'kind', 'phase');
    await typeNumber(page, '9'); // 1 x 8 + 1
    assert.deepEqual(await out(), ['1 1', '1 1', 'BASE 8 · 2 GLYPHS']);
    await choose(page, 'strokes', 2);
    await typeNumber(page, '826'); // 17 x 48 + 10
    assert.deepEqual(await out(), ['17 10', '17 10', 'BASE 48 · 2 GLYPHS']);

    // what it cannot read, and why
    await typeNumber(page, '-1');
    assert.deepEqual(await out(), ['', '', 'A PHASE COUNTS UP FROM 0']);
    await typeNumber(page, '1.5');
    assert.deepEqual(await out(), ['', '', 'DIGITS ONLY, A SIGN IN FRONT']);
    await typeNumber(page, '');
    assert.deepEqual(await out(), ['', '', 'TYPE A WHOLE NUMBER']);
    await typeNumber(page, '9223372036854775808'); // one past the largest int64
    assert.equal((await out())[2].startsWith('UP TO 9'), true);
    // the arrow keys belong to the field while it has the caret: nothing is picked
    await page.key('ArrowRight');
    await page.settle();
    assert.deepEqual(await page.evaluate(SELECTED), []);
    assert.deepEqual(await page.evaluate(AUDIT), []);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('GLYPHS on a wide window: the cycle beside the charts and the converter, clear of them, nothing cut', { skip, timeout: 60000 }, async () => {
  const page = await open(DESKTOP);
  try {
    const cycle = await page.evaluate(box('.gl-cycle'));
    const side = await page.evaluate(box('.gl-side'));
    assert.ok(cycle.width > 400, `the cycle is ${cycle.width} px wide`);
    assert.ok(cycle.right <= side.left, `the cycle (right ${cycle.right}) runs into the column beside it (left ${side.left})`);
    assert.deepEqual(await page.evaluate(LIT), ['1:6', '2:39']);
    await clickGlyph(page, 2, 0);
    assert.deepEqual(await page.evaluate(SELECTED), ['2:0']);
    assert.equal(flat(await page.evaluate('document.querySelector(".gl-c-slope").textContent')), 'RISING');
    assert.deepEqual(await page.evaluate(AUDIT), []);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});
