/**
 * awake.js - keep the screen on (Screen Wake Lock), and the whole screen for the saver (Fullscreen API). Both where
 * the browser has them and lets the page: a refusal is no error, the clock shows just the same.
 */

/**
 * The screen stays on while `keep(true)` holds and the page is seen. A browser takes the lock back when the page is
 * hidden; it is asked for again when it is seen again.
 * @param {{ window?: Window }} [options]
 */
export function createAwake({ window: win = globalThis.window } = {}) {
  let wanted = false;
  /** @type {WakeLockSentinel | null} */
  let lock = null;
  let asking = false;

  async function take() {
    if (!wanted || lock !== null || asking || win.document.hidden) return;
    const api = win.navigator.wakeLock;
    if (!api) return;
    asking = true;
    try {
      const got = await api.request('screen');
      if (wanted) {
        lock = got;
        got.addEventListener('release', () => {
          if (lock === got) lock = null;
        });
      } else await got.release();
    } catch {
      // low battery, a policy, a page not seen: the screen goes dark in its own time
    } finally {
      asking = false;
    }
  }
  win.document.addEventListener('visibilitychange', () => {
    if (!win.document.hidden) take();
  });

  return {
    keep(on) {
      wanted = on;
      if (on) take();
      else if (lock) {
        const held = lock;
        lock = null;
        held.release().catch(() => {});
      }
    },
    /** For tests: whether the lock is held. */
    get held() {
      return lock !== null;
    },
  };
}

/**
 * The whole screen, taken by a press and given back.
 * @param {{ onLeft: () => void, window?: Window }} options `onLeft`: the person left it (Escape), not this page
 */
export function createWholeScreen({ onLeft, window: win = globalThis.window }) {
  const { document } = win;
  /** true from the press until this page gives it back. */
  let ours = false;
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement !== null || !ours) return;
    ours = false;
    onLeft();
  });
  return {
    async take() {
      const root = document.documentElement;
      if (document.fullscreenElement || typeof root.requestFullscreen !== 'function') return;
      try {
        await root.requestFullscreen({ navigationUI: 'hide' });
        ours = true;
      } catch {
        // not allowed here: the saver fills the window
      }
    },
    give() {
      if (!ours) return;
      ours = false;
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    },
  };
}
