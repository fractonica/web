/**
 * The SEQUENCE (the Helion names) in a real browser: headless Chrome loads
 * public/ from tools/serve.mjs at SPEC vector A (?t=1791460800) and the page
 * is asked what it shows, turned with keys, a drag, a tap, the mouse wheel,
 * the spine and the dial.
 *
 * What only a browser can prove here: the running Helion (34η Jesse) at the
 * middle with the rows around it, the circle without ends (Home, End, a step
 * past the last name), that the shell's arrow keys turn the wheel instead of
 * changing the focus, that a drag settles on a name and a tap brings a row to
 * the middle, the spine on a phone and the dial on a wide window (each a
 * slider that names the entry), and EARTH mode's starts column. The PURE-mode
 * text sweep, the sigils and the cursor are in browser.test.js with the other
 * screens; the reading itself is test/sequence.test.js.
 *
 * Skipped, with the reason, when no Chrome is installed (set CHROME=).
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { CHROME, haveChrome, launchChrome } from '../tools/chrome.mjs';
import { startServer } from '../tools/serve.mjs';

const skip = haveChrome() ? false : `no browser at ${CHROME} (set CHROME=)`;
const VECTOR_A = 't=1791460800';
const STAMP_A = 'α#6 β#4 γ#4 δ#2 ε#7 34η 29ι 8λ 8ν'; // SPEC 15.6 (3.0.0)
const PHONE = { width: 393, height: 852, timezone: 'UTC' };
const DESKTOP = { width: 1280, height: 800, timezone: 'UTC' };
/** The wheel's glide (220 ms) and the mouse wheel's rest (140 ms) are over by then. */
const SETTLE_MS = 450;

const pause = (ms) => new Promise((done) => setTimeout(done, ms));
/** The entry at the middle, as the slider says it: [aria-valuenow, aria-valuetext]. */
const ENTRY = '(() => { const s = document.querySelector(".seq-scrub"); return [Number(s.getAttribute("aria-valuenow")), s.getAttribute("aria-valuetext")]; })()';
/** The large entry at the middle: its classes and its words for assistive technology. */
const FOCUS = '(() => { const f = document.querySelector(".seq-focus"); return [f.className, f.getAttribute("aria-label")]; })()';
/** The terms of the rows shown, top to bottom (the rows stay in the order of the entries; the wheel moves them). */
const SHOWN_ROWS = '[...document.querySelectorAll(".seq-row")].filter((r) => !r.hidden).sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top).map((r) => r.querySelector(".s-term").textContent)';
/** Where an element is, in viewport px. */
const box = (selector) => `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; })()`;
const flat = (text) => text.replace(/\s+/g, ' ').trim();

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
const open = (query, viewport = PHONE) => chrome.open(`${server.url}?${query}`, viewport);

async function press(page, key) {
  await page.key(key);
  await pause(SETTLE_MS);
}

/** A slow mouse drag along a vertical line (no flick): a rest before the button goes up. */
async function dragY(page, x, y0, y1, steps = 10) {
  await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: y0 });
  await page.send('Input.dispatchMouseEvent', { type: 'mousePressed', x, y: y0, button: 'left', clickCount: 1 });
  for (let i = 1; i <= steps; i++) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y: y0 + ((y1 - y0) * i) / steps, button: 'left', buttons: 1 });
    await pause(16);
  }
  await pause(200);
  await page.send('Input.dispatchMouseEvent', { type: 'mouseReleased', x, y: y1, button: 'left', clickCount: 1 });
  await pause(SETTLE_MS);
}

test('SEQUENCE on a phone reads vector A: Jesse at the middle, the names around it, the spine at the edge', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=sequence&focus=6`);
  try {
    assert.equal(await page.evaluate('document.documentElement.dataset.stamp'), STAMP_A);
    assert.deepEqual(await page.evaluate('[document.querySelector(".seq-head .title").textContent, document.querySelector(".seq-head .sub").textContent]').then((texts) => texts.map(flat)), ['HELION NAMES', 'ADAM TO YHWH · LUKE 3.23–38']);
    assert.deepEqual(await page.evaluate(ENTRY), [34, '34η Jesse']);
    assert.deepEqual(await page.evaluate(FOCUS), ['seq-focus running', '34η, Jesse, gift, Helion 1 of 11, ζ 4 of 7, now']);
    assert.equal(flat(await page.evaluate('document.querySelector(".seq-focus").innerText')), 'HELION · 1 OF 11 ζ 4 OF 7 · NOW Jesse GIFT 34η');
    // the rows either side, in order: the five before and the five after
    const rows = await page.evaluate(SHOWN_ROWS);
    assert.deepEqual(rows, ['29η', '30η', '31η', '32η', '33η', '35η', '36η', '37η', '38η', '39η']);
    assert.equal(flat(await page.evaluate('document.getElementById("seq-28").innerText')), '29η AMMINADAB MY KINSMAN IS NOBLE');
    // the wheel is a list box of all the names; the spine a slider over them
    assert.deepEqual(await page.evaluate('(() => { const w = document.querySelector(".seq-wheel"); return [w.getAttribute("role"), w.getAttribute("aria-label"), w.getAttribute("aria-activedescendant")]; })()'), ['listbox', 'Helion names: 77 Helions', 'seq-focus']);
    assert.deepEqual(await page.evaluate('(() => { const s = document.querySelector(".seq-scrub"); return [s.getAttribute("role"), s.getAttribute("aria-valuemin"), s.getAttribute("aria-valuemax"), document.querySelector(".sequence").dataset.scrub]; })()'), ['slider', '1', '77', 'spine']);
    const spine = await page.evaluate(box('.seq-scrub'));
    assert.ok(spine.right <= 393 && spine.left > 300 && spine.width >= 44, `the spine at the right edge: ${JSON.stringify(spine)}`);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('keys turn the circle without ends: a step, a ζ, Home and End, round from the last name to the first', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=sequence&focus=6`);
  try {
    await page.evaluate('document.querySelector(".seq-wheel").focus()');
    await press(page, 'ArrowDown');
    assert.deepEqual(await page.evaluate(ENTRY), [35, '35η David']);
    await press(page, 'ArrowUp');
    assert.deepEqual(await page.evaluate(ENTRY), [34, '34η Jesse']);
    await press(page, 'PageDown');
    assert.deepEqual(await page.evaluate(ENTRY), [45, '45η Levi I']);
    await press(page, 'End');
    assert.deepEqual(await page.evaluate(ENTRY), [77, '77η YHWH']);
    // the name the circle closes on: drawn in the closing colour, not the running one
    assert.deepEqual(await page.evaluate(FOCUS), ['seq-focus closing', '77η, YHWH, he who is, Helion 11 of 11, ζ 7 of 7']);
    assert.equal(await page.evaluate('document.querySelector(".sf-now").hidden'), true);
    // one on from the last is the first, and back
    await press(page, 'ArrowDown');
    assert.deepEqual(await page.evaluate(ENTRY), [1, '1η Adam']);
    await press(page, 'ArrowUp');
    assert.deepEqual(await page.evaluate(ENTRY), [77, '77η YHWH']);
    await press(page, 'Home');
    assert.deepEqual(await page.evaluate(ENTRY), [1, '1η Adam']);
    // the rows go on round the circle: before Adam stand the last names
    const before = await page.evaluate(SHOWN_ROWS).then((terms) => terms.slice(0, 5));
    assert.deepEqual(before, ['73η', '74η', '75η', '76η', '77η']);
    // away from the wheel the shell's arrows turn it too, and leave the focus where it is
    await page.evaluate('document.activeElement.blur()');
    await press(page, 'ArrowRight');
    assert.deepEqual(await page.evaluate(ENTRY), [2, '2η Seth']);
    await press(page, 'ArrowLeft');
    await press(page, 'ArrowLeft');
    assert.deepEqual(await page.evaluate(ENTRY), [77, '77η YHWH']);
    assert.equal(await page.evaluate('document.getElementById("app").dataset.focus'), '6', 'the focus did not change');
    assert.equal(await page.evaluate('document.documentElement.dataset.stamp'), STAMP_A, 'turning the wheel is not time travel');
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('a drag turns the wheel and settles on a name; a tap brings a row to the middle; the mouse wheel turns it', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=sequence&focus=6`);
  try {
    // up by two entries' worth (62 px each): the later names come to the middle
    await dragY(page, 200, 640, 640 - 124);
    assert.deepEqual(await page.evaluate(ENTRY), [36, '36η Nathan']);
    // and down again by three
    await dragY(page, 200, 300, 300 + 186);
    assert.deepEqual(await page.evaluate(ENTRY), [33, '33η Obed']);
    // a tap on the row just after the middle
    const row = await page.evaluate(box('#seq-33'));
    assert.equal(await page.evaluate('document.getElementById("seq-33").hidden'), false);
    await page.click(200, row.top + row.height / 2);
    await pause(SETTLE_MS);
    assert.deepEqual(await page.evaluate(ENTRY), [34, '34η Jesse']);
    assert.equal((await page.evaluate(FOCUS))[0], 'seq-focus running');
    // the mouse wheel: 124 px of wheel is two entries, and it comes to rest on one (the protocol's delta is in
    // device pixels: the page is drawn at scale 2, so 248 arrives as a deltaY of 124)
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 200, y: 400, deltaX: 0, deltaY: 248 });
    await pause(SETTLE_MS);
    assert.deepEqual(await page.evaluate(ENTRY), [36, '36η Nathan']);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('the spine and the dial: the name under the pointer, or in its direction, comes to the middle', { skip, timeout: 60000 }, async () => {
  const phone = await open(`${VECTOR_A}&mode=pure&screen=sequence&focus=6`);
  try {
    const spine = await phone.evaluate(box('.seq-scrub'));
    const x = spine.left + spine.width / 2;
    await phone.click(x, spine.top + 2);
    await pause(SETTLE_MS);
    assert.deepEqual(await phone.evaluate(ENTRY), [1, '1η Adam'], 'the top of the spine is the first name');
    await phone.click(x, spine.bottom - 2);
    await pause(SETTLE_MS);
    assert.deepEqual(await phone.evaluate(ENTRY), [77, '77η YHWH'], 'its foot the last');
    assert.equal(await phone.evaluate('document.activeElement.className'), 'seq-scrub');
    // the slider's keys are the wheel's
    await press(phone, 'ArrowUp');
    assert.deepEqual(await phone.evaluate(ENTRY), [76, '76η Joseph III']);
    assert.deepEqual(phone.problems(), []);
  } finally {
    await phone.close();
  }

  const desktop = await open(`${VECTOR_A}&mode=pure&screen=sequence&focus=6`, DESKTOP);
  try {
    assert.equal(await desktop.evaluate('document.querySelector(".sequence").dataset.scrub'), 'dial');
    const dial = await desktop.evaluate(box('.seq-scrub'));
    assert.ok(Math.abs(dial.width - dial.height) < 1 && dial.left > 500, `the dial right of the list: ${JSON.stringify(dial)}`);
    const cx = dial.left + dial.width / 2;
    const cy = dial.top + dial.height / 2;
    const r = dial.width / 2 - 20;
    // straight down from the centre: the 39th name, half way round; straight up and a little right: the first
    await desktop.click(cx, cy + r);
    await pause(SETTLE_MS);
    assert.deepEqual(await desktop.evaluate(ENTRY), [39, '39η Melea']);
    await desktop.click(cx + 4, cy - r);
    await pause(SETTLE_MS);
    assert.deepEqual(await desktop.evaluate(ENTRY), [1, '1η Adam']);
    await desktop.click(cx - 4, cy - r);
    await pause(SETTLE_MS);
    assert.deepEqual(await desktop.evaluate(ENTRY), [77, '77η YHWH']);
    assert.deepEqual(desktop.problems(), []);
  } finally {
    await desktop.close();
  }
});

test('EARTH mode adds when each name starts, under the Earth sign; PURE mode takes it all away again', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=earth&screen=sequence&focus=6`, DESKTOP);
  try {
    assert.equal(flat(await page.evaluate('document.querySelector(".seq-heads").innerText')), '⊕STARTS');
    assert.equal(await page.evaluate('document.querySelector(".sf-earth").innerText.replace(/\\s+/g, " ").trim()'), '⊕8 OCT 07:53 – 12:56');
    assert.equal(flat(await page.evaluate('document.getElementById("seq-28").querySelector(".s-earth").innerText')), '23 OCT 11:39');
    assert.equal((await page.evaluate(FOCUS))[1], '34η, Jesse, gift, Helion 1 of 11, ζ 4 of 7, now, Earth 8 OCT 07:53 – 12:56');
    await page.evaluate('document.querySelector(".mode-toggle").click()');
    await page.settle();
    assert.equal(await page.evaluate('[...document.querySelectorAll(".sequence .earth")].every((e) => e.hidden && e.textContent === "")'), true, 'PURE again: every Earth element empty');
    assert.equal((await page.evaluate(FOCUS))[1], '34η, Jesse, gift, Helion 1 of 11, ζ 4 of 7, now');
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});
