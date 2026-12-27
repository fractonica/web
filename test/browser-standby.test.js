/**
 * The screen saver and standby in headless Chrome, with Chrome's OWN FAKE camera and microphone (tools/chrome.mjs
 * FAKE_CAMERA: a turning test picture and a beep; every stream a page here opens is held to be one of them) and a
 * clock that can be moved: one whole capture (the countdown, its clicks, the film, the file read back: how long it is,
 * its size, the strip, the bell), the list with play, save and delete, the square button, NOT THIS ONE, a camera
 * refused, a page that is not secure, a full storage, a pinned page, and a press that ends the saver and does nothing
 * else.
 *
 * Pictures and the film go to build/standby/ (ignored by git): look at them.
 *
 * Skipped, with the reason, when no Chrome is installed (set CHROME=).
 */
import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';

import { Unit } from '../public/lib/fractonica.js';
import { blinkStarts, blinksLeft, flavonStart, nextCapture } from '../public/app/standby/standby-plan.js';
import { PLACES, VARIANTS } from '../public/app/saver/saver-places.js';
import { CHROME, FAKE_CAMERA, haveChrome, launchChrome } from '../tools/chrome.mjs';
import { startServer } from '../tools/serve.mjs';
import { A, cat, frc } from './helpers.js';

const skip = haveChrome() ? false : `no browser at ${CHROME} (set CHROME=)`;
const OUT = fileURLToPath(new URL('../build/standby/', import.meta.url));
const PHONE = { width: 393, height: 852, scale: 2, timezone: 'UTC' };
const DESKTOP = { width: 1280, height: 800, scale: 1, timezone: 'UTC' };
/** An Earth unit, date or clock time (test/browser.test.js has the same rule for the screens). */
const EARTH_TEXT = /⊕|\b(?:UTC|GMT|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|MON|TUE|WED|THU|FRI|SAT|SUN)\b|\b\d{1,2}:\d{2}\b|\b\d+\s?(?:s|sec|min|h|MB|KB|km)\b|\b20\d\d\b/;
const ms = (t) => Number(t / 1000n);
const pause = (time) => new Promise((done) => setTimeout(done, time));
const flat = (s) => s.replace(/[\s\u00a0\u2009\u202f]+/g, ' ').trim();

/** The first capture after vector A, 35η's ascent, and the next that is chosen at first, its descent. */
const ASCENT = nextCapture(frc, cat, A, new Set(['ascent', 'descent']));
const DESCENT = nextCapture(frc, cat, ASCENT.at, new Set(['ascent', 'descent']));

let server;
let chrome;

before(async () => {
  if (skip) return;
  mkdirSync(OUT, { recursive: true });
  server = await startServer({ port: 0, quiet: true });
  chrome = await launchChrome({ args: [...FAKE_CAMERA, '--host-resolver-rules=MAP fractonica.example 127.0.0.1'] });
});
after(async () => {
  await chrome?.close();
  await server?.close();
});

/**
 * Runs before the page: Date.now starts at `from` and can be moved (`moveClock`), and what a test cannot hear or see is
 * noted in `spy`: every stream, every click laid out, the locks, the countdown's readings.
 */
const watched = (from, more = '') => `(() => {
  const real = Date.now.bind(Date);
  let shift = ${ms(from)} - real();
  Date.now = () => real() + shift;
  window.slipClock = (by) => { shift += by; }; // nobody is told, and it is no touch
  window.moveClock = (to) => { shift += to - Date.now(); document.dispatchEvent(new Event('visibilitychange')); };
  const spy = (window.spy = { streams: [], asked: 0, clicks: [], bells: 0, locks: 0, whole: 0, blinks: [] });
  const media = navigator.mediaDevices;
  if (media) {
    const open = media.getUserMedia.bind(media);
    media.getUserMedia = async (wants) => {
      spy.asked += 1;
      const stream = await open(wants);
      spy.streams.push(stream.getTracks());
      return stream;
    };
  }
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (at) { spy.clicks.push(at); return start.call(this, at); };
  const ring = OscillatorNode.prototype.start;
  OscillatorNode.prototype.start = function (at) { spy.bells += 1; return ring.call(this, at); };
  if (window.WakeLock) { const lock = WakeLock.prototype.request; WakeLock.prototype.request = function (kind) { spy.locks += 1; return lock.call(this, kind); }; }
  const whole = Element.prototype.requestFullscreen;
  Element.prototype.requestFullscreen = function (options) { spy.whole += 1; return whole.call(this, options); };
  addEventListener('DOMContentLoaded', () => new MutationObserver(() => {
    const element = document.querySelector('.capture-blinks');
    const text = element && !document.querySelector('.capture').hidden ? element.textContent : '';
    if (text && spy.blinks.at(-1)?.[1] !== text) spy.blinks.push([Date.now(), text]);
  }).observe(document, { subtree: true, childList: true, characterData: true }));
  ${more}
})()`;

/** Open a page whose clock starts at `from`; the console must stay clean, every stream a fake one and switched off. */
async function withPage({ query = 'mode=pure&screen=now&focus=6', from = ASCENT.counts - 60_000_000n, viewport = PHONE, more = '', base = server.url, keep = false }, body) {
  const page = await chrome.open(`${base}?${query}`, { ...viewport, script: watched(from, more) });
  try {
    assert.equal(page.ready, true);
    await body(page);
    const tracks = await page.evaluate('spy.streams.flat().map((track) => [track.label, track.readyState])');
    for (const [label, state] of tracks) {
      assert.match(label, /fake/i, 'only Chrome\'s fake devices are ever opened');
      assert.equal(state, 'ended', `${label}: switched off`);
    }
    assert.deepEqual(page.problems(), [], 'the console stayed clean');
  } finally {
    if (!keep) await page.evaluate("localStorage.clear(), new Promise((done) => { const gone = indexedDB.deleteDatabase('fractonica'); gone.onsuccess = gone.onerror = gone.onblocked = () => done(true); })").catch(() => {});
    await page.close();
  }
}

/** Wait until `expression` is truthy in the page. */
async function until(page, expression, limit = 20000) {
  const end = Date.now() + limit;
  while (Date.now() < end) {
    const value = await page.evaluate(expression);
    if (value) return value;
    await pause(40);
  }
  assert.fail(`not within ${limit} ms: ${expression}`);
}
/** Press what `selector` finds, with the mouse, in its middle. */
async function press(page, selector) {
  const at = await page.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(selector)}); e.scrollIntoView({ block: 'center' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
  await page.click(...at);
}
const ON = '[aria-label="Standby on"]';
const START = '.sb-start';
const shown = (selector) => `(() => { const e = document.querySelector(${JSON.stringify(selector)}); return !!e && !e.hidden && e.getClientRects().length > 0; })()`;
const words = (selector) => `document.querySelector(${JSON.stringify(selector)}).innerText`;
/** Every word a person or a screen reader can meet in the layers. */
const SAID = `[document.querySelector('#layers').innerText, document.title, ...[...document.querySelectorAll('.standby-mark, #layers *')].flatMap((e) => [e.getAttribute('aria-label'), e.getAttribute('title')])].filter(Boolean).join('\\n')`;

async function openPanel(page) {
  await press(page, '.standby-mark');
  await until(page, shown('.standby-panel'));
}
async function switchOn(page) {
  await openPanel(page);
  await press(page, ON);
  await until(page, 'spy.streams.length === 1 && spy.streams[0].every((track) => track.readyState === "ended")');
}

/* ------------------------------------------------------------------------- */

test('a whole capture: 65 Blinks counted with a click each, the film, its file, and the saver again', { skip, timeout: 240000 }, async () => {
  await withPage({ from: ASCENT.counts - 25_000_000n }, async (page) => {
    await openPanel(page);
    await page.evaluate("(() => { const name = document.querySelector('.sb-name'); name.value = ' Kitchen '; name.dispatchEvent(new Event('change')); })()");
    await press(page, ON);
    // the switch asks for the camera while somebody is there, and lets it go
    await until(page, 'spy.streams.length === 1 && spy.streams[0].every((track) => track.readyState === "ended")');
    assert.match(flat(await page.evaluate(words('.sb-next'))), /^35η David ASCENT in 3λ( \d+ν)?$/);
    assert.ok((await page.evaluate('spy.locks')) > 0, 'the screen stays on');
    await press(page, START);
    await until(page, shown('.saver'));
    assert.equal(await page.evaluate('spy.whole'), 1, 'started by a press: the whole screen is asked for');

    // the countdown takes the saver's place by itself
    await until(page, shown('.capture-count'), 60000);
    assert.equal(await page.evaluate(shown('.saver')), false);
    assert.equal(flat(await page.evaluate(words('.capture-who'))), `35η David ASCENT ${ASCENT.stamp}`);
    await pause(5000);
    await page.screenshot(`${OUT}countdown-phone-pure.png`);
    assert.doesNotMatch(await page.evaluate(SAID), EARTH_TEXT);

    await until(page, shown('.capture-film'), 40000);
    await pause(9000);
    await page.screenshot(`${OUT}film-phone-pure.png`);
    assert.equal(await page.evaluate('spy.streams.length'), 2);
    assert.match(flat(await page.evaluate(words('.capture-distance'))), /^in \d+ν$/);
    assert.doesNotMatch(await page.evaluate(SAID), EARTH_TEXT);
    await until(page, shown('.saver'), 90000);
    assert.equal(await page.evaluate(shown('.capture')), false);
    assert.ok(await page.evaluate('spy.streams[1].every((track) => track.readyState === "ended")'), 'the camera is off');

    // what was counted: 65 ... 1, each reading the core's for its instant (or the one before: a frame late)
    const counted = await page.evaluate('spy.blinks');
    const starts = blinkStarts(frc, cat, ASCENT.counts, ASCENT.films);
    assert.equal(flat(counted[0][1]), '65ν');
    assert.equal(flat(counted.at(-1)[1]), '1ν');
    assert.ok(counted.length > 50, `${counted.length} of 65 readings were seen`);
    for (const [at, text] of counted) {
      const t = BigInt(at) * 1000n;
      const right = [t, t - 400_000n].filter((when) => when >= ASCENT.counts && when < ASCENT.films).map((when) => blinksLeft(frc, cat, when, ASCENT.films).text);
      assert.ok(right.includes(flat(text)), `${text} at ${at}: ${right}`);
    }
    // a click for each Blink, where the core says it begins; the first may have gone by when the layer opened
    const clicks = await page.evaluate('spy.clicks');
    assert.ok(clicks.length >= 60 && clicks.length <= 65, `${clicks.length} clicks`);
    const last = starts.slice(-clicks.length);
    clicks.slice(2).forEach((at, k) => {
      const wanted = Number(last[k + 2] - last[1]) / 1e6;
      assert.ok(Math.abs(at - clicks[1] - wanted) < 0.002, `click ${k + 2}: ${at - clicks[1]} s, wanted ${wanted}`);
    });
    assert.equal(await page.evaluate('spy.bells'), 4, 'one bell of four partials');

    // the file, read back
    const read = await page.evaluate(
      `(async () => {
        const { createShelf } = await import(new URL('app/standby/story-shelf.js', document.baseURI));
        const { createBand } = await import(new URL('app/standby/story-band.js', document.baseURI));
        const { load } = await import(new URL('lib/fractonica.js', document.baseURI));
        const frc = await load();
        const [story, ...others] = await createShelf().list();
        const { blob, ...rest } = story;
        const video = document.createElement('video');
        video.muted = true;
        video.src = URL.createObjectURL(blob);
        await new Promise((done, no) => { video.onloadeddata = done; video.onerror = () => no(new Error(video.error.message)); });
        const { videoWidth: width, videoHeight: height, duration } = video;
        const canvas = Object.assign(document.createElement('canvas'), { width, height });
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        const band = createBand(frc, frc.saros141);
        const strip = Math.round((height * 84) / 804);
        const looks = [];
        for (const second of [2, 12, 30, 38]) {
          video.currentTime = second;
          await new Promise((done) => (video.onseeked = done));
          await new Promise((done) => setTimeout(done, 100));
          ctx.drawImage(video, 0, 0);
          const got = ctx.getImageData(0, 0, width, strip).data;
          const face = ctx.getImageData(0, strip, width, height - strip).data;
          // the strip as it is drawn for the instants about that second: the nearest of them
          const own = Object.assign(document.createElement('canvas'), { width, height: strip });
          const pen = own.getContext('2d', { willReadFrequently: true });
          let best = Infinity, light = 0;
          for (let late = -1500; late <= 1500; late += 150) {
            pen.drawImage(band(${ASCENT.films}n + BigInt(second * 1e6 + late * 1000), width), 0, 0);
            const want = pen.getImageData(0, 0, width, strip).data;
            let off = 0; light = 0;
            for (let k = 0; k < want.length; k += 4) { off += Math.abs(want[k + 1] - got[k + 1]); if (got[k + 1] > 120) light += 1; }
            best = Math.min(best, off / (want.length / 4));
          }
          let sum = 0, square = 0;
          for (let k = 0; k < face.length; k += 4) { sum += face[k + 1]; square += face[k + 1] ** 2; }
          const n = face.length / 4;
          looks.push({ second, off: best, light, spread: Math.sqrt(square / n - (sum / n) ** 2) });
          if (second === 30) looks.picture = canvas.toDataURL('image/png');
        }
        // the sound: how much of the bell's own note there is, second by second
        const context = new OfflineAudioContext(1, 48000, 48000);
        const heard = await context.decodeAudioData(await blob.arrayBuffer());
        const samples = heard.getChannelData(0), rate = heard.sampleRate;
        const note = [];
        for (let from = 0; from + rate / 2 <= samples.length; from += rate / 2) {
          let re = 0, im = 0;
          for (let k = 0; k < rate / 2; k += 1) { const a = (2 * Math.PI * 523.25 * k) / rate; re += samples[from + k] * Math.cos(a); im += samples[from + k] * Math.sin(a); }
          note.push((2 * Math.hypot(re, im)) / (rate / 2));
        }
        const bytes = new Uint8Array(await blob.arrayBuffer());
        let text = '';
        for (let k = 0; k < bytes.length; k += 32768) text += String.fromCharCode(...bytes.subarray(k, k + 32768));
        return { story: rest, others: others.length, width, height, duration, looks, picture: looks.picture, note, heard: heard.duration, file: btoa(text) };
      })()`,
    );
    const { story } = read;
    writeFileSync(`${OUT}story.${story.type.startsWith('video/mp4') ? 'mp4' : 'webm'}`, Buffer.from(read.file, 'base64'));
    writeFileSync(`${OUT}story-frame.png`, Buffer.from(read.picture.split(',')[1], 'base64'));
    console.log(`# story: ${story.type}, ${read.width} x ${read.height}, ${read.duration} s, ${story.size} bytes; strip off by ${read.looks.map(({ off }) => off.toFixed(1)).join(' ')} of 255`);
    const long = Number(ASCENT.ends - ASCENT.films) / 1e6;
    assert.equal(read.others, 0, 'one story');
    assert.deepEqual([story.name, story.title, story.event, story.stamp, story.time], ['Kitchen', '35η David', 'ascent', ASCENT.stamp, String(ASCENT.at)]);
    assert.ok([...new Intl.Segmenter().segment(story.emoji)].length === 1, story.emoji);
    assert.ok(Math.abs(story.seconds - long) < 1.5, `${story.seconds} s of ${long}`);
    if (Number.isFinite(read.duration)) assert.ok(Math.abs(read.duration - long) < 1.5, `the file lasts ${read.duration} s of ${long}`);
    assert.ok(Math.abs(read.heard - long) < 1.5, `its sound lasts ${read.heard} s of ${long}`);
    assert.equal(story.size, Buffer.from(read.file, 'base64').length);
    assert.ok(story.size > 200_000 && story.size < 40_000_000, `${story.size} bytes`);
    assert.ok(read.width >= 540 && read.width <= 720 && Math.abs(read.height / read.width - 804 / 360) < 0.01, `${read.width} x ${read.height}`);
    for (const { second, off, light, spread } of read.looks) {
      assert.ok(off < 8, `second ${second}: the strip is off by ${off} of 255`);
      assert.ok(light > 300, `second ${second}: the strip bears writing (${light} light pixels)`);
      assert.ok(spread > 10, `second ${second}: the camera's picture is there (${spread})`);
    }
    // the bell stands at the event, a Flavon into the film, and nowhere else
    const event = Number(ASCENT.at - ASCENT.films) / 1e6;
    const loudest = Math.max(...read.note);
    assert.ok(Math.abs(read.note.indexOf(loudest) / 2 - event) < 1.5, `the bell at ${read.note.indexOf(loudest) / 2} s, the event at ${event} s`);
    const elsewhere = Math.max(...read.note.filter((_, k) => k / 2 < event - 1.5 || k / 2 > event + 2.5));
    assert.ok(loudest > 0.03 && loudest > 8 * elsewhere, `the bell's note: ${loudest} at the event, at most ${elsewhere} elsewhere`);

    // a press on the saver: the panel stands there as it was left, with the story in it
    await page.click(200, 400);
    await until(page, `!${shown('.saver')}`);
    await until(page, shown('.sb-story'));
    await page.evaluate("document.querySelector('.sb-story').scrollIntoView()");
    assert.match(flat(await page.evaluate(words('.sb-story'))), /35η David ASCENT Kitchen δ#2 ε#7 35η 0ι PLAY SAVE DELETE$/);
    assert.doesNotMatch(await page.evaluate(SAID), EARTH_TEXT);
    await pause(300);
    await page.screenshot(`${OUT}panel-story-phone-pure.png`);

    // PLAY, over the page
    await press(page, '.sb-story [aria-label^="Play"]');
    await until(page, `${shown('.player')} && document.querySelector('.player video').currentTime > 0.5`);
    await page.screenshot(`${OUT}player-phone-pure.png`);
    assert.doesNotMatch(await page.evaluate(SAID), EARTH_TEXT);
    const strip = await page.evaluate("(() => { const r = document.querySelector('.player-video').getBoundingClientRect(); const c = document.querySelector('.player-close').getBoundingClientRect(); return [c.top, r.top + (r.height * 84) / 804]; })()");
    assert.ok(strip[0] > strip[1], 'CLOSE does not lie over the strip');
    await page.key('Escape');
    await until(page, `!${shown('.player')}`);
    assert.equal(await page.evaluate(shown('.standby-panel')), true, 'Escape closes the player alone');

    // SAVE, a real file
    const folder = `${OUT}saved`;
    rmSync(folder, { recursive: true, force: true });
    mkdirSync(folder);
    await page.send('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: folder });
    await press(page, '.sb-story [aria-label^="Save"]');
    const name = /^fractonica-d2-e7-35h-0i-ascent\.(mp4|webm)$/;
    for (let k = 0; k < 200 && !readdirSync(folder).some((file) => name.test(file)); k += 1) await pause(50);
    const saved = readdirSync(folder).find((file) => name.test(file));
    assert.ok(saved, `saved: ${readdirSync(folder)}`);
    await pause(300);
    assert.equal(statSync(`${folder}/${saved}`).size, story.size);
    assert.ok(readFileSync(`${folder}/${saved}`).equals(Buffer.from(read.file, 'base64')), 'the file as it was filmed');

    // DELETE: a first press asks, a second deletes
    await press(page, '.sb-story [aria-label^="Delete"]');
    assert.equal(flat(await page.evaluate('document.querySelector(".sb-story .sure").innerText')), 'YES, DELETE');
    await pause(300);
    assert.equal(await page.evaluate('document.querySelectorAll(".sb-story").length'), 1);
    await press(page, '.sb-story .sure');
    await until(page, 'document.querySelectorAll(".sb-story").length === 0');
    assert.equal(await page.evaluate("import(new URL('app/standby/story-shelf.js', document.baseURI)).then(({ createShelf }) => createShelf().list()).then((stories) => stories.length)"), 0);
  });
});

test('come late, ended early by the square button; NOT THIS ONE; the stories are there after a reload', { skip, timeout: 150000 }, async () => {
  const query = 'mode=earth&screen=wave&focus=6';
  await withPage({ query, viewport: DESKTOP, keep: true }, async (page) => {
    await switchOn(page);
    assert.match(flat(await page.evaluate(words('.sb-next'))), /ASCENT in 4λ( \d+ν)? ⊕ 12:56:12$/, 'Earth mode adds the clock time');
    await page.key('Escape');
    assert.equal(await page.evaluate(shown('.standby-panel')), false);
    assert.equal(await page.evaluate('document.activeElement.className'), 'standby-mark lit', 'the keyboard is back at the mark');
    // in the middle of the countdown (D13): it goes on from there
    await page.evaluate(`moveClock(${ms(ASCENT.films) - 8000})`);
    await until(page, shown('.capture-count'));
    const first = Number.parseInt(await until(page, 'spy.blinks[0]?.[1]'), 10);
    assert.ok(first >= 20 && first <= 26, `${first}ν left`);
    await page.screenshot(`${OUT}countdown-desktop-earth.png`);
    await until(page, shown('.capture-film'), 30000);
    await pause(4000);
    await page.screenshot(`${OUT}film-desktop-earth.png`);
    await press(page, '.capture-stop');
    await until(page, shown('.saver'));
    assert.ok(await page.evaluate('spy.streams[1].every((track) => track.readyState === "ended")'));

    // the next event, let pass: the camera goes off, the saver was up and is again
    await page.evaluate(`moveClock(${ms(DESCENT.films) - 9000})`);
    await until(page, shown('.capture-count'));
    assert.match(flat(await page.evaluate(words('.capture-who'))), /^35η David DESCENT/);
    await press(page, '.capture-pass');
    await until(page, shown('.saver'));
    await page.evaluate(`moveClock(${ms(DESCENT.at) - 3000})`);
    await pause(500);
    assert.equal(await page.evaluate(shown('.capture')), false, 'it is not begun again');
    await page.key('x');
    await until(page, `!${shown('.saver')}`);
    await openPanel(page);
    await until(page, shown('.sb-story'));
    await pause(200);
    await page.screenshot(`${OUT}panel-story-desktop-earth.png`);
  });
  // a new page of the same browser: standby is still on (and silent until a press), the story is there
  await withPage({ query, viewport: DESKTOP, from: DESCENT.counts + 60_000_000n }, async (page) => {
    assert.equal(await page.evaluate('document.querySelector(".standby-mark").classList.contains("lit")'), true);
    await openPanel(page);
    await until(page, shown('.sb-story'));
    const seconds = await page.evaluate("import(new URL('app/standby/story-shelf.js', document.baseURI)).then(({ createShelf }) => createShelf().list()).then(([story]) => story.seconds)");
    assert.ok(seconds > 2 && seconds < 15, `${seconds} s`);
    assert.equal(await page.evaluate('spy.asked'), 0, 'the camera is not opened before it is needed');
    await press(page, '.sb-story [aria-label^="Play"]');
    await until(page, `${shown('.player')} && document.querySelector('.player video').currentTime > 0.5`);
    await page.screenshot(`${OUT}player-desktop-earth.png`);
    await press(page, '.player-close');
    await until(page, `!${shown('.player')}`);
  });
});

test('between the film\'s start and the event it films at once, and ends where it would have', { skip, timeout: 90000 }, async () => {
  await withPage({}, async (page) => {
    await switchOn(page);
    await page.evaluate(`moveClock(${ms(ASCENT.at) - 4000})`);
    await until(page, shown('.capture-film'));
    assert.deepEqual(await page.evaluate('spy.blinks'), [], 'nothing is counted any more');
    // the film goes on past the event; the end is moved near
    await until(page, `Date.now() > ${ms(ASCENT.at) + 1500}`);
    await page.evaluate(`moveClock(${ms(ASCENT.ends) - 1000})`);
    await until(page, shown('.saver'));
    // hidden pages film nothing, and what came too late is let pass
    await page.evaluate(`moveClock(${ms(DESCENT.at) + 1000})`);
    await pause(500);
    assert.equal(await page.evaluate(shown('.capture')), false);
    assert.equal(await page.evaluate('spy.streams.length'), 2);
  });
});

test('the saver: it comes after three Flavons; a press or a key ends it and does nothing else', { skip, timeout: 120000 }, async () => {
  await withPage({ viewport: DESKTOP, query: 'mode=pure&screen=now&focus=6', from: A }, async (page) => {
    const state = 'JSON.stringify([document.querySelector("#app").dataset.screen, document.querySelector(".mode-toggle").textContent, location.search, document.documentElement.dataset.stamp?.split(" ").slice(0, 3)])';
    // the LADDER's sigil, which is under the saver
    const sigil = await page.evaluate('(() => { const r = document.querySelector(".sigil-button[data-screen=ladder]").getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()');
    const was = await page.evaluate(state);
    for (const end of [() => page.click(...sigil), () => page.key('ArrowRight'), () => page.key('Escape'), () => page.key('m')]) {
      await openPanel(page);
      await press(page, START);
      await until(page, shown('.saver'));
      await pause(120);
      await end();
      await until(page, `!${shown('.saver')}`);
      await pause(600);
      assert.equal(await page.evaluate(shown('.standby-panel')), true, 'the panel stands there as it was');
      assert.equal(await page.evaluate(state), was, 'nothing else happened');
      assert.equal(await page.evaluate('document.activeElement.className'), 'caps gl-choice sb-start', 'the keyboard is where it was');
      await page.key('Escape');
      assert.equal(await page.evaluate(shown('.standby-panel')), false);
    }
    // the tab answers again
    await page.click(...sigil);
    await until(page, `${state} !== ${JSON.stringify(was)}`);
    assert.equal(await page.evaluate('spy.asked'), 0, 'the saver has nothing to do with the camera');

    // a press beside the panel closes it, and does nothing else
    const there = await page.evaluate(state);
    await openPanel(page);
    await page.click(1000, 400);
    assert.equal(await page.evaluate(shown('.standby-panel')), false);
    assert.equal(await page.evaluate(state), there);

    // with standby on it comes by itself, three Flavons after the last touch
    await openPanel(page);
    await press(page, ON);
    await until(page, 'spy.streams.length === 1 && spy.streams[0].every((track) => track.readyState === "ended")');
    const threeFlavons = ms(cat.cycleByIndex(frc.unitLevel(Unit.FLAVON), 3n).start - cat.cycleByIndex(frc.unitLevel(Unit.FLAVON), 0n).start);
    const look = 'document.querySelector(\'[data-event="peak"]\').click()'; // a pass of the page without a touch
    await page.evaluate(`slipClock(${threeFlavons - 8000}), ${look}`);
    await pause(300);
    assert.equal(await page.evaluate(shown('.saver')), false, 'not before');
    await page.evaluate(`slipClock(8000), ${look}`);
    await until(page, shown('.saver'));
    assert.equal(await page.evaluate('spy.whole'), 4, 'nobody pressed: the whole screen is not asked for');
    await page.key('x');
    await until(page, `!${shown('.saver')}`);
  });
});

test('the saver runs: two Flavons a picture, dark in the last three seconds, the next one elsewhere, all six in turn', { skip, timeout: 90000 }, async () => {
  await withPage({ from: A }, async (page) => {
    await openPanel(page);
    await press(page, START);
    await until(page, shown('.saver'));
    const look = "(() => { const e = document.querySelector('.saver-stage'); return [e.dataset.variant, e.classList.contains('dark')]; })()";
    const slip = async (to) => {
      await page.evaluate(`slipClock(${to} - Date.now()), window.dispatchEvent(new Event('resize'))`);
      await page.settle();
      return page.evaluate(look);
    };
    await page.settle();
    const seen = [];
    for (let k = 0; k <= VARIANTS.length; k += 1) {
      const [variant, dark] = await page.evaluate(look);
      assert.equal(dark, false, `${variant} comes up`);
      seen.push(variant);
      const ends = ms(flavonStart(frc, cat, BigInt(await page.evaluate('Date.now()')) * 1000n, 2n));
      assert.deepEqual(await slip(ends - 4500), [variant, false]);
      assert.deepEqual(await slip(ends - 2500), [variant, true], 'it goes out for three seconds');
      await slip(ends + 50);
    }
    const first = VARIANTS.indexOf(seen[0]);
    assert.deepEqual(seen, seen.map((_, k) => VARIANTS[(first + k) % VARIANTS.length]));
    await page.key('x');
    await until(page, `!${shown('.saver')}`);
  });
});

test('a camera refused, none at all, a page that is not secure: nothing is filmed and the panel says so', { skip, timeout: 120000 }, async () => {
  const failing = (name) => `navigator.mediaDevices.getUserMedia = async () => { spy.asked += 1; throw new DOMException('no', '${name}'); };`;
  for (const [name, said] of [['NotAllowedError', /camera.*not allowed|refused|allow/i], ['NotFoundError', /no camera/i]]) {
    await withPage({ more: failing(name) }, async (page) => {
      await openPanel(page);
      await press(page, ON);
      await until(page, "document.querySelector('.sb-words').textContent !== ''");
      const text = await page.evaluate("document.querySelector('.sb-words').textContent");
      console.log(`# ${name}: ${text}`);
      assert.match(text, said);
      if (name === 'NotAllowedError') await page.screenshot(`${OUT}panel-refused-phone-pure.png`);
      await page.evaluate(`moveClock(${ms(ASCENT.films) - 5000})`);
      await pause(800);
      assert.equal(await page.evaluate(shown('.capture')), false, 'no countdown for a film that cannot be');
      assert.ok((await page.evaluate('spy.asked')) >= 2, 'it is tried again at the event');
      assert.equal(await page.evaluate('document.querySelectorAll(".sb-story").length'), 0);
    });
  }
  const open = server.url.replace(/\/\/[^:/]+/, '//fractonica.example');
  await withPage({ base: open }, async (page) => {
    assert.equal(await page.evaluate('window.isSecureContext'), false);
    await openPanel(page);
    await press(page, ON);
    const text = await until(page, "document.querySelector('.sb-words').textContent");
    console.log(`# not secure: ${text}`);
    assert.match(text, /https|secure/i);
    await page.evaluate(`moveClock(${ms(ASCENT.films) - 5000})`);
    await pause(500);
    assert.equal(await page.evaluate(shown('.capture')), false);
  });
});

test('a full storage is said, the older story stays, the new one can still be saved', { skip, timeout: 120000 }, async () => {
  const more = `
    window.full = false;
    const put = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (value) { if (window.full) throw new DOMException('no room', 'QuotaExceededError'); return put.call(this, value); };`;
  await withPage({ more }, async (page) => {
    await switchOn(page);
    for (const [capture, count] of [[ASCENT, 1], [DESCENT, 2]]) {
      await page.evaluate(`window.full = ${count === 2}; moveClock(${ms(capture.at) - 5000})`);
      await until(page, shown('.capture-film'));
      await pause(2500);
      await press(page, '.capture-stop');
      await until(page, shown('.saver'));
      await page.click(200, 400);
      await until(page, `!${shown('.saver')} && document.querySelectorAll('.sb-story').length === ${count}`);
      await pause(500);
    }
    const text = await page.evaluate("document.querySelectorAll('.sb-words')[1].textContent");
    console.log(`# full: ${text}`);
    assert.match(text, /full|room/i);
    assert.deepEqual(await page.evaluate("[...document.querySelectorAll('.sb-story .sb-event')].map((e) => e.textContent.toUpperCase())"), ['DESCENT', 'ASCENT']);
    await page.evaluate("document.querySelector('.sb-story').scrollIntoView({ block: 'center' })");
    await page.screenshot(`${OUT}panel-full-phone-pure.png`);
    // room is made: the older one is deleted by the person, and the new one goes on the shelf
    await page.evaluate('window.full = false');
    await press(page, '.sb-story:last-child [aria-label^="Delete"]');
    await press(page, '.sb-story:last-child .sure');
    await until(page, "document.querySelectorAll('.sb-story').length === 1");
    assert.equal(await page.evaluate("document.querySelectorAll('.sb-words')[1].hidden"), true, 'and nothing more is said');
    assert.equal(await page.evaluate("import(new URL('app/standby/story-shelf.js', document.baseURI)).then(({ createShelf }) => createShelf().list()).then((stories) => stories.map(({ event }) => event).join())"), 'descent');
  });
});

test('a pinned page opens no camera, writes nothing and reads nothing', { skip, timeout: 60000 }, async () => {
  const more = "localStorage.setItem('fractonica.standby', 'on'); localStorage.setItem('fractonica.standby.name', 'Kitchen');";
  await withPage({ query: `t=${ASCENT.counts / 1_000_000n + 5n}&mode=pure&screen=now&focus=6`, from: ASCENT.counts + 5_000_000n, more }, async (page) => {
    const kept = await page.evaluate('JSON.stringify(localStorage)');
    assert.equal(await page.evaluate('document.querySelector(".standby-mark").classList.contains("lit")'), false);
    await openPanel(page);
    assert.equal(await page.evaluate("document.querySelector('.sb-name').value"), 'Browser');
    await press(page, ON);
    await press(page, '[data-event="peak"]');
    assert.equal(await page.evaluate("document.querySelector('.sb-words').textContent"), 'The moment is pinned. Nothing is filmed.');
    await pause(500);
    assert.equal(await page.evaluate('spy.asked'), 0);
    assert.equal(await page.evaluate(shown('.capture')), false);
    assert.equal(await page.evaluate('JSON.stringify(localStorage)'), kept);
    assert.deepEqual(await page.evaluate('indexedDB.databases().then((all) => all.map(({ name }) => name))'), []);
    assert.equal(await page.evaluate('spy.locks'), 0);
  });
});

test('the mark: 44 px for a finger, reachable by the keyboard, beside the mode and over nothing, down to 320 px', { skip, timeout: 150000 }, async () => {
  const reach = (selector) => `(() => {
    const el = document.querySelector('${selector}');
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity;
    for (let y = 0; y < 130; y += 1) for (let x = 0; x < innerWidth; x += 1) {
      const e = document.elementFromPoint(x + 0.5, y + 0.5);
      if (e && el.contains(e)) { left = Math.min(left, x); right = Math.max(right, x + 1); top = Math.min(top, y); bottom = Math.max(bottom, y + 1); }
    }
    return { width: right - left, height: bottom - top };
  })()`;
  for (const [width, height] of [[320, 568], [393, 852], [852, 393], [1280, 800]]) {
    for (const mode of ['pure', 'earth']) {
      await withPage({ query: `t=1791460800&mode=${mode}&screen=now&focus=6`, from: A, viewport: { width, height, scale: 1, timezone: 'UTC' } }, async (page) => {
        for (const selector of ['.standby-mark', '.mode-toggle']) {
          const area = await page.evaluate(reach(selector));
          assert.ok(area.width >= 44 && area.height >= 44, `${width} x ${height} ${mode} ${selector}: ${JSON.stringify(area)}`);
        }
        // the two are drawn side by side, and nothing is written under the mark
        const apart = await page.evaluate(`(() => {
          const ring = document.querySelector('.standby-mark svg').getBoundingClientRect();
          const others = [...document.querySelectorAll('#app *')].filter((e) => !e.closest('.standby-mark') && e.childElementCount === 0 && e.textContent.trim() && getComputedStyle(e).visibility !== 'hidden' && e.getClientRects().length);
          return [...others, document.querySelector('.mode-toggle svg')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left < ring.right && r.right > ring.left && r.top < ring.bottom && r.bottom > ring.top; }).map((e) => e.outerHTML.slice(0, 80));
        })()`);
        assert.deepEqual(apart, [], `${width} x ${height} ${mode}: under the mark`);
        // by the keyboard
        await page.evaluate("document.querySelector('.mode-toggle').focus()");
        await page.key('Tab');
        assert.equal(await page.evaluate('document.activeElement.className'), 'standby-mark');
        await page.key('Enter');
        await until(page, shown('.standby-panel'));
        assert.ok(await page.evaluate("document.querySelector('.standby-panel').contains(document.activeElement)"), 'the keyboard is in the panel');
        const panel = await page.evaluate("(() => { const e = document.querySelector('.standby-panel'); const r = e.getBoundingClientRect(); return { inside: r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight, wide: [...e.querySelectorAll('*')].filter((x) => x.scrollWidth > x.clientWidth + 1 && getComputedStyle(x).display !== 'inline' && x.namespaceURI.endsWith('xhtml') && x.clientWidth > 0).map((x) => x.className) }; })()");
        assert.deepEqual(panel, { inside: true, wide: [] }, `${width} x ${height}`);
        const small = await page.evaluate("[...document.querySelectorAll('.standby-panel button, .standby-panel input')].filter((e) => { const r = e.getBoundingClientRect(); const a = parseFloat(getComputedStyle(e, '::before').height) || 0; return Math.max(r.height, a) < 44; }).map((e) => e.getAttribute('aria-label') ?? e.textContent)");
        if (width < 900) assert.deepEqual(small, [], `${width} x ${height}: for a finger`);
        await pause(250);
        await page.screenshot(`${OUT}panel-${width}-${mode}.png`);
        await page.key('Escape');
        assert.equal(await page.evaluate('document.activeElement.className'), 'standby-mark');
      });
    }
  }
});

test('every variant of the saver in both modes: a picture, no Earth unit in pure mode, and in Earth mode only the reading\'s line', { skip, timeout: 90000 }, async () => {
  for (const mode of ['pure', 'earth']) {
    await withPage({ query: `t=1791460800&mode=${mode}&screen=now&focus=6`, from: A }, async (page) => {
      for (const variant of VARIANTS) {
        for (const place of [PLACES[0], PLACES[3]]) {
          await page.evaluate(`document.querySelector('.saver').show('${variant}', ${JSON.stringify(place)})`);
          await page.settle();
          const ink = await page.evaluate(`(() => {
            const canvas = document.querySelector('.saver canvas');
            const copy = Object.assign(document.createElement('canvas'), { width: canvas.width, height: canvas.height });
            const pen = copy.getContext('2d', { willReadFrequently: true });
            pen.drawImage(canvas, 0, 0);
            const { data } = pen.getImageData(0, 0, canvas.width, canvas.height);
            let n = 0;
            for (let k = 0; k < data.length; k += 4) if (data[k] + data[k + 1] + data[k + 2] > 200 && data[k + 3] > 100) n += 1;
            return n;
          })()`);
          assert.ok(ink > 500, `${variant} at ${JSON.stringify(place)}: ${ink} pixels`);
        }
      }
      if (mode === 'pure') assert.doesNotMatch(await page.evaluate(SAID), EARTH_TEXT);
    });
  }
});
