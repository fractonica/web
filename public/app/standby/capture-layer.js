/**
 * capture-layer.js - what is seen while standby films: the countdown, and then the film as it is made.
 *
 *   .capture
 *     .capture-count    which event it is, the Blinks still to come ("65ν" ... "1ν") in a ring with a mark for each,
 *                       NOT THIS ONE
 *     .capture-film     the canvas that is recorded; the square button that ends it early, a ring round it that fills
 *                       as the film runs (half full at the event), and how far the event is
 *
 * Only the picture: what is counted and when it ends is standby.js's.
 */
import { Unit } from '../../lib/fractonica.js';
import { theme } from '../design/tokens.js';
import { ringCarrier } from '../drawing/arcs.js';
import { fitCanvas, stroke } from '../drawing/canvas.js';
import { h, setHidden, setReading, setText, setWords, svg } from '../shell/dom.js';
import { EVENT_WORDS } from './story-words.js';

/** The countdown's ring, px: its canvas, its radius, how long its marks are. */
const RING = Object.freeze({ side: 236, radius: 104, long: 9, short: 5 });
/** The ring round the square button, px. */
const STOP = Object.freeze({ side: 72, radius: 34 });

/** @param {{ frc: import('../../lib/fractonica.js').Fractonica, onPass: () => void, onEnd: () => void }} options */
export function createCaptureLayer({ frc, onPass, onEnd }) {
  const title = h('div', { class: 'capture-title' });
  const event = h('div', { class: 'caps capture-event' });
  const stamp = h('div', { class: 'capture-stamp' });
  const ring = h('canvas', { class: 'capture-ring', 'aria-hidden': 'true' });
  const blinks = h('div', { class: 'capture-blinks' });
  const word = h('div', { class: 'caps capture-word' });
  const pass = h('button', { type: 'button', class: 'caps gl-choice capture-pass', onclick: onPass });
  setWords(pass, 'not this one');
  const count = h(
    'div',
    { class: 'capture-count' },
    h('div', { class: 'capture-who' }, title, event, stamp),
    h('div', { class: 'capture-dial' }, ring, h('div', { class: 'capture-figure' }, word, blinks)),
    pass,
  );

  const canvas = h('canvas', { class: 'capture-canvas', role: 'img', 'aria-label': 'The film' });
  // the camera plays here, under the canvas: some browsers give no pictures from a video that is not in the page
  const video = h('video', { class: 'capture-camera', playsinline: true, muted: true, 'aria-hidden': 'true', tabindex: '-1' });
  video.muted = true;
  const half = STOP.side / 2;
  const arc = svg('path', { class: 'capture-arc' });
  const stop = h(
    'button',
    { type: 'button', class: 'capture-stop', 'aria-label': 'End the film', onclick: onEnd },
    svg(
      'svg',
      { viewBox: `${-half} ${-half} ${STOP.side} ${STOP.side}`, width: STOP.side, height: STOP.side, 'aria-hidden': 'true' },
      svg('circle', { r: STOP.radius, class: 'capture-rim' }),
      arc,
      svg('rect', { x: -13, y: -13, width: 26, height: 26, rx: 5, class: 'capture-square' }),
    ),
  );
  const distance = h('div', { class: 'capture-distance' });
  const film = h('div', { class: 'capture-film', hidden: true }, video, canvas, h('div', { class: 'capture-foot' }, stop, distance));
  const element = h('div', { class: 'capture', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Standby', tabindex: '-1', hidden: true }, count, film);

  return {
    element,
    canvas,
    video,
    /** @param {import('./standby-plan.js').Capture} capture */
    open(capture) {
      setReading(title, capture.title);
      setWords(event, EVENT_WORDS[capture.event]);
      setReading(stamp, capture.stamp);
      setWords(word, 'filming in');
      setHidden(count, false);
      setHidden(film, true);
      setHidden(element, false);
      element.classList.remove('writing');
    },
    close() {
      setHidden(element, true);
      canvas.width = canvas.height = 1; // the last picture is not kept in memory, nor shown at the next film's start
    },
    /**
     * The countdown.
     * @param {string} text the core's: "65ν"
     * @param {number} passed how many of its Blinks have begun
     * @param {number} all how many there are
     */
    count(text, passed, all) {
      setReading(blinks, text);
      const { color, line: weight } = theme();
      ring.style.width = ring.style.height = `${RING.side}px`;
      const ctx = fitCanvas(ring, RING.side, RING.side);
      const middle = RING.side / 2;
      const inner = ringCarrier(frc, middle, middle, RING.radius);
      const every = frc.factor(frc.unitLevel(Unit.BLINK) - 1); // a longer mark at each cycle of the level over the Blink
      const gone = new Path2D();
      const left = new Path2D();
      for (let k = 0; k < all; k += 1) {
        const from = frc.arcPoint(inner, k / all);
        const to = frc.arcPoint(ringCarrier(frc, middle, middle, RING.radius + (k % every === 0 ? RING.long : RING.short)), k / all);
        const path = k < passed ? gone : left;
        path.moveTo(from.x, from.y);
        path.lineTo(to.x, to.y);
      }
      stroke(ctx, gone, { color: color.etch2, width: weight.tick });
      stroke(ctx, left, { color: color.now, width: 1.4 });
    },
    /** The countdown is over and the camera has not come yet. */
    wait() {
      setWords(word, 'the camera wakes');
      setText(blinks, '');
    },
    /** The film's picture takes the countdown's place. */
    film() {
      setHidden(count, true);
      setHidden(film, false);
    },
    /**
     * The film's foot.
     * @param {number} share of the film that has run, 0..1
     * @param {string} text how far the event is, the core's
     */
    run(share, text) {
      arc.setAttribute('d', share > 0 ? frc.arcSvgPath(ringCarrier(frc, 0, 0, STOP.radius), 0, Math.min(1, share)) : '');
      setReading(distance, text);
    },
    /** The story is being written: its last picture stands, nothing can be pressed. */
    write() {
      element.classList.add('writing');
      stop.disabled = true;
      setReading(distance, '');
    },
    /** Give the button back for the next film. */
    ready() {
      stop.disabled = false;
    },
    /** The button that ends the film takes the keyboard. */
    focusStop: () => stop.focus({ preventScroll: true }),
  };
}
