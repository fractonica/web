/**
 * The CALENDAR (a Nuclide cut into Tetrads) in a real browser: headless Chrome loads public/ from tools/serve.mjs
 * at SPEC vector A (?t=1791460800, zone UTC) and the page is asked what it shows, then stepped with its buttons,
 * the shell's arrow keys, a click on a Helion and on a Nuclide of the Delta.
 *
 * What only a browser can prove here: the Nuclide's name and its five Tetrad rows with their yellow glyphs (the
 * solar phase, state 3 of 48 at 01:34 UTC), Jesse lit, the strip drawn with a glyph per Tetrad, the four Pentads
 * side by side on a desktop and two by two on a phone, that going somewhere is time travel (the stamp and the
 * NOW mark follow), and EARTH mode's dates. The PURE-mode text sweep, the sigils and the cursor are in
 * browser.test.js with the other screens; the reading itself is test/calendar.test.js.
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

const flat = (text) => text.replace(/\s+/g, ' ').trim();
/** The Nuclide's head: its term, its name, its note. */
const HEAD = '[".cal-n-term", ".cal-n-name", ".cal-n-note"].map((s) => document.querySelector(s).textContent)';
/** Each Tetrad row: its sync, owned or carried, the glyph's state, its name. */
const ROWS = '[...document.querySelectorAll(".cal-tetrad")].map((r) => [r.dataset.sync, r.classList.contains("owned"), r.querySelector(".cal-t-glyph").dataset.state, r.querySelector(".cal-t-name").textContent])';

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
const open = (query, viewport) => chrome.open(`${server.url}?${query}`, viewport);

test('CALENDAR on a desktop reads vector A: Lamech – Methuselah, five Tetrads with their yellow glyphs, Jesse lit', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=calendar&focus=6`, DESKTOP);
  try {
    assert.equal(await page.evaluate('document.documentElement.dataset.stamp'), STAMP_A);
    assert.deepEqual(await page.evaluate('[document.querySelector(".cal-head .title").textContent, document.querySelector(".cal-head .sub").textContent]').then((t) => t.map(flat)), ['CALENDAR', 'TETRADS OF 19η · 5η 5η 5η 4η']);
    assert.deepEqual(await page.evaluate(HEAD).then((t) => t.map(flat)), ['ε#7 · δ#2', 'Lamech – Methuselah', '4 TETRADS BEGIN IN IT · 4 819 – 4 822']);
    assert.deepEqual(await page.evaluate(ROWS), [
      ['4818', false, '3', 'NAHUM – LAMECH'],
      ['4819', true, '3', 'LAMECH – ADMIN'],
      ['4820', true, '3', 'ADMIN – JORIM'],
      ['4821', true, '3', 'JORIM – ESLI'],
      ['4822', true, '3', 'ESLI – METHUSELAH'],
    ]);
    // the glyphs are yellow (the Sun's), one per row and one per Tetrad over the strip
    assert.equal(await page.evaluate('[...document.querySelectorAll(".cal-t-glyph svg")].every((g) => g.classList.contains("sol") && g.dataset.state === "3")'), true);
    assert.equal(await page.evaluate('document.querySelectorAll(".cal-strip .cal-s-glyph").length'), 5);
    assert.equal(await page.evaluate('document.querySelectorAll(".cal-strip .cal-s-cell").length'), 95);
    assert.equal(await page.evaluate('document.querySelectorAll(".cal-strip .cal-s-cell.inside").length'), 77);
    assert.equal(await page.evaluate('document.querySelectorAll(".cal-strip .cal-s-cell.running").length'), 1);
    // Jesse lit, alone; the 77th shown as YHWH in the closing colour
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".cal-h.running")].map((c) => c.getAttribute("aria-label"))'), ['34η, Jesse, gift, now']);
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".cal-h.closing")].map((c) => [c.querySelector(".h-name").textContent, c.classList.contains("inside")])'), [['YHWH', false], ['YHWH', true]]);
    // the four Pentads side by side, and the Delta's thirteen Nuclides beside the calendar
    const tops = await page.evaluate('[...document.querySelectorAll(".cal-tetrad")][2].querySelectorAll(".cal-pentad").length && [...[...document.querySelectorAll(".cal-tetrad")][2].querySelectorAll(".cal-pentad")].map((p) => Math.round(p.getBoundingClientRect().top))');
    assert.equal(new Set(tops).size, 1, `one line of Pentads: ${tops}`);
    assert.equal(await page.evaluate('document.querySelectorAll(".cal-nuc").length'), 13);
    assert.equal(flat(await page.evaluate('document.querySelector(".cal-nuc.current").textContent')), 'ε#7LAMECH – METHUSELAH');
    const side = await page.evaluate('(() => { const a = document.querySelector(".cal-delta").getBoundingClientRect(); const m = document.querySelector(".cal-main").getBoundingClientRect(); return [a.left >= m.right, a.top < m.bottom]; })()');
    assert.deepEqual(side, [true, true]);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('CALENDAR on a phone: the Pentads two by two, the Delta below; EARTH mode says when', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=earth&screen=calendar&focus=6`, PHONE);
  try {
    const tops = await page.evaluate('[...[...document.querySelectorAll(".cal-tetrad")][2].querySelectorAll(".cal-pentad")].map((p) => Math.round(p.getBoundingClientRect().top))');
    assert.equal(new Set(tops).size, 2, `two lines of Pentads: ${tops}`);
    assert.equal(await page.evaluate('document.querySelector(".cal-delta").getBoundingClientRect().top > document.querySelector(".cal-main").getBoundingClientRect().bottom'), true);
    assert.equal(flat(await page.evaluate('document.querySelector(".cal-n-earth").textContent')), '⊕1 OCT 09:09 – 17 OCT 14:11');
    // Tetrad 4 819's Pentads: each about a day long, each a quarter Helion later in its day (SPEC 7.5)
    assert.deepEqual(
      await page.evaluate('[...document.querySelectorAll(".cal-tetrad")[1].querySelectorAll(".cal-p-earth")].map((e) => e.textContent)').then((t) => t.map(flat)),
      ['⊕SAT · 3 OCT 01:34', '⊕SUN · 4 OCT 02:50', '⊕MON · 5 OCT 04:05', '⊕TUE · 6 OCT 05:21'],
    );
    // every Earth text is in an .earth element
    assert.equal(await page.evaluate('[...document.querySelectorAll(".cal-h .h-earth")].every((e) => !e.hidden && /^\\d\\d:\\d\\d$/.test(e.textContent))'), true);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('going somewhere is time travel: ‹ ›, the shell\'s arrows, a Helion, a Nuclide of the Delta; NOW comes back', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=calendar&focus=6`, DESKTOP);
  const stamp = () => page.evaluate('document.documentElement.dataset.stamp');
  const name = () => page.evaluate('document.querySelector(".cal-n-name").textContent');
  try {
    await page.evaluate('document.querySelector(\'.cal-step[data-step="1"]\').click()');
    await page.settle();
    assert.deepEqual([await stamp(), await name()], ['α#6 β#4 γ#4 δ#2 ε#8 34η 29ι 8λ 8ν', 'Methuselah – Enoch']);
    assert.equal(await page.evaluate('document.querySelector(".now-mark").hidden'), false, 'away from the present');
    // the shell's arrow keys step the Nuclide, not the focus
    await page.key('ArrowLeft');
    await page.settle();
    await page.key('ArrowLeft');
    await page.settle();
    assert.deepEqual([await stamp(), await name()], ['α#6 β#4 γ#4 δ#2 ε#6 34η 29ι 8λ 8ν', 'Noah – Lamech']);
    assert.equal(await page.evaluate('document.getElementById("app").dataset.focus'), '6', 'the focus did not change');
    // a Helion: the finer terms are kept
    await page.evaluate('document.querySelector(\'.cal-h.inside[data-number="20"]\').click()');
    await page.settle();
    assert.equal(await stamp(), 'α#6 β#4 γ#4 δ#2 ε#6 20η 29ι 8λ 8ν');
    assert.equal(await page.evaluate('document.querySelector(".cal-h.running .h-name").textContent'), 'TERAH');
    // a Nuclide of the Delta
    await page.evaluate('document.querySelectorAll(".cal-nuc")[9].click()');
    await page.settle();
    assert.deepEqual([await stamp(), await name()], ['α#6 β#4 γ#4 δ#2 ε#10 20η 29ι 8λ 8ν', 'Jared – Mahalaleel']);
    // NOW brings the present back, and the calendar with it
    await page.evaluate('document.querySelector(".now-mark").click()');
    await page.settle();
    assert.deepEqual([await stamp(), await name()], [STAMP_A, 'Lamech – Methuselah']);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});
