/**
 * saver.js - the screen saver as a clock (docs/GUIDE.md, "Standby"; the note standby.md S1-S6): one variant after another
 * (saver-variants.js), each at another place and size (saver-places.js), on the theme's darkest ground, over the
 * whole page and without its marks.
 *
 *   .saver            covers everything
 *     .saver-room     where a picture may stand: the window less its margins and the device's safe area
 *     .saver-stage    the canvas; its opacity is the only thing that moves
 *
 * A variant stands two Flavons, its fades (FADE.saver, 3 s each) among them; the first one stands until the second
 * Flavon from the start ends. The fades are the same under reduced motion: they are slow and nothing moves.
 *
 * ANY touch, click or key ends it and does nothing else: the picture is gone at the press, and the layer stays, empty,
 * until the press is over, so that what lies under the finger is not pressed too.
 *
 * It owns no time: `update(t)` is called by a scheduler (standby.js) and answers as every view of model/clock.js.
 */
import { canvasFont, theme } from '../design/tokens.js';
import { fitCanvas, text } from '../drawing/canvas.js';
import { FADE } from '../instrument/motion.js';
import { createFrame, outOfCatalogueText } from '../model/frame.js';
import { flavonStart } from '../standby/standby-plan.js';
import { h, setHidden } from '../shell/dom.js';
import { SHOWN_FLAVONS, VARIANTS, boxAt, showing } from './saver-places.js';
import { createVariants } from './saver-variants.js';

/** A press that has ended has clicked by now, ms. */
const CLICK_WAIT_MS = 400;

/**
 * @param {object} options
 * @param {import('../model/store.js').Store} options.store
 * @param {() => void} options.onEnd a touch, a click or a key ended it
 * @param {() => void} options.requestDraw ask the scheduler for a pass
 * @param {() => void} options.onShow it was started by `element.show`, not by its owner
 */
export function createSaver({ store, onEnd, requestDraw, onShow }) {
  const { frc, cat } = store;
  const variants = createVariants(frc, cat);
  const room = h('div', { class: 'saver-room', 'aria-hidden': 'true' });
  const stage = h('canvas', { class: 'saver-stage dark', role: 'img', 'aria-label': 'Screen saver' });
  const element = h('div', { class: 'saver', hidden: true, tabindex: '-1' }, room, stage);

  let up = false;
  /** The showing's number; it goes on from where it was, so that a new start does not light the same place again. */
  let index = 0;
  /** When this showing's picture has faded, and when it begins to; null while nothing is shown. */
  let shown = null;
  /** A showing pinned by a tool or a test: it stands. */
  let pinned = null;
  let leaving = null;
  /** The key that ended it: its keyup is no one's either. */
  let swallowed = null;

  function draw(t) {
    const { variant, place } = pinned ?? showing(index);
    const width = element.clientWidth;
    const height = element.clientHeight;
    if (width < 2 || height < 2) return {};
    const ctx = fitCanvas(stage, width, height);
    if (stage.dataset.variant !== variant) stage.dataset.variant = variant;
    const frame = createFrame(frc, cat, t);
    if (!frame.inCatalogue) {
      text(ctx, outOfCatalogueText(frc, cat), width / 2, height / 2, { font: canvasFont('reading', 13), color: theme().color.ash, align: 'center' });
      return {};
    }
    const space = { x: room.offsetLeft, y: room.offsetTop, width: room.offsetWidth, height: room.offsetHeight };
    const { mode } = store.state;
    const box = boxAt(space, variants[variant].size(space, ctx, mode), place);
    return variants[variant].paint(ctx, box, frame, mode);
  }

  /** Begin the showing numbered `index`: dark at first, then its light comes up. */
  function begin(t) {
    const ends = pinned ? null : flavonStart(frc, cat, t, SHOWN_FLAVONS);
    shown = { ends, fades: ends === null ? null : ends - BigInt(FADE.saver * 1000) };
    stage.classList.add('dark');
    void stage.offsetWidth; // let the dark state apply before the light comes up
    stage.classList.remove('dark');
  }

  /**
   * Paint what is shown at `t`.
   * @returns {{ next?: bigint | null, frameMs?: number | null }}
   */
  function update(t) {
    if (!up) return {};
    if (store.frozen !== null) {
      // a pinned page is one picture: nothing follows it
      stage.classList.add('still');
      stage.classList.remove('dark');
      draw(t);
      return {};
    }
    if (shown && shown.ends !== null && t >= shown.ends) {
      index += 1;
      shown = null;
    }
    if (!shown) begin(t);
    if (shown.fades !== null && t >= shown.fades) stage.classList.add('dark');
    const { next = null, frameMs = null } = draw(t);
    const turn = shown.fades !== null && t < shown.fades ? shown.fades : shown.ends;
    return { next: next === null || (turn !== null && turn < next) ? turn : next, frameMs };
  }

  function start() {
    if (up) return;
    up = true;
    clearTimeout(leaving);
    leaving = null;
    shown = null;
    element.classList.remove('leaving');
    setHidden(element, false);
    requestDraw();
  }

  /** Take it away at once (a countdown takes its place, or it was ended without a press). */
  function stop() {
    clearTimeout(leaving);
    leaving = null;
    if (up) index += 1;
    up = false;
    shown = null;
    stage.classList.add('dark');
    element.classList.remove('leaving');
    setHidden(element, true);
  }

  /** A press ends it: the picture goes now, the layer when the press is over. */
  function end(over) {
    if (up) {
      up = false;
      index += 1;
      shown = null;
      stage.classList.add('dark');
      element.classList.add('leaving');
      onEnd();
    }
    if (over) {
      clearTimeout(leaving);
      leaving = setTimeout(stop, CLICK_WAIT_MS);
    }
  }

  const take = (event) => {
    event.preventDefault();
    event.stopPropagation();
  };
  element.addEventListener('pointerdown', (event) => {
    take(event);
    end(false);
  });
  for (const type of ['pointerup', 'pointercancel']) {
    element.addEventListener(type, (event) => {
      take(event);
      end(true);
    });
  }
  // a click without a pointer (an assistive technology's), or the one that ends the press
  element.addEventListener('click', (event) => {
    take(event);
    end(false);
    stop();
  });
  element.addEventListener('contextmenu', take);
  element.addEventListener('wheel', take, { passive: false });
  window.addEventListener(
    'keydown',
    (event) => {
      if (!up) return;
      event.stopImmediatePropagation();
      // a shortcut of the browser or the system (Cmd, Ctrl, Alt with a key) stays theirs
      if (!event.metaKey && !event.ctrlKey && !event.altKey) event.preventDefault();
      swallowed = event.key;
      end(false);
      stop();
    },
    { capture: true },
  );
  window.addEventListener(
    'keyup',
    (event) => {
      if (swallowed === null || event.key !== swallowed) return;
      swallowed = null;
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    { capture: true },
  );
  window.addEventListener('resize', () => {
    if (up) requestDraw();
  });

  const saver = {
    element,
    get up() {
      return up;
    },
    start,
    stop,
    update,
  };
  /**
   * For tools and tests (as `.wave-field.waveAnchors`): show one variant (a name of VARIANTS) at one place
   * ({ x, y, scale }), without its turn; `null` lets them follow each other again. Answers the variants.
   */
  element.show = (variant, place = { x: 0, y: 0, scale: 1 }) => {
    pinned = variant === null ? null : { variant, place };
    shown = null;
    if (!up) {
      start();
      onShow();
    } else requestDraw();
    return VARIANTS;
  };
  return saver;
}
