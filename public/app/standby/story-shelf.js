/**
 * story-shelf.js - the stories of this browser: IndexedDB `fractonica`, one store `stories` (docs/GUIDE.md, "Standby").
 *
 * A story:
 *   id        its own name, random
 *   name      what the browser was called when it was filmed ("Browser")
 *   emoji     one, at random
 *   title     "35η David"
 *   event     'ascent' | 'peak' | 'descent' | 'valley'
 *   stamp     the event's stamp, to the Blink
 *   time      the event, microseconds of the clock's time line, as text
 *   type      the file's ("video/mp4;codecs=avc1.42E028,mp4a.40.2")
 *   size      bytes
 *   seconds   how long it is
 *   blob      the file
 *
 * A story that finds no room is not lost at once and pushes no older one out: it stays in memory, in the list (`loose`),
 * to be saved as a file, and goes on the shelf when a deleted one has made room.
 */

const DATABASE = 'fractonica';
const STORE = 'stories';

/** An IDBRequest or IDBTransaction as a promise. */
const settled = (request, done = 'onsuccess') =>
  new Promise((resolve, reject) => {
    request[done] = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    if ('onabort' in request) request.onabort = () => reject(request.error ?? new DOMException('aborted', 'AbortError'));
  });

/** @param {{ window?: Window }} [options] */
export function createShelf({ window: win = globalThis.window } = {}) {
  let opening = null;
  /** Stories the browser would not keep, newest first. */
  let loose = [];

  function open() {
    opening ??= (async () => {
      const request = win.indexedDB.open(DATABASE, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
      const database = await settled(request);
      // another tab opens a newer version, or the browser clears its data: open again when asked again
      database.onversionchange = () => {
        database.close();
        opening = null;
      };
      database.onclose = () => (opening = null);
      return database;
    })();
    opening.catch(() => (opening = null));
    return opening;
  }

  async function write(change) {
    const database = await open();
    const transaction = database.transaction(STORE, 'readwrite');
    const over = settled(transaction, 'oncomplete');
    change(transaction.objectStore(STORE));
    await over;
  }

  const shelf = {
    /** Every story, the newest event first; those the browser did not keep among them (`loose: true`). */
    async list() {
      let kept = [];
      try {
        const database = await open();
        kept = await settled(database.transaction(STORE, 'readonly').objectStore(STORE).getAll());
      } catch {
        // no IndexedDB here (a private window of some browsers): only what is in memory
      }
      return [...loose.map((story) => ({ ...story, loose: true })), ...kept].sort((a, b) => (BigInt(a.time) < BigInt(b.time) ? 1 : -1));
    },
    /** @returns {Promise<null | 'full' | 'unkept'>} null: it is on the shelf; else it is loose, and why */
    async put(story) {
      try {
        await write((store) => store.put(story));
        loose = loose.filter((other) => other.id !== story.id);
        return null;
      } catch (error) {
        if (!loose.some((other) => other.id === story.id)) loose = [story, ...loose];
        return error?.name === 'QuotaExceededError' ? 'full' : 'unkept';
      }
    },
    /** Delete a story, and try the loose ones again. @returns {Promise<boolean>} whether every story is on the shelf now */
    async remove(id) {
      if (loose.some((story) => story.id === id)) loose = loose.filter((story) => story.id !== id);
      else await write((store) => store.delete(id));
      for (const story of [...loose]) await shelf.put(story);
      return loose.length === 0;
    },
    /** Ask the browser not to clear the stories away by itself when it needs room. */
    async hold() {
      try {
        await win.navigator.storage?.persist?.();
      } catch {
        // it may clear them
      }
    },
  };
  return shelf;
}
