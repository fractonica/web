/**
 * standby.js - the screen saver, the STANDBY panel and the events that film themselves, put together.
 *
 *   #layers           over the page, in this order (each covers the ones before it)
 *     .standby-panel  what is set and what is kept (standby-panel.js)
 *     .player         a story played (story-player.js)
 *     .saver          the clock whose faces come and go (saver/saver.js)
 *     .capture        the countdown and the film (capture-layer.js)
 *
 * STANDBY, while it is on and the page is seen: the chosen points of each Helion are filmed with the front camera, a
 * Flavon before and a Flavon after; one Flavon before the film the Blinks are counted, a click each. Nobody has to be
 * there: nothing waits for a press, and afterwards the saver stands there again. When the page is hidden there is no
 * capture: a countdown is let go, a film ends and is kept. The saver also comes by itself after three Flavons without
 * a touch.
 *
 * TIME. Everything here follows the PRESENT, not the cursor of a time traveller: a second scheduler (model/clock.js)
 * over a store that shows `store.now()`. All the instants are the core's (standby-plan.js). The page's own scheduler
 * rests while an opaque layer covers it.
 *
 * A PINNED PAGE (?t=) is a picture: nothing is remembered, no camera is opened, no story is read or written; the panel
 * and the saver can be looked at.
 */
import { createClock } from '../model/clock.js';
import { EARTH_SIGN, dayMonthTime, when } from '../model/earth.js';
import { createFrame } from '../model/frame.js';
import { createSaver } from '../saver/saver.js';
import { h, setHidden } from '../shell/dom.js';
import { createAwake, createWholeScreen } from './awake.js';
import { createCaptureLayer } from './capture-layer.js';
import { randomEmoji } from './emoji.js';
import { createSound } from './sound.js';
import { FLAVONS, blinkStarts, blinksLeft, flavonsAfter, nextCapture, stageOf } from './standby-plan.js';
import { createPanel } from './standby-panel.js';
import { createSettings } from './standby-settings.js';
import { createFilm, obstacle, openCamera, release } from './story-film.js';
import { createPlayer } from './story-player.js';
import { createShelf } from './story-shelf.js';
import { PROBLEMS, distance, fileName, shortStamp } from './story-words.js';

/** The problems that will not be over at the next event by themselves: with them nothing is said to come next. */
const LASTING = new Set(['insecure', 'recorder', 'camera', 'refused', 'events']);
/** While a film runs, its ring is drawn this often, ms. */
const FILM_FRAME_MS = 100;
/** A file's address is kept this long after SAVE, ms: some browsers read it only then. */
const SAVE_KEEP_MS = 60_000;

/**
 * @param {object} options
 * @param {import('../model/store.js').Store} options.store
 * @param {ReturnType<typeof createClock>} options.clock the page's own scheduler
 * @param {ReturnType<typeof import('../shell/shell.js').createShell>} options.shell
 * @param {HTMLElement} options.root #app
 */
export function createStandby({ store, clock, shell, root }) {
  const { frc, cat } = store;
  const pinned = store.frozen !== null;
  const settings = createSettings({ pinned });
  const shelf = createShelf();
  const sound = createSound(frc);
  const awake = createAwake();
  /** What stands in the way in this browser, whatever is set. */
  const blocked = obstacle();

  const present = createClock({
    frc,
    time: store.now,
    get live() {
      return !pinned;
    },
    subscribe: () => () => {},
  });
  const draw = () => present.refreshSoon();

  const saver = createSaver({ store, onEnd: saverEnded, requestDraw: draw, onShow: arrange });
  const player = createPlayer({ onClose: closePlayer });
  const layer = createCaptureLayer({ frc, onPass: () => letPass(null), onEnd: () => finish() });
  const panel = createPanel({
    frc,
    settings,
    does: { open: openPanel, close: closePanel, saver: () => startSaver(true), on: setOn, event: setEvent, name: (text) => settings.setName(text), play, save, remove },
  });
  const whole = createWholeScreen({ onLeft: () => saver.up && (saver.stop(), saverEnded()) });
  const layers = h('div', { id: 'layers' }, panel.element, player.element, saver.element, layer.element);
  root.after(layers);
  shell.modeToggle.after(panel.mark);

  /** Why the last event was not filmed (a key of PROBLEMS), until one is, or something is set anew. */
  let trouble = null;
  /** Why the last story is not on the shelf ('full' | 'unkept'). */
  let shelfTrouble = null;
  /** The event let pass or done with. */
  let passed = null;
  /** The last touch, and when the saver comes by itself. */
  let touched = null;
  /** The next capture, asked for when it may have changed. */
  let planned = null;
  let plannedFor = '';
  /** The capture under way: { capture, starts, stream, film, stage: 'count' | 'film' | 'write' }. */
  let running = null;
  let saverWas = false;
  let focusBefore = null;

  /* ---- layers ------------------------------------------------------------- */

  /**
   * Only the uppermost layer can be reached, and it has the keyboard; the page's own scheduler rests under an opaque
   * one; the screen stays on.
   */
  function arrange() {
    const over = [
      [layer.element, running !== null && !layer.element.hidden],
      [saver.element, saver.up],
      [player.element, player.open],
      [panel.element, panel.open],
    ];
    const top = over.find(([, shown]) => shown)?.[0] ?? null;
    for (const [element] of over) element.inert = element !== top && !(element === saver.element && !saver.up);
    root.inert = top !== null;
    if (top && !top.contains(document.activeElement)) top.focus({ preventScroll: true }); // an inert one takes no focus
    const covered = top !== null && top !== panel.element;
    if (covered !== layers.classList.contains('covering')) {
      layers.classList.toggle('covering', covered);
      if (covered) clock.stop();
      else clock.start();
    }
    awake.keep(!pinned && (settings.on || saver.up || player.open));
    if (settings.on || saver.up || panel.open || running) present.start();
    else present.stop();
  }

  function takeFocus() {
    const { activeElement } = document;
    if (root.contains(activeElement) || panel.element.contains(activeElement)) focusBefore = activeElement;
  }
  function giveFocus() {
    if (focusBefore?.isConnected && !focusBefore.closest('[inert]')) focusBefore.focus({ preventScroll: true });
    focusBefore = null;
  }

  // keys belong to the layer that is seen: none of them reaches the shell's (which steps the focus)
  document.addEventListener(
    'keydown',
    (event) => {
      if (!root.inert) return;
      if (event.key === 'Escape' && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        if (running) {
          if (running.stage === 'count') letPass(null);
        } else if (player.open) closePlayer();
        else if (panel.open) closePanel();
      }
      if (!layers.contains(event.target)) event.stopImmediatePropagation();
    },
    { capture: true },
  );
  layers.addEventListener('keydown', (event) => event.stopPropagation());
  // a press beside the panel closes it (the page there is inert: such a press reaches nothing of it)
  document.addEventListener('click', ({ target }) => {
    if (panel.open && root.inert && !layers.contains(target) && !root.contains(target)) closePanel();
  });

  /* ---- the screen saver ---------------------------------------------------- */

  function startSaver(byPress) {
    if (saver.up || running) return;
    if (player.open) closePlayer();
    takeFocus();
    if (byPress && !pinned) whole.take();
    saver.start();
    arrange();
  }
  /** A touch, a click or a key has ended it. */
  function saverEnded() {
    touch();
    wakeSound();
    whole.give();
    arrange();
    giveFocus();
  }

  /** Something was touched: the saver's return is counted from here. */
  function touch() {
    touched = store.now();
  }
  for (const type of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(type, touch, { capture: true, passive: true });
  /** The sound is unlocked by the switch; after a reload that left standby on, by the first press anywhere. */
  function wakeSound() {
    if (!settings.on || pinned || sound.ready) return;
    sound.unlock().then((ready) => {
      if (ready && running?.stage === 'count' && !layer.element.hidden) sound.click(running.starts, store.now);
    });
  }
  for (const type of ['pointerup', 'keydown', 'click']) window.addEventListener(type, wakeSound, { capture: true, passive: true });

  /* ---- the panel ----------------------------------------------------------- */

  function openPanel() {
    if (panel.open) return;
    takeFocus();
    panel.setOpen(true);
    arrange();
    refreshShelf();
  }
  function closePanel() {
    panel.setOpen(false);
    arrange();
    focusBefore ??= panel.mark;
    giveFocus();
  }

  function setOn(value) {
    if (settings.on === value) return;
    settings.setOn(value);
    [trouble, passed] = [null, null];
    touch();
    panel.reflect();
    arrange();
    draw();
    if (!value || pinned || blocked) return;
    sound.unlock();
    shelf.hold();
    // the browser asks the person now, while somebody is there; the light goes out again at once
    openCamera().then(({ stream, problem }) => {
      release(stream);
      trouble = problem === 'busy' ? null : problem;
      draw();
    });
  }
  function setEvent(event, chosen) {
    settings.setEvent(event, chosen);
    panel.reflect();
    draw();
  }

  /** What the panel says: next capture, how far off, or why nothing is filmed. @returns when it changes */
  function tellPanel(t) {
    const problem = blocked ?? (settings.on ? (pinned ? 'pinned' : settings.events.size === 0 ? 'events' : trouble) : null);
    if (!settings.on || !planned || LASTING.has(problem)) {
      panel.tell(null, problem ? PROBLEMS[problem] : '');
      return null;
    }
    const { at, event, title } = planned;
    const earth = store.state.mode === 'earth' ? `${EARTH_SIGN} ${when(frc, at, t)}` : '';
    panel.tell({ event, title, distance: distance(frc, cat, t, at), earth }, problem ? PROBLEMS[problem] : '');
    return createFrame(frc, cat, t).spanChange(at, 2);
  }

  /* ---- the stories --------------------------------------------------------- */

  async function refreshShelf() {
    const stories = pinned ? [] : await shelf.list();
    if (!stories.some((story) => story.loose)) shelfTrouble = null;
    const isEarth = store.state.mode === 'earth';
    panel.show(
      stories.map((story) => {
        const time = BigInt(story.time);
        return { story, stamp: shortStamp(frc, cat, time), earth: isEarth ? `${EARTH_SIGN} ${dayMonthTime(frc, time)}` : '' };
      }),
      shelfTrouble ? PROBLEMS[shelfTrouble] : '',
    );
  }
  function play(story) {
    player.show(story);
    arrange();
    player.focusHold();
  }
  function closePlayer() {
    player.close();
    touch();
    arrange();
  }
  function save(story) {
    const url = URL.createObjectURL(story.blob);
    const link = h('a', { href: url, download: fileName(frc, story), hidden: true });
    layers.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), SAVE_KEEP_MS);
  }
  async function remove(story) {
    try {
      await shelf.remove(story.id);
    } catch {
      // still there: the list says so
    }
    await refreshShelf();
    panel.element.focus({ preventScroll: true });
  }

  /* ---- a capture ------------------------------------------------------------ */

  /** Whether an event can be filmed at all now. */
  const films = () => settings.on && !pinned && blocked === null && !document.hidden;

  function plan(t) {
    const asked = `${[...settings.events].join()}|${passed}`;
    if (asked !== plannedFor || planned === null || t >= planned.at) {
      plannedFor = asked;
      planned = nextCapture(frc, cat, t, settings.events, passed);
    }
    return planned;
  }

  /** The camera wakes and the Blinks are counted. Where the camera failed last time, it must come first. */
  async function begin(capture, t) {
    const mine = { capture, starts: blinkStarts(frc, cat, capture.counts, capture.films), stream: null, film: null, stage: 'count' };
    running = mine;
    if (trouble === null) showCountdown(t);
    const { stream, problem } = await openCamera();
    if (running !== mine) {
      release(stream); // let pass meanwhile
      return;
    }
    if (!stream) {
      letPass(problem);
      return;
    }
    mine.stream = stream;
    trouble = null;
    showCountdown(store.now());
    // the camera is taken away (another program, a cable): what there is of the film is kept
    for (const track of stream.getVideoTracks()) track.addEventListener('ended', () => running === mine && (mine.stage === 'film' ? finish() : letPass('busy')));
    try {
      const film = await createFilm({ store, stream, canvas: layer.canvas, video: layer.video });
      if (running === mine) mine.film = film;
      else film.leave();
    } catch {
      if (running === mine) letPass('failed');
      else release(stream);
    }
    present.refresh();
  }

  /** The countdown takes the place of whatever is seen. */
  function showCountdown(t) {
    if (!layer.element.hidden) return;
    saverWas = saver.up;
    if (saver.up) saver.stop();
    else takeFocus();
    if (player.open) player.close();
    layer.open(running.capture);
    if (stageOf(running.capture, t) === 'countdown') sound.click(running.starts, store.now);
    arrange();
    draw();
  }

  /** Nothing is filmed of this event. @param {string | null} problem a key of PROBLEMS; null: the person said so */
  function letPass(problem) {
    if (!running) return;
    const { capture, stream, film } = running;
    running = null;
    sound.stopClicks();
    film?.leave();
    release(stream);
    passed = capture.at;
    if (problem) trouble = problem;
    leaveCapture(saverWas && !document.hidden);
  }

  function roll(t) {
    const { capture, film, stream } = running;
    sound.stopClicks();
    try {
      film.record(sound.film(stream, Number(capture.at - t) / 1e6));
    } catch {
      letPass('failed');
      return;
    }
    running.stage = 'film';
    layer.film();
    layer.ready();
    layer.focusStop();
  }

  /** The film ends: written, kept, and the saver stands there again. */
  async function finish() {
    if (running?.stage !== 'film') return;
    const { capture, film } = running;
    running.stage = 'write';
    layer.write();
    const made = await film.stop().catch(() => null);
    if (made) {
      const { blob, type, size, seconds } = made;
      const story = {
        id: crypto.randomUUID(),
        name: settings.name,
        emoji: randomEmoji(),
        title: capture.title,
        event: capture.event,
        stamp: capture.stamp,
        time: String(capture.at),
        type,
        size,
        seconds,
        blob,
      };
      shelfTrouble = (await shelf.put(story)) ?? shelfTrouble;
    } else trouble = 'failed';
    passed = capture.at;
    running = null;
    refreshShelf();
    leaveCapture(true);
  }

  function leaveCapture(toSaver) {
    const seen = !layer.element.hidden;
    layer.close();
    touch();
    if (seen && toSaver) saver.start();
    arrange();
    if (seen && !toSaver) giveFocus();
    draw();
  }

  /** One pass over the capture under way. */
  function follow(t) {
    const { capture, starts, film, stage } = running;
    if (stage === 'count') {
      if (t < capture.films) {
        if (layer.element.hidden) return { next: capture.films };
        const { text, next } = blinksLeft(frc, cat, t, capture.films);
        layer.count(text, starts.filter((start) => start <= t).length - 1, starts.length);
        return { next };
      }
      if (t >= capture.at) {
        letPass(trouble ?? 'late'); // the camera has not come, or nobody answered the browser's question
        return {};
      }
      if (!film) {
        layer.wait();
        return { next: capture.at };
      }
      roll(t);
      if (running?.stage !== 'film') return {};
    }
    if (running.stage !== 'film') return {};
    if (t >= capture.ends) {
      finish();
      return {};
    }
    layer.run(Number(t - capture.films) / Number(capture.ends - capture.films), distance(frc, cat, t, capture.at));
    return { next: capture.ends, frameMs: FILM_FRAME_MS };
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) touch();
    else if (running?.stage === 'count') letPass(null);
    else if (running?.stage === 'film') finish();
  });

  /* ---- one pass ------------------------------------------------------------- */

  present.add((t) => {
    const wants = [];
    const capture = plan(t);
    if (!running && capture && films()) {
      if (stageOf(capture, t) === 'waiting') wants.push({ next: capture.counts });
      else begin(capture, t);
    }
    if (running) wants.push(follow(t));

    if (settings.on && !pinned && !running && !saver.up && !document.hidden) {
      touched ??= t;
      if (player.playing) touch();
      const back = flavonsAfter(frc, cat, touched, FLAVONS.idle);
      if (back !== null && t >= back) startSaver(false);
      else wants.push({ next: back });
    }
    if (panel.open) wants.push({ next: tellPanel(t) });
    if (saver.up) wants.push(saver.update(t));
    // the page's own scheduler rests under a layer: the tab still names the moment
    if (layers.classList.contains('covering')) shell.title(createFrame(frc, cat, store.time()));

    let next = null;
    let frameMs = Infinity;
    for (const wish of wants) {
      if (wish.next !== null && wish.next !== undefined && (next === null || wish.next < next)) next = wish.next;
      if (Number.isFinite(wish.frameMs)) frameMs = Math.min(frameMs, wish.frameMs);
    }
    return { next, frameMs };
  });

  store.subscribe((changed) => {
    layers.dataset.layout = store.state.layout;
    layers.dataset.mode = store.state.mode;
    if (panel.open && changed.has('mode')) refreshShelf();
    draw();
  });
  layers.dataset.layout = store.state.layout;
  layers.dataset.mode = store.state.mode;

  // a camera already refused is said at once, without asking for it; when that changes, so do the words
  if (!pinned && blocked === null) {
    navigator.permissions
      ?.query?.({ name: 'camera' })
      .then((permission) => {
        const heed = () => {
          if (permission.state === 'denied') trouble = 'refused';
          else if (trouble === 'refused') trouble = null;
          draw();
        };
        permission.addEventListener?.('change', heed);
        if (permission.state === 'denied') heed();
      })
      .catch(() => {}); // a browser that does not tell: it is known at the first film
  }
  touch();
  arrange();
  setHidden(panel.mark, false);
  return { panel, saver };
}
