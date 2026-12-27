/**
 * standby-settings.js - what the person set on the STANDBY panel, remembered in localStorage:
 *
 *   fractonica.standby          'on' | 'off'      whether standby is on
 *   fractonica.standby.events   'ascent descent'  the events that are captured (standby-plan.js EVENTS)
 *   fractonica.standby.name     'Browser'         what the stories are signed with
 *
 * A pinned page (?t=) is a picture of one instant: it begins with the defaults, and what is changed on it is
 * forgotten with it (the store's rule: nothing is written). Pure but for the storage it is given.
 */
import { EVENTS } from './standby-plan.js';

export const STORAGE_KEYS = Object.freeze({ on: 'fractonica.standby', events: 'fractonica.standby.events', name: 'fractonica.standby.name' });
/** The two that ring on the iPhone: where a Helion begins, and its Node. */
export const DEFAULT_EVENTS = Object.freeze(['ascent', 'descent']);
export const DEFAULT_NAME = 'Browser';
export const NAME_LENGTH = 40;

/** A name as it is kept: one line, no spaces round it, not too long; none at all is `Browser`. */
export function cleanName(text) {
  const name = [...String(text ?? '').replace(/[\s\p{Cc}]+/gu, ' ').trim()].slice(0, NAME_LENGTH).join('').trim();
  return name || DEFAULT_NAME;
}

/** The events of a remembered word list; what is not an event is left out, and nothing remembered is the default. */
export function parseEvents(text) {
  if (typeof text !== 'string') return new Set(DEFAULT_EVENTS);
  const words = text.split(' ');
  return new Set(EVENTS.filter((event) => words.includes(event)));
}

/**
 * @param {{ pinned: boolean, window?: Window }} options
 */
export function createSettings({ pinned, window: win = globalThis.window }) {
  const read = (key) => {
    if (pinned) return null;
    try {
      return win.localStorage?.getItem(key) ?? null;
    } catch {
      return null;
    }
  };
  const write = (key, value) => {
    if (pinned) return;
    try {
      win.localStorage?.setItem(key, value);
    } catch {
      // remembering is a convenience
    }
  };
  let on = read(STORAGE_KEYS.on) === 'on';
  let events = parseEvents(read(STORAGE_KEYS.events));
  let name = cleanName(read(STORAGE_KEYS.name));

  return {
    pinned,
    get on() {
      return on;
    },
    /** @returns {ReadonlySet<string>} */
    get events() {
      return events;
    },
    get name() {
      return name;
    },
    setOn(value) {
      on = value === true;
      write(STORAGE_KEYS.on, on ? 'on' : 'off');
    },
    setEvent(event, chosen) {
      if (!EVENTS.includes(event)) return;
      events = new Set(EVENTS.filter((each) => (each === event ? chosen : events.has(each))));
      write(STORAGE_KEYS.events, [...events].join(' '));
    },
    setName(text) {
      name = cleanName(text);
      write(STORAGE_KEYS.name, name);
    },
  };
}
