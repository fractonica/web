/**
 * The MATH screen in a real browser: headless Chrome loads public/ from tools/serve.mjs at SPEC vector A
 * (?t=1791460800) and the calculator is asked what it shows, clicked, stepped and typed into.
 *
 * What only a browser can prove here: two wave digits, an operation, the result and its computation, the walk
 * played a state at a time on the circle of phases and the double arc wave (at once under reduced motion), the
 * guide's cases typed, a state on and back with the buttons and the field's own arrows (the shell's focus stays
 * put), one stroke, why nothing is shown, and on a wide window the inputs and the result beside the figure. The
 * PURE-mode text sweep, the sigils and the cursor are in browser.test.js with the other screens; the arithmetic
 * itself is test/math-arithmetic.test.js.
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
const PHONE = { width: 393, height: 852, timezone: 'UTC' };
const DESKTOP = { width: 1280, height: 800, timezone: 'UTC' };

const flat = (text) => text.replace(/\s+/g, ' ').trim();
/** Where an element is, in viewport px. */
const box = (selector) => `(() => { const r = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; })()`;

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
const open = (viewport) => chrome.open(`${server.url}?${VECTOR_A}&mode=pure&screen=math&focus=6`, viewport);

/** What the calculator shows: the result as the guide writes it, its phase, the walk's frame and its walkers' phases. */
const CALC = '[document.querySelector(".ma-out").dataset.result, document.querySelector(".ma-out").dataset.phase, document.querySelector(".ma-figure").dataset.frame, document.querySelector(".ma-figure").dataset.walkers]';
const LINES = '[...document.querySelectorAll(".ma-line")].map((l) => l.textContent.replace(/\\s+/g, " ").trim())';

/** Put `text` in calculator field `which` (0: A, 1: B) as typing would. */
async function typeOperand(page, which, text) {
  await page.evaluate(`(() => { const i = document.querySelectorAll(".ma-input")[${which}]; i.focus(); i.select(); })()`);
  await page.send('Input.insertText', { text });
  await page.settle();
}

test('the calculator plays 10 (+) 5 a state at a time: over the peak to the falling 9, on the circle, the wave and the rule', { skip, timeout: 60000 }, async () => {
  const page = await open(PHONE);
  try {
    // the walk is under way: from phase 10, five states on
    const early = await page.evaluate(CALC);
    assert.deepEqual(early.slice(0, 2), ['9^', '15']);
    assert.notEqual(early[2], '5/5', 'the walk has not ended at once');
    for (let i = 0; i < 40 && (await page.evaluate(CALC))[2] !== '5/5'; i++) await new Promise((done) => setTimeout(done, 100));
    assert.deepEqual(await page.evaluate(CALC), ['9^', '15', '5/5', '15']);
    // the way walked is drawn on both figures; the walker turned at the peak: the rule's mark points down
    assert.equal(await page.evaluate('document.querySelectorAll(".ma-trail").length'), 2);
    assert.match(await page.evaluate('document.querySelector(".ma-circle").getAttribute("aria-label")'), /^Circle of 48 phases: from φ 10 to φ 15$/);
    assert.deepEqual(await page.evaluate(LINES), [
      'RULE 1 · RISING AND RISING: THE AMPLITUDES ADD',
      'Y =10 + 5 = 15',
      'OVER THE PEAK:24 − 15 = 9· THE DOT FLIPS',
      'AS PHASES:10 + 5 = 15 → 9',
    ]);
    assert.equal(await page.evaluate('document.querySelector(".ma-out .ma-v").classList.contains("dotted")'), true);
    assert.match(flat(await page.evaluate('document.querySelector(".ma-note").textContent')), /^A 10 RISING PLUS B 5 RISING: 9 FALLING, φ 15$/);
    assert.deepEqual(await page.evaluate(AUDIT), []);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('the calculator: every operation, typed digits, a state on and back, one stroke, and why it shows nothing', { skip, timeout: 60000 }, async () => {
  const page = await chrome.open(`${server.url}?${VECTOR_A}&mode=pure&screen=math&focus=6`, { ...PHONE, reducedMotion: true });
  const op = async (name) => {
    await page.evaluate(`document.querySelector('.gl-choice[data-op="${name}"]').click()`);
    await page.settle();
    return page.evaluate(CALC);
  };
  try {
    // under reduced motion the result is shown at once
    assert.deepEqual(await page.evaluate(CALC), ['9^', '15', '5/5', '15']);
    assert.deepEqual(await op('subtract'), ['5', '5', '5/5', '5']);
    assert.deepEqual(await op('interfere'), ['9^', '15', '5/5', '15']);
    assert.deepEqual(await op('scale'), ['2', '2', '5/5', '2']);
    assert.equal(await page.evaluate('document.querySelectorAll(".ma-chords").length'), 1);
    assert.deepEqual(await op('pair'), ['5 9^', '5 15', '5/5', '5 15']);

    // the guide's cases, typed
    await op('add');
    await typeOperand(page, 0, '4^');
    await typeOperand(page, 1, '3^');
    await new Promise((done) => setTimeout(done, 400)); // typing rests before the walk plays
    assert.deepEqual((await page.evaluate(CALC)).slice(0, 2), ['-7', '41']);
    assert.equal((await page.evaluate(LINES))[0], 'RULE 3 · FALLING AND FALLING: THE TWO DOTS ANNIHILATE, THE SUM TURNS OVER');
    await typeOperand(page, 0, '10');
    await typeOperand(page, 1, '-5^');
    assert.deepEqual((await page.evaluate(CALC)).slice(0, 2), ['-9', '39']);
    // interference is not phase addition: 3 and the falling 5 make 8 (net velocity rising), not the falling 2
    await typeOperand(page, 0, '3');
    await typeOperand(page, 1, '5^');
    assert.deepEqual((await page.evaluate(CALC)).slice(0, 2), ['2^', '22']);
    assert.deepEqual((await op('interfere')).slice(0, 2), ['8', '8']);

    // a state on: the button, and Up in the field
    await op('add');
    await page.evaluate('document.querySelector(\'.ma-operand[data-operand="a"] .ma-step[data-step="1"]\').click()');
    await page.settle();
    assert.equal(await page.evaluate('document.querySelectorAll(".ma-input")[0].value'), '4');
    await page.evaluate('document.querySelectorAll(".ma-input")[1].focus()');
    for (let i = 0; i < 8; i++) await page.key('ArrowUp');
    await page.settle();
    // the falling 5 is phase 19; 8 states on: 27, the falling -3
    assert.equal(await page.evaluate('document.querySelectorAll(".ma-input")[1].value'), '-3^');
    // the field's arrows are the field's: the shell's focus has not moved
    assert.match(await page.evaluate('location.search'), /focus=6/);

    // one stroke: its own digits (1 and 2: over the peak at 2 to the falling 1)
    await page.evaluate('document.querySelector(\'.gl-choice[data-arith-strokes="1"]\').click()');
    await page.settle();
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".ma-input")].map((i) => i.value)'), ['1', '2']);
    assert.deepEqual(await page.evaluate(CALC), ['1^', '3', '2/2', '3']);
    assert.equal(await page.evaluate('document.querySelectorAll(".ma-circle .ma-state").length'), 8);

    // why nothing is shown
    const note = async () => flat(await page.evaluate('document.querySelector(".ma-note").textContent'));
    await typeOperand(page, 1, '3');
    assert.equal(await note(), 'B: UP TO 2 EITHER WAY');
    assert.equal(await page.evaluate('document.querySelector(".ma-out").childElementCount'), 0);
    await typeOperand(page, 1, '1.5');
    assert.equal(await note(), 'B: A WHOLE NUMBER, ^ AFTER IT FOR THE DOT');
    await typeOperand(page, 1, '2^');
    assert.equal(await note(), '2 IS AN EXTREME: IT TAKES NO DOT');
    assert.equal((await page.evaluate(CALC))[0], '1^');
    assert.deepEqual(await page.evaluate(AUDIT), []);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('the calculator on a wide window: the inputs and the result beside the figure, the wave beside the circle', { skip, timeout: 60000 }, async () => {
  const page = await chrome.open(`${server.url}?${VECTOR_A}&mode=pure&screen=math&focus=6`, { ...DESKTOP, reducedMotion: true });
  try {
    const inputs = await page.evaluate(box('.ma-inputs'));
    const result = await page.evaluate(box('.ma-result'));
    const circle = await page.evaluate(box('.ma-circle'));
    const wave = await page.evaluate(box('.ma-wave'));
    assert.ok(inputs.right <= circle.left && result.right <= circle.left, 'the inputs and the result stand left of the figure');
    assert.ok(circle.right <= wave.left && Math.abs(circle.top + circle.height / 2 - (wave.top + wave.height / 2)) < 2, 'the wave stands beside the circle');
    assert.ok(wave.width > 380, `the wave is ${wave.width} px wide`);
    assert.deepEqual(await page.evaluate(AUDIT), []);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});
