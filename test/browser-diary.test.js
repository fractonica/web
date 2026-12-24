/**
 * The DIARY (a Delta printed as a paper diary) in a real browser: headless Chrome loads public/ from
 * tools/serve.mjs at SPEC vector A (?t=1791460800, zone UTC) and the page is asked what it shows, then its
 * settings are changed, it is stepped to the next Delta and its print is prepared and printed to a PDF.
 *
 * What only a browser can prove here: the settings and the preview laid out (beside each other on a desktop,
 * one above the other on a phone), the pages drawn as they come into view and not before, the jumps and the
 * page links going to a Nuclide's sheet, the 2-up orders shown as sides of sheets (the backs turned when asked),
 * that going to another Delta is time travel, and the print: one box per side of paper at its size, an @page
 * rule of that size, nothing else of the app printed, all of it taken away after. The reading and the
 * imposition themselves are test/diary.test.js; the PURE-mode sweep, the sigils and the cursor are in
 * browser.test.js with the other screens.
 *
 * Skipped, with the reason, when no Chrome is installed (set CHROME=).
 */
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';

import { CHROME, haveChrome, launchChrome } from '../tools/chrome.mjs';
import { startServer } from '../tools/serve.mjs';

const skip = haveChrome() ? false : `no browser at ${CHROME} (set CHROME=)`;
const VECTOR_A = 't=1791460800';
const PHONE = { width: 393, height: 852, timezone: 'UTC' };
const DESKTOP = { width: 1280, height: 800, timezone: 'UTC' };

const flat = (text) => text.replace(/\s+/g, ' ').trim();
const pause = (ms) => new Promise((done) => setTimeout(done, ms));
/** The pages drawn so far: [page number, kind]. */
const DRAWN = '[...document.querySelectorAll(".di-page svg.dp")].map((s) => [Number(s.dataset.page), s.dataset.kind])';
/** The @page rules the page's sheets hold. */
const PAGE_RULES = '[...document.styleSheets].flatMap((s) => { try { return [...s.cssRules]; } catch { return []; } }).filter((r) => r.cssText.startsWith("@page")).map((r) => r.cssText)';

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

test('DIARY on a desktop: δ#2 Delta Difracton, A5 pages as the book opens, drawn as they come into view', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=diary&focus=6`, DESKTOP);
  try {
    await page.evaluate('localStorage.removeItem("fractonica.diary"); true');
    assert.deepEqual(await page.evaluate('[document.querySelector(".di-head .title").textContent, document.querySelector(".di-head .sub").textContent]').then((t) => t.map(flat)), ['DIARY', '13 NUCLIDES · 53 TETRADS · 211 PENTADS · 478 PAGES']);
    assert.deepEqual(await page.evaluate('[".di-d-term", ".di-d-name", ".di-d-date"].map((s) => document.querySelector(s).textContent)').then((t) => t.map(flat)), ['δ#2', 'Delta Difracton', 'α#6 β#4 γ#4 δ#2']);
    // the defaults: A5, pages, a printer one side at a time (two batches, the backs last sheet first, upright),
    // medium headers, the solar glyph, edge tabs
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".di-side .gl-choice[aria-pressed=true]")].filter((b) => !b.closest("[hidden]")).map((b) => b.textContent)'), ['A5', 'PAGES', 'ONE SIDE AT A TIME', 'LAST SHEET FIRST', 'UPRIGHT', 'MEDIUM', 'SOLAR PHASE', 'EDGE TABS']);
    assert.equal(flat(await page.evaluate('document.querySelector(".di-summary").textContent')), '478 PAGES · A5 · 2 BATCHES OF 239 SIDES');
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".di-export")].filter((b) => !b.hidden).map((b) => b.textContent)').then((t) => t.map(flat)), ['EXPORT FRONTS · 1 / 2', 'EXPORT BACKS · 2 / 2']);
    // the settings beside the preview
    const side = await page.evaluate('(() => { const a = document.querySelector(".di-side").getBoundingClientRect(); const p = document.querySelector(".di-preview").getBoundingClientRect(); return [a.right <= p.left, a.top < p.bottom]; })()');
    assert.deepEqual(side, [true, true]);
    // the cover alone on the right, then two pages a spread: 240 leaves for 478 pages, A5's shape
    assert.equal(await page.evaluate('document.querySelectorAll(".di-leaf").length'), 240);
    assert.deepEqual(await page.evaluate('[...document.querySelector(".di-leaf").querySelectorAll(".di-page")].map((p) => p.className)'), ['di-page empty', 'di-page']);
    const ratio = await page.evaluate('(() => { const r = document.querySelector(".di-page[data-page=\'1\']").getBoundingClientRect(); return r.width / r.height; })()');
    assert.ok(Math.abs(ratio - 148 / 210) < 0.01, `an A5 page: ${ratio}`);
    // only the pages near the view are drawn
    const drawn = await page.evaluate(DRAWN);
    assert.deepEqual(drawn.slice(0, 3), [[1, 'cover'], [2, 'index'], [3, 'glossary']]);
    assert.ok(drawn.length < 30, `${drawn.length} pages drawn on opening`);
    // a jump goes to ε#7's sheet (page 227), which is then drawn; the index's link to it goes there too
    await page.evaluate('document.querySelector(".di-jump[data-page=\'227\']").click()');
    await pause(300);
    assert.equal(await page.evaluate('document.querySelector(".di-page[data-page=\'227\'] svg")?.dataset.kind'), 'nuclide');
    const top = await page.evaluate('document.querySelector(".di-page[data-page=\'227\']").getBoundingClientRect().top');
    assert.ok(top > -5 && top < 200, `ε#7's sheet at the top of the view (${top})`);
    // the Earth from the Moon (SPEC 19): the cover's mirrored pair at the Delta's start; ε#7's
    // sheet its path and the Earth's face where it starts; its first Pentad sheet the mirrored pair (one picture,
    // two discs side by side: twice as wide as tall, give or take the gap); its canvas page four one-stroke glyphs
    const earth = await page.evaluate(`(() => {
      const on = (n, q) => document.querySelector('.di-page[data-page="' + n + '"] ' + q);
      const pair = on(229, 'image.earth-face');
      return {
        cover: document.querySelectorAll('.di-page[data-page="1"] image.earth-face').length,
        frame: [!!on(227, '.sky .sky-cell'), !!on(227, '.sky image.earth-face')],
        pair: pair ? Math.round((10 * pair.width.baseVal.value) / pair.height.baseVal.value) / 10 : null,
        octant: on(230, 'svg') ? [...document.querySelectorAll('.di-page[data-page="230"] svg > g.g')].map((g) => g.querySelectorAll('path:not(.dot)').length) : null,
      };
    })()`);
    assert.deepEqual(earth, { cover: 1, frame: [true, true], pair: 2.1, octant: [4] });
    // a Pentad's page (the owner, 2026-12-15): 36 lines evenly spaced from the head's rule (the bands' heavier
    // lines among them), each Helion's name down the left margin; its canvas page: square cells, no numbers, no
    // CANVAS or OCTANT words
    const sheet = await page.evaluate(`(() => {
      const svgOf = (n) => document.querySelector('.di-page[data-page="' + n + '"] svg');
      const front = svgOf(229);
      const count = (q) => front.querySelectorAll(q).length;
      const hair = front.querySelector('path.l.p-hair').getAttribute('d').match(/M/g).length;
      const ys = [...front.querySelector('path.l.p-hair').getAttribute('d').matchAll(/M[\\d.]+ ([\\d.]+)/g)].map((m) => Number(m[1]));
      const steps = ys.slice(1).map((y, k) => y - ys[k]);
      const back = svgOf(230);
      const words = [...back.querySelectorAll('text:not(.tab-label)')].map((t) => t.textContent.trim());
      const closing = back.querySelector('path.l.p-closing')?.getAttribute('d').match(/h([\\d.]+)v([\\d.]+)/);
      return {
        lines: hair + count('path.l.p-soft') - 1 + count('path.l.p-ink'),
        pitch: Math.min(...steps.filter((d) => d > 0)) > 0,
        names: count('text[transform^="rotate(90"]'),
        numbers: words.filter((w) => /^\\d+$/.test(w) && Number(w) <= 77 && Number(w) !== 230),
        labels: words.filter((w) => /CANVAS|OCTANT/.test(w)),
        square: closing ? Number(closing[1]) === Number(closing[2]) : null,
      };
    })()`);
    assert.deepEqual(sheet, { lines: 36, pitch: true, names: sheet.names, numbers: [], labels: [], square: true });
    assert.ok(sheet.names >= 1 && sheet.names <= 5, `the names down the margin: ${sheet.names}`);
    // the jump goes there at once: the pages it passes are not drawn
    assert.ok((await page.evaluate(DRAWN)).length < 60, 'only the pages near the view are drawn');
    await page.evaluate('document.querySelector(".di-jump[data-page=\'2\']").click()');
    await pause(300);
    assert.equal(await page.evaluate('document.querySelectorAll(".di-page[data-page=\'2\'] .di-link").length'), 26, 'the index: a row and a tab per Nuclide');
    await page.evaluate('document.querySelector(".di-page[data-page=\'2\'] .di-link[aria-label=\'Go to page 443\']").click()');
    await pause(300);
    assert.ok(await page.evaluate('document.querySelector(".di-page[data-page=\'443\'] svg")?.dataset.kind') === 'nuclide');
    // the glossary's jump: eight pages of prose and figures, the names a 7 by 11 grid with YHWH closing
    await page.evaluate('document.querySelector(".di-jump[data-page=\'3\']").click()');
    await pause(300);
    assert.deepEqual(await page.evaluate('[3, 4, 5, 6].map((n) => document.querySelector(`.di-page[data-page="${n}"] svg`)?.dataset.kind)'), Array(4).fill('glossary'));
    assert.deepEqual(await page.evaluate('[document.querySelectorAll(".di-page[data-page=\'5\'] .gl-name").length, document.querySelector(".di-page[data-page=\'5\'] .gl-name.closing .gl-nm").textContent]'), [77, 'YHWH']);
    assert.equal(await page.evaluate('document.querySelectorAll(".di-page[data-page=\'4\'] .gl-ladder tbody tr").length'), 13);
    // the caption at the page's top keeps its line (no other screen's .gl-caption clips it)
    const caption = await page.evaluate('(() => { const c = getComputedStyle(document.querySelector(".di-page[data-page=\'5\'] .gl-caption")); return parseFloat(c.lineHeight) / parseFloat(c.fontSize); })()');
    assert.ok(caption >= 1.1, `the caption's line is ${caption} of its size`);
    // the Octant (pages 8 and 9): its map's 64 cells, 38 of them reached by this diary, each with its Helion
    await page.evaluate('document.querySelector(".di-page[data-page=\'9\']").scrollIntoView(); true');
    await pause(400);
    assert.deepEqual(await page.evaluate('[8, 9].map((n) => document.querySelector(`.di-page[data-page="${n}"] .gl-title`)?.textContent)').then((t) => t.map(flat)), ['THE OCTANT', 'THE OCTANT MAP']);
    assert.equal(await page.evaluate('document.querySelectorAll(".di-page[data-page=\'9\'] .dp-figure text.t-read.p-value").length'), 38);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('DIARY settings: smaller headers; cut & stack shows the sides of A4 sheets, backs turned on the long edge; they are remembered', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=diary&focus=6`, DESKTOP);
  try {
    await page.evaluate('localStorage.removeItem("fractonica.diary"); true');
    // small headers: a Pentad's largest text (its Helions' numbers) drawn at 0.6 of large, medium 0.75
    const numberSize = 'Math.max(...[...document.querySelectorAll(".di-page[data-page=\'13\'] svg text.t-read")].map((t) => Number(t.getAttribute("font-size"))))';
    await page.evaluate('document.querySelector(".di-jump[data-page=\'11\']").click()');
    await pause(300);
    const medium = await page.evaluate(numberSize);
    await page.evaluate('document.querySelector(".di-side [data-headers=\'small\']").click()');
    await page.settle();
    await pause(300);
    const small = await page.evaluate(numberSize);
    assert.ok(medium > 0 && Math.abs(small / medium - 0.6 / 0.75) < 0.01, `headers small ${small}, medium ${medium}`);
    await page.evaluate('document.querySelector(".di-side [data-order=\'stack\']").click()');
    await page.settle();
    assert.equal(flat(await page.evaluate('document.querySelector(".di-summary").textContent')), '480 PAGES · 120 SHEETS OF A4 · A5 ON A4 · 2 BATCHES OF 120 SIDES');
    assert.equal(await page.evaluate('document.querySelectorAll(".di-leaf").length'), 240);
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".di-leaf")].slice(0, 2).map((l) => [l.querySelector(".di-leaf-label").textContent, [...l.querySelectorAll(".di-page")].map((p) => Number(p.dataset.page)), l.classList.contains("turned")])').then((r) => r.map(([label, pages, turned]) => [flat(label), pages, turned])), [
      ['STACK 1 · SHEET 1 · FRONT', [1, 241], false],
      ['STACK 1 · SHEET 1 · BACK', [242, 2], false],
    ]);
    // a 2-up page is half the sheet: 148.5 × 210
    const ratio = await page.evaluate('(() => { const r = document.querySelector(".di-page[data-page=\'1\']").getBoundingClientRect(); return r.width / r.height; })()');
    assert.ok(Math.abs(ratio - 148.5 / 210) < 0.01, `half an A4: ${ratio}`);
    await page.evaluate('document.querySelector(".di-side [data-group=\'25\']").click()');
    // one side at a time: the backs turned as the stack goes back in; the steps, the trial sheet's back the last
    // page of the backs (last sheet first)
    await page.evaluate('document.querySelector(".di-side [data-feed=\'true\']").click()');
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".di-leaf")].slice(1, 2).map((l) => [[...l.querySelectorAll(".di-page")].map((p) => Number(p.dataset.page)), l.classList.contains("turned")])'), [[[52, 2], true]]);
    assert.match(flat(await page.evaluate('document.querySelector(".di-how").textContent')), /EXPORT THE FRONTS.*ONE SIDE.*BACK IN THE TRAY.*EXPORT THE BACKS.*THE LAST PAGE OF THE BACKS/);
    // two-sided: one PDF, the same turn read as the long edge
    await page.evaluate('document.querySelector(".di-side [data-printer=\'two\']").click()');
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".di-export")].filter((b) => !b.hidden).map((b) => b.textContent)').then((t) => t.map(flat)), ['EXPORT PDF']);
    assert.match(flat(await page.evaluate('document.querySelector(".di-how").textContent')), /TWO-SIDED, FLIP ON THE LONG EDGE/);
    // remembered: a fresh page opens with the same settings
    await page.evaluate('location.reload(); true');
    await pause(1500);
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll(".di-side .gl-choice[aria-pressed=true]")].filter((b) => !b.closest("[hidden]")).map((b) => b.textContent)'), ['A5', 'CUT & STACK', '25', 'TWO-SIDED', 'LONG EDGE', 'SMALL', 'SOLAR PHASE', 'EDGE TABS']);
    await page.evaluate('localStorage.removeItem("fractonica.diary"); true');
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('DIARY print: one box per side of paper at its size, a dashed line between its two pages, an @page rule, only the diary printed; all taken away after; EXPORT PDF prints once the Earths have loaded', { skip, timeout: 120000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=diary&focus=6`, DESKTOP);
  try {
    await page.evaluate('localStorage.setItem("fractonica.diary", JSON.stringify({ size: "a5", order: "fold", group: 4, turn: false })); location.reload(); true');
    await pause(1500);
    assert.deepEqual(await page.evaluate(PAGE_RULES), []);
    await page.evaluate('window.dispatchEvent(new Event("beforeprint")); true');
    assert.equal(await page.evaluate('document.body.classList.contains("diary-printing")'), true);
    assert.deepEqual(await page.evaluate(PAGE_RULES), ['@page { size: 297mm 210mm; margin: 0px; }']);
    assert.equal(await page.evaluate('document.querySelectorAll("#diary-print .dp-side").length'), 240);
    assert.equal(await page.evaluate('document.querySelectorAll("#diary-print .dp-page").length'), 480);
    // a signature of four sheets: its outer sheet's front holds its last page and its first
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll("#diary-print .dp-side")].slice(0, 2).map((s) => [...s.querySelectorAll(".dp")].map((p) => Number(p.dataset.page)))'), [[16, 1], [2, 15]]);
    // the index links to every Nuclide's sheet in the PDF
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll("#dp-page-2 .dp-link")].slice(0, 2).map((a) => a.getAttribute("href"))'), ['#dp-page-11', '#dp-page-11']);
    // every side of a sheet of two pages: the dashed line it is folded on, at its middle (the preview's)
    assert.deepEqual(await page.evaluate('[...document.querySelectorAll("#diary-print .dp-side")].map((s) => s.querySelectorAll(".dp-cut").length).filter((n) => n !== 1)'), []);
    assert.equal(await page.evaluate('document.querySelector("#diary-print .dp-cut").style.left'), '148.5mm');
    // printed: only the diary, at A4 landscape, one sheet side a PDF page
    await page.send('Emulation.setEmulatedMedia', { media: 'print' });
    assert.deepEqual(await page.evaluate('[getComputedStyle(document.querySelector("#app")).display, getComputedStyle(document.querySelector("#diary-print")).display]'), ['none', 'block']);
    const { data } = await page.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: false });
    const pdf = Buffer.from(data, 'base64').toString('latin1');
    assert.equal(pdf.match(/\/Type\s*\/Page\b/g)?.length, 240, 'a PDF page per side of paper');
    // the Earths: the cover's pair, a face on each Nuclide's sheet, a pair on each Pentad's (an image and its mask each)
    assert.equal(pdf.match(/\/Subtype\s*\/Image\b/g)?.length, 2 * (1 + 13 + 221), 'every Earth printed');
    // a page smaller than the paper (a printer's margins: 4 mm here): each side scaled to fit it, so that none runs
    // its last millimetres onto a page of its own (the owner, 2026-12-15: "extra blank pages"; at the paper's
    // size 4 mm margins printed 480 pages for 240 sides)
    // (important: the print lays its box out again, its own @page rule last)
    const MARGINS = '[...document.styleSheets].find((s) => (s.href ?? "").endsWith("styles/diary.css"))';
    await page.evaluate(`${MARGINS}.insertRule('@page { margin: 4mm !important; }', ${MARGINS}.cssRules.length); true`);
    const small = Buffer.from((await page.send('Page.printToPDF', { preferCSSPageSize: true, printBackground: false })).data, 'base64').toString('latin1');
    await page.evaluate(`(() => { const sheet = ${MARGINS}; const k = [...sheet.cssRules].findIndex((r) => r.cssText.includes('4mm')); if (k >= 0) sheet.deleteRule(k); return true; })()`);
    assert.equal(small.match(/\/Type\s*\/Page\b/g)?.length, 240, 'a page per side of paper, with margins too');
    const box = pdf.match(/\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/);
    assert.ok(box && Math.abs(Number(box[1]) - (297 / 25.4) * 72) < 1 && Math.abs(Number(box[2]) - (210 / 25.4) * 72) < 1, `A4 landscape: ${box?.[0]}`);
    await page.send('Emulation.setEmulatedMedia', { media: '' });
    await page.evaluate('window.dispatchEvent(new Event("afterprint")); true');
    assert.deepEqual(await page.evaluate('[!!document.querySelector("#diary-print"), document.body.classList.contains("diary-printing")]'), [false, false]);
    assert.deepEqual(await page.evaluate(PAGE_RULES), []);
    // EXPORT, one side at a time: two batches, the fronts and then the backs (the last sheet first), each its own
    // PDF named for it; the browser's print is asked only once every Earth in the batch has loaded (asked at once,
    // Chrome printed the two the preview had drawn, 2026-12-15). The print stubbed: what it would take.
    await page.evaluate(`(() => {
      window.__loaded = 0;
      document.addEventListener('load', (event) => { if (event.target.closest?.('#diary-print')) window.__loaded += 1; }, true);
      window.print = () => {
        const sides = [...document.querySelectorAll('#diary-print .dp-side')];
        window.__printed = {
          loaded: window.__loaded,
          earths: document.querySelectorAll('#diary-print image').length,
          sides: sides.length,
          faces: [...new Set(sides.map((side) => side.dataset.side))],
          first: [...sides[0].querySelectorAll('.dp')].map((p) => Number(p.dataset.page)),
          title: document.title,
        };
      };
      return true;
    })()`);
    const printBatch = async (batch) => {
      await page.evaluate(`window.__loaded = 0; window.__printed = null; document.querySelector('.di-export[data-batch="${batch}"]').click(); true`);
      assert.equal(await page.evaluate(`document.querySelector('.di-export[data-batch="${batch}"]').getAttribute('aria-busy')`), 'true');
      let printed = null;
      for (let k = 0; k < 100 && !printed; k += 1) {
        await pause(100);
        printed = await page.evaluate('window.__printed');
      }
      assert.ok(printed, `${batch}: printed`);
      assert.equal(printed.loaded, printed.earths, `${batch}: the print asked once its Earths had loaded`);
      await page.evaluate('window.dispatchEvent(new Event("afterprint")); true');
      assert.equal(await page.evaluate('!!document.querySelector("#diary-print")'), false);
      return printed;
    };
    const fronts = await printBatch('fronts');
    const backs = await printBatch('backs');
    assert.deepEqual([fronts.sides, fronts.faces, backs.sides, backs.faces], [120, ['front'], 120, ['back']]);
    assert.equal(fronts.earths + backs.earths, 235, 'every Earth in one batch or the other');
    // the fronts from the first sheet's (its last page and its first), the backs from the last sheet's
    assert.deepEqual(fronts.first, [16, 1]);
    const lastBack = await page.evaluate('[...[...document.querySelectorAll(".di-leaf.back")].at(-1).querySelectorAll(".di-page")].map((p) => Number(p.dataset.page))');
    assert.deepEqual(backs.first, lastBack);
    assert.deepEqual([fronts.title, backs.title], ['Fractonica diary δ#2 · fronts 1 of 2', 'Fractonica diary δ#2 · backs 2 of 2']);
    assert.match(await page.evaluate('document.title'), /^Fractonica · δ#2/, 'the title back after the print');
    await page.evaluate('localStorage.removeItem("fractonica.diary"); true');
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
});

test('DIARY on a phone: the settings above the preview; › goes to the next Delta (time travel); EARTH says when', { skip, timeout: 60000 }, async () => {
  const page = await open(`${VECTOR_A}&mode=pure&screen=diary&focus=6`, PHONE);
  try {
    const stacked = await page.evaluate('(() => { const a = document.querySelector(".di-side").getBoundingClientRect(); const p = document.querySelector(".di-preview").getBoundingClientRect(); return a.bottom <= p.top; })()');
    assert.equal(stacked, true);
    await page.evaluate('document.querySelector(".cal-step[data-step=\'1\']").click()');
    await page.settle();
    assert.deepEqual(await page.evaluate('[".di-d-term", ".di-d-name"].map((s) => document.querySelector(s).textContent)').then((t) => t.map(flat)), ['δ#3', 'Delta Trifracton']);
    assert.match(await page.evaluate('location.search'), /at=/, 'time travel: the cursor moved');
    assert.equal(await page.evaluate('document.querySelector(".now-mark").hidden'), false);
    await page.evaluate('document.querySelector(".cal-step[data-step=\'-1\']").click()');
    await page.settle();
    assert.equal(flat(await page.evaluate('document.querySelector(".di-d-term").textContent')), 'δ#2');
    assert.equal(await page.evaluate('document.querySelector(".di-d-earth").hidden'), true);
    assert.deepEqual(page.problems(), []);
  } finally {
    await page.close();
  }
  const earth = await open(`${VECTOR_A}&mode=earth&screen=diary&focus=6`, PHONE);
  try {
    assert.match(flat(await earth.evaluate('document.querySelector(".di-d-earth").textContent')), /^⊕ \d+ [A-Z]{3} 2026 – \d+ [A-Z]{3} 2027$/);
    assert.equal(await earth.evaluate('document.querySelector(".di-d-earth").hidden'), false);
    assert.deepEqual(earth.problems(), []);
  } finally {
    await earth.close();
  }
});
