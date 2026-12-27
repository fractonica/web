/**
 * standby.test.js - the screen saver and standby without a browser: which event is filmed next and when (D2, D3, D13 of
 * the note standby.md), the countdown read from the core (65ν ... 1ν), the settings, a pinned page, the places of the
 * saver, the frame of a story, the words.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { Unit } from '../public/lib/fractonica.js';
import { PLACES, VARIANTS, boxAt, showing } from '../public/app/saver/saver-places.js';
import { emojis, randomEmoji } from '../public/app/standby/emoji.js';
import { EVENTS, FLAVONS, blinkStarts, blinksLeft, captureAt, flavonStart, flavonsAfter, nextCapture, stageOf } from '../public/app/standby/standby-plan.js';
import { DEFAULT_NAME, NAME_LENGTH, STORAGE_KEYS, cleanName, createSettings } from '../public/app/standby/standby-settings.js';
import { FRAME, cut, storySize } from '../public/app/standby/story-band.js';
import { filmType, obstacle, openCamera } from '../public/app/standby/story-film.js';
import { createShelf } from '../public/app/standby/story-shelf.js';
import { distance, fileName, momentReading, shortStamp } from '../public/app/standby/story-words.js';
import { octantFigure, octantNextChange, octantTime, octantValue } from '../public/app/model/shim-octant-period.js';
import { A, cat, frc } from './helpers.js';

const HELION = frc.unitLevel(Unit.HELION);
const FLAVON = frc.unitLevel(Unit.FLAVON);
const BLINK = frc.unitLevel(Unit.BLINK);
const ALL = new Set(EVENTS);
/** Anything of an Earth clock (test/app.test.js has the long form). */
const EARTH = /⊕|\b(UTC|GMT|JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC|min|MB|km)\b|\d{1,2}:\d{2}|20\d\d/;

test('the events of a Helion come in their order: ASCENT where it begins, PEAK, DESCENT its Node, VALLEY', () => {
  let t = A;
  const seen = [];
  for (let k = 0; k < 9; k += 1) {
    const capture = nextCapture(frc, cat, t, ALL);
    seen.push([capture.event, capture.helion]);
    const points = cat.cyclePoints(HELION, cat.cycleAt(capture.at, HELION).cycle); // start, peak, node, valley, end
    assert.equal(capture.at, points[EVENTS.indexOf(capture.event)], `${capture.event} is the Helion's own point`);
    assert.equal(capture.helion, cat.dateAt(capture.at).eta);
    t = capture.at;
  }
  // vector A stands in the last quarter of 34η
  assert.deepEqual(seen, [['ascent', 35], ['peak', 35], ['descent', 35], ['valley', 35], ['ascent', 36], ['peak', 36], ['descent', 36], ['valley', 36], ['ascent', 37]]);
  assert.equal(nextCapture(frc, cat, A, new Set(['ascent', 'descent'])).title, '35η David');
  assert.equal(nextCapture(frc, cat, A, new Set(['peak'])).event, 'peak');
  assert.equal(nextCapture(frc, cat, A, new Set()), null, 'none chosen, none comes');
  assert.equal(nextCapture(frc, cat, cat.first - 1n, ALL), null, 'outside the catalogue nothing comes');
});

test('an event let pass is not begun again, and the same one of the next Helion is', () => {
  const only = new Set(['descent']);
  const first = nextCapture(frc, cat, A, only);
  const second = nextCapture(frc, cat, A, only, first.at);
  assert.equal(second.helion, first.helion + 1);
  assert.equal(nextCapture(frc, cat, first.counts, new Set(['ascent', 'descent']), first.at).event, 'ascent');
});

test('the times of a capture are whole Flavons from its event (D3), and what is done when one comes late (D13)', () => {
  let t = A;
  for (let k = 0; k < 40; k += 1) {
    const capture = nextCapture(frc, cat, t, ALL);
    const flavon = cat.cycleAt(capture.at, FLAVON);
    assert.equal(flavon.start, capture.at, 'the event is where a Flavon begins');
    const before = cat.cycleAt(capture.counts, FLAVON);
    assert.deepEqual([before.start, before.cycle], [capture.counts, flavon.cycle - 2n]);
    assert.deepEqual([cat.cycleAt(capture.films, FLAVON).start, cat.cycleAt(capture.films, FLAVON).cycle], [capture.films, flavon.cycle - 1n]);
    assert.equal(capture.ends, flavon.end);
    t = capture.at;
  }
  const capture = nextCapture(frc, cat, A, ALL);
  assert.deepEqual(
    [capture.counts - 1n, capture.counts, capture.films - 1n, capture.films, capture.at, capture.ends - 1n, capture.ends].map((at) => stageOf(capture, at)),
    ['waiting', 'countdown', 'countdown', 'film', 'film', 'film', 'over'],
  );
  // come too late: up to the event it is still the next one, from the event on the one after it is
  assert.equal(nextCapture(frc, cat, capture.at - 1n, ALL).at, capture.at);
  assert.notEqual(nextCapture(frc, cat, capture.at, ALL).at, capture.at);
  assert.equal(captureAt(frc, cat, 'ascent', cat.first), null, 'no film reaches before the first eclipse');
});

test('the countdown reads 65ν ... 1ν from the core, and a click falls where each Blink begins', () => {
  let t = A;
  for (let k = 0; k < 12; k += 1) {
    const capture = nextCapture(frc, cat, t, ALL);
    const starts = blinkStarts(frc, cat, capture.counts, capture.films);
    assert.equal(starts.length, 65);
    assert.equal(starts[0], capture.counts, 'the first click opens the countdown');
    starts.forEach((start, n) => {
      const next = starts[n + 1] ?? capture.films;
      for (const at of [start, next - 1n]) {
        const read = blinksLeft(frc, cat, at, capture.films);
        assert.equal(read.text, `${65 - n}ν`);
        assert.equal(read.next, next, 'and says when it changes');
      }
      assert.equal(cat.cycleAt(start, BLINK).start, start);
    });
    t = capture.at;
  }
  // from the middle of it, only what is still to come
  const capture = nextCapture(frc, cat, A, ALL);
  const all = blinkStarts(frc, cat, capture.counts, capture.films);
  assert.deepEqual(blinkStarts(frc, cat, all[60] + 1n, capture.films), all.slice(61));
  assert.deepEqual(blinkStarts(frc, cat, capture.films, capture.films), []);
});

test('the saver comes back three Flavons after a touch, and its pictures end where a Flavon does', () => {
  assert.equal(FLAVONS.idle, 3n);
  const back = flavonsAfter(frc, cat, A, FLAVONS.idle);
  const [from, to] = [cat.cycleAt(A, FLAVON), cat.cycleAt(back, FLAVON)];
  assert.equal(to.cycle, from.cycle + 3n);
  assert.ok(to.phase - from.phase < 1000n && from.phase - to.phase < 1000n, 'at the same place in it, to the microsecond');
  assert.equal(frc.formatSpan(cat.spanBetween(A, back)), '3λ');
  assert.equal(flavonStart(frc, cat, A, 2n), cat.cycleByIndex(FLAVON, from.cycle + 2n).start);
  assert.equal(flavonsAfter(frc, cat, cat.last - 1n, 3n), null, 'past the last eclipse there is no such Flavon');
});

/* ------------------------------------------------------------------------- */

const windowWith = (stored) => ({
  localStorage: { getItem: (key) => stored[key] ?? null, setItem: (key, value) => (stored[key] = String(value)) },
});

test('the settings: off, ASCENT and DESCENT, `Browser`; remembered, and mended when they are read', () => {
  const stored = {};
  const settings = createSettings({ pinned: false, window: windowWith(stored) });
  assert.deepEqual([settings.on, [...settings.events], settings.name], [false, ['ascent', 'descent'], 'Browser']);
  settings.setOn(true);
  settings.setEvent('valley', true);
  settings.setEvent('ascent', false);
  settings.setEvent('noon', true);
  settings.setName('  Kitchen \n display ');
  assert.deepEqual(stored, { [STORAGE_KEYS.on]: 'on', [STORAGE_KEYS.events]: 'descent valley', [STORAGE_KEYS.name]: 'Kitchen display' });
  const again = createSettings({ pinned: false, window: windowWith(stored) });
  assert.deepEqual([again.on, [...again.events], again.name], [true, ['descent', 'valley'], 'Kitchen display']);
  // none chosen is remembered as none; words that are no events are left out
  for (const event of EVENTS) again.setEvent(event, false);
  assert.equal(createSettings({ pinned: false, window: windowWith(stored) }).events.size, 0);
  assert.deepEqual([...createSettings({ pinned: false, window: windowWith({ [STORAGE_KEYS.events]: 'peak noon' }) }).events], ['peak']);
  assert.equal(cleanName('   '), DEFAULT_NAME);
  assert.equal([...cleanName('é'.repeat(90))].length, NAME_LENGTH);
  // a storage that refuses is no error
  const refusing = createSettings({ pinned: false, window: { get localStorage() { throw new Error('SecurityError'); } } });
  refusing.setOn(true);
  assert.equal(refusing.on, true);
});

test('a pinned page reads nothing and writes nothing', () => {
  const stored = { [STORAGE_KEYS.on]: 'on', [STORAGE_KEYS.name]: 'Kitchen', [STORAGE_KEYS.events]: 'peak' };
  const before = { ...stored };
  const settings = createSettings({ pinned: true, window: windowWith(stored) });
  assert.deepEqual([settings.on, settings.name, [...settings.events]], [false, 'Browser', ['ascent', 'descent']]);
  settings.setOn(true);
  settings.setName('Hall');
  settings.setEvent('peak', true);
  assert.deepEqual(stored, before);
  assert.deepEqual([settings.on, settings.name], [true, 'Hall'], 'it can be looked at all the same');
});

/* ------------------------------------------------------------------------- */

test('the saver: every variant comes to every place, and no picture leaves the room it is given', () => {
  const seen = new Map(VARIANTS.map((variant) => [variant, new Set()]));
  for (let index = 0; index < VARIANTS.length * PLACES.length; index += 1) {
    const { variant, place } = showing(index);
    seen.get(variant).add(place);
    if (index > 0) assert.notEqual(showing(index - 1).place, place, 'never the same place twice in a row');
  }
  for (const [variant, places] of seen) assert.equal(places.size, PLACES.length, variant);
  for (const room of [{ x: 24, y: 24, width: 272, height: 520 }, { x: 24, y: 24, width: 1872, height: 1032 }]) {
    for (const place of PLACES) {
      for (const size of [{ width: room.width, height: room.width / 2 }, { width: 100, height: room.height }]) {
        const box = boxAt(room, size, place);
        assert.ok(box.x >= room.x - 1e-9 && box.x + box.width <= room.x + room.width + 1e-9, JSON.stringify({ room, box }));
        assert.ok(box.y >= room.y - 1e-9 && box.y + box.height <= room.y + room.height + 1e-9, JSON.stringify({ room, box }));
        assert.ok(Math.abs(box.width / box.height - size.width / size.height) < 1e-9, 'it keeps its shape');
      }
    }
  }
});

test('the frame of a story: the iPhone\'s shape, whole even pixels, the middle of the camera\'s picture', () => {
  for (const [source, width] of [[[1920, 1080], 540], [[1080, 1920], 720], [[640, 480], 540], [[3840, 2160], 720], [[1440, 1440], 720], [[1280, 1320], 660]]) {
    const size = storySize(...source);
    assert.equal(size.width, width, source.join('x'));
    assert.ok(Number.isInteger(size.height) && size.height % 2 === 0 && size.width % 2 === 0, JSON.stringify(size));
    assert.equal(size.height * FRAME.width, size.width * FRAME.height);
    const from = cut(...source);
    assert.ok(Math.abs(from.width / from.height - FRAME.width / (FRAME.height - FRAME.strip)) < 1e-9);
    assert.ok(from.x >= 0 && from.y >= 0 && from.x + from.width <= source[0] + 1e-9 && from.y + from.height <= source[1] + 1e-9);
    assert.ok(Math.abs(from.x * 2 + from.width - source[0]) < 1e-9);
  }
});

test('the words are the core\'s, and a story\'s have nothing of the Earth in them', () => {
  assert.deepEqual(momentReading(frc, cat, A), { name: 'Jesse', date: 'δ#2 ε#7', time: '34η 29ι 8λ 8ν' });
  assert.equal(momentReading(frc, cat, cat.first - 1n), null);
  const capture = nextCapture(frc, cat, A, ALL);
  assert.match(capture.stamp, /^α#\d+ β#\d+ γ#\d+ δ#2 ε#7 35η \d+ι \d+λ \d+ν$/);
  assert.equal(distance(frc, cat, A, capture.at), 'in 6ι 16λ');
  assert.equal(distance(frc, cat, capture.at, capture.at), 'now');
  assert.equal(distance(frc, cat, capture.ends, capture.at), '1λ ago');
  const story = { time: String(capture.at), event: capture.event, type: 'video/mp4;codecs=avc1.42E028,mp4a.40.2' };
  assert.match(fileName(frc, story), /^fractonica-d2-e7-35h-\d+i-ascent\.mp4$/);
  assert.match(fileName(frc, { ...story, type: 'video/webm;codecs=vp9,opus' }), /-ascent\.webm$/);
  for (const text of [capture.title, capture.stamp, fileName(frc, story), shortStamp(frc, cat, capture.at)]) assert.doesNotMatch(text, EARTH);
});

test('an emoji is one picture, and none of them shows an Earth time or date', () => {
  const list = emojis();
  assert.ok(list.length > 700, `${list.length} of them`);
  assert.equal(new Set(list).size, list.length);
  for (const picture of ['🕐', '🕧', '📅', '📆', '🏻']) assert.ok(!list.includes(picture), picture);
  assert.equal(randomEmoji(() => 0), list[0]);
  assert.equal(randomEmoji(() => 0.999999), list.at(-1));
});

test('the Octant\'s figures change exactly when the shim says', () => {
  const octant = cat.octantAt(A);
  assert.equal(octantFigure(frc, octant.value, 6).replace(/\s/gu, ' '), '144 520');
  const next = octantNextChange(frc, cat, octant, 6);
  assert.equal(octantFigure(frc, cat.octantAt(next - 1n).value, 6), octantFigure(frc, octant.value, 6));
  assert.equal(octantFigure(frc, cat.octantAt(next).value, 6).replace(/\s/gu, ' '), '144 521');
  // in the last of its prefixes, the Octant's own end
  const last = cat.octantAt(octantTime(frc, cat, octant.index, octantValue(frc, [7, 7, 7, 7, 7, 7])));
  assert.equal(octantNextChange(frc, cat, last, 6), last.end);
});

/* ------------------------------------------------------------------------- */

test('what stands in the way is said in one word; the film\'s type is the first the browser writes', async () => {
  const canvas = { prototype: { captureStream() {} } };
  const Recorder = (...types) => ({ isTypeSupported: (type) => types.some((known) => type.startsWith(known)) });
  assert.match(filmType(Recorder('video/mp4', 'video/webm')), /^video\/mp4;codecs=avc1/);
  assert.equal(filmType(Recorder('video/webm;codecs=vp8', 'video/webm;codecs=vp9')), 'video/webm;codecs=vp9,opus');
  assert.equal(filmType(Recorder()), null);
  assert.equal(filmType(undefined), null);
  const media = { getUserMedia: async () => {} };
  const win = (more) => ({ isSecureContext: true, navigator: { mediaDevices: media }, MediaRecorder: Recorder('video/webm'), HTMLCanvasElement: canvas, ...more });
  assert.equal(obstacle(win({})), null);
  assert.equal(obstacle(win({ isSecureContext: false, navigator: {} })), 'insecure');
  assert.equal(obstacle(win({ navigator: {} })), 'camera');
  assert.equal(obstacle(win({ MediaRecorder: undefined })), 'recorder');

  const asked = [];
  const camera = (answer) => ({ navigator: { mediaDevices: { getUserMedia: async (wants) => (asked.push(wants), answer(wants)) } } });
  const failing = (name) => () => {
    throw Object.assign(new Error(name), { name });
  };
  assert.deepEqual(await openCamera(camera(() => 'both')), { stream: 'both', problem: null });
  assert.equal(asked[0].video.facingMode, 'user');
  assert.ok(asked[0].audio);
  // without a microphone the camera films alone
  assert.deepEqual(await openCamera(camera((wants) => (wants.audio ? failing('NotFoundError')() : 'camera'))), { stream: 'camera', problem: null });
  for (const [name, problem] of [['NotAllowedError', 'refused'], ['NotFoundError', 'camera'], ['NotReadableError', 'busy'], ['AbortError', 'busy']]) {
    assert.deepEqual(await openCamera(camera(failing(name))), { stream: null, problem });
  }
});

/** As much of IndexedDB as the shelf uses, with room for `room` bytes. */
function smallDatabase(room) {
  const kept = new Map();
  const later = (run) => queueMicrotask(() => queueMicrotask(run));
  const answer = (result) => {
    const request = { result };
    later(() => request.onsuccess?.());
    return request;
  };
  const database = {
    close() {},
    createObjectStore() {},
    transaction() {
      const transaction = { error: null, onabort: null };
      const size = () => [...kept.values()].reduce((sum, story) => sum + story.size, 0);
      later(() => (transaction.error ? transaction.onabort?.() : transaction.oncomplete?.()));
      transaction.objectStore = () => ({
        put(story) {
          if (size() + story.size > room) transaction.error = Object.assign(new Error('full'), { name: 'QuotaExceededError' });
          else kept.set(story.id, story);
        },
        delete: (id) => kept.delete(id),
        getAll: () => answer([...kept.values()]),
      });
      return transaction;
    },
  };
  return { kept, window: { navigator: {}, indexedDB: { open: () => answer(database) } } };
}

test('a full storage loses no older story: the new one waits in the list until there is room', async () => {
  const { kept, window } = smallDatabase(100);
  const shelf = createShelf({ window });
  const story = (id, size) => ({ id, size, time: String(id) });
  assert.equal(await shelf.put(story(1, 60)), null);
  assert.equal(await shelf.put(story(2, 30)), null);
  assert.equal(await shelf.put(story(3, 50)), 'full');
  assert.deepEqual([...kept.keys()], [1, 2], 'the older ones are where they were');
  assert.deepEqual((await shelf.list()).map(({ id, loose }) => [id, loose ?? false]), [[3, true], [2, false], [1, false]], 'newest first');
  assert.equal(await shelf.remove(2), false, 'not room enough yet');
  assert.equal(await shelf.remove(1), true);
  assert.deepEqual((await shelf.list()).map(({ id, loose }) => [id, loose ?? false]), [[3, false]]);
  // a browser that keeps nothing at all
  const none = createShelf({ window: { navigator: {}, indexedDB: { open: () => { throw new Error('no'); } } } });
  assert.equal(await none.put(story(9, 1)), 'unkept');
  assert.deepEqual((await none.list()).map(({ id }) => id), [9]);
});
