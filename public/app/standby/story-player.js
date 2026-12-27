/**
 * story-player.js - a story played over the page: a press stops it and lets it go on, a thin line says how far it is,
 * CLOSE (or Escape) leaves it. The browser's own controls are not used: they count in an Earth clock's units.
 */
import { h, setHidden, setWords } from '../shell/dom.js';

/** @param {{ onClose: () => void }} options */
export function createPlayer({ onClose }) {
  const video = h('video', { class: 'player-video', playsinline: true });
  const line = h('div', { class: 'player-line' });
  const hold = h('button', { type: 'button', class: 'player-hold', 'aria-label': 'Play or stop' }, video);
  const close = h('button', { type: 'button', class: 'caps gl-choice player-close', onclick: onClose });
  setWords(close, 'close');
  const element = h('div', { class: 'player', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Story', tabindex: '-1', hidden: true }, hold, h('div', { class: 'player-track', 'aria-hidden': 'true' }, line), close);
  let url = null;
  let seconds = 0;
  let frame = null;

  const go = () => video.play().catch(() => {}); // a browser may want the press first: the next one plays
  hold.addEventListener('click', () => (video.paused ? go() : video.pause()));

  function follow() {
    frame = null;
    const share = seconds > 0 ? Math.min(1, video.currentTime / seconds) : 0;
    line.style.width = `${(video.ended ? 1 : share) * 100}%`;
    if (!video.paused) frame = requestAnimationFrame(follow);
  }
  for (const type of ['play', 'pause', 'ended', 'seeked']) video.addEventListener(type, () => frame === null && follow());

  return {
    element,
    /** Whether a story is running now. */
    get playing() {
      return !element.hidden && !video.paused;
    },
    get open() {
      return !element.hidden;
    },
    /** @param {{ blob: Blob, seconds: number, title: string }} story */
    show(story) {
      this.close();
      url = URL.createObjectURL(story.blob);
      seconds = story.seconds;
      element.setAttribute('aria-label', `Story: ${story.title}`);
      video.src = url;
      line.style.width = '0%';
      setHidden(element, false);
      go();
    },
    /** The button that holds the story takes the keyboard. */
    focusHold: () => hold.focus({ preventScroll: true }),
    close() {
      if (element.hidden) return;
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
      url = null;
      setHidden(element, true);
    },
  };
}
