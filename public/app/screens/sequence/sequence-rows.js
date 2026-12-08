/**
 * sequence-rows.js - the DOM of the SEQUENCE: real text for every entry, readable by assistive technology,
 * placed by sequence.js along the rim of the wheel (as the LADDER's rows are).
 *
 *   .seq-row x 77   an entry at rest: its term ("29η"), its name, what the name means under it; at the right the
 *                   ζ's heading beside the first entry of each ζ ("ζ 1 OF 7"), and in EARTH mode when it starts
 *   .seq-focus      the entry at the middle, large: "HELION · 1 OF 11", "ζ 4 OF 7 · NOW", the name, its meaning,
 *                   its term with the beads of its ζ, and in EARTH mode when it runs
 *
 * Text comes from sequence-reading.js (the core's names, terms and places; the shim's meanings). The Earth
 * cells are written in EARTH mode and are EMPTY AND HIDDEN in PURE mode (test/browser.test.js reads the page).
 * The entry that closes the circle carries `.closing` (its words in the one red).
 */
import { beadRow } from '../../drawing/marks.js';
import { EARTH_SIGN } from '../../model/earth.js';
import { h, setHidden, setReading, setText, setWords } from '../../shell/dom.js';
import { WORDS, describeEntry } from './sequence-reading.js';

/** An Earth cell: hidden and empty until EARTH mode fills it. */
const earthCell = (className) => h('span', { class: `earth ${className}`, hidden: true });

/** Fill or clear an Earth cell; `sign` leads it with the Earth sign (it shares a block with pure notation). */
function setEarth(cell, words, sign = false) {
  const key = `${sign ? EARTH_SIGN : ''}${words}`;
  if (cell.dataset.text === key) return;
  cell.dataset.text = key;
  cell.replaceChildren();
  setHidden(cell, words === '');
  if (words === '') return;
  if (sign) cell.append(h('span', { class: 'sign', 'aria-hidden': 'true', text: EARTH_SIGN }));
  cell.append(words);
}

/**
 * Build the rows for `count` entries (they are written by `write`).
 * @param {number} count
 */
export function buildRows(count) {
  const rows = [];
  for (let index = 0; index < count; index++) {
    const row = {
      index,
      term: h('span', { class: 's-term' }),
      name: h('span', { class: 'caps s-name' }),
      meaning: h('span', { class: 'caps s-meaning' }),
      letter: h('span', { class: 's-letter' }),
      groupPlace: h('span', { class: 'caps s-group-place' }),
      earth: earthCell('s-earth'),
    };
    row.group = h('span', { class: 's-group', hidden: true }, row.letter, row.groupPlace);
    row.element = h(
      'div',
      { class: 'seq-row', role: 'option', id: `seq-${index}`, 'aria-selected': 'false', 'aria-posinset': index + 1, 'aria-setsize': count, dataset: { index: String(index) }, hidden: true },
      row.term,
      row.name,
      row.meaning,
      row.group,
      row.earth,
    );
    rows.push(row);
  }

  const beads = beadRow();
  const focus = {
    title: h('span', { class: 'caps sf-title' }),
    group: h('span', { class: 'caps sf-group' }),
    now: h('span', { class: 'caps sf-now', hidden: true }),
    name: h('span', { class: 'sf-name' }),
    meaning: h('span', { class: 'caps sf-meaning' }),
    term: h('span', { class: 'sf-term' }),
    beads,
    earth: earthCell('sf-earth'),
  };
  focus.element = h(
    'div',
    { class: 'seq-focus', role: 'option', id: 'seq-focus', 'aria-selected': 'true', 'aria-setsize': count },
    focus.title,
    h('span', { class: 'sf-note' }, focus.group, focus.now),
    focus.name,
    focus.meaning,
    h('span', { class: 'sf-value' }, focus.term, beads.element),
    focus.earth,
  );

  let writtenFor = null;
  let focusKey = '';

  return {
    rows,
    focus,
    /**
     * Write every row for a reading (cheap when the reading is the one already written).
     * @param {import('./sequence-reading.js').SequenceReading} reading
     * @param {'pure' | 'earth'} mode
     */
    write(reading, mode) {
      if (reading === writtenFor) return;
      writtenFor = reading;
      focusKey = '';
      const earth = mode === 'earth';
      reading.entries.forEach((entry, index) => {
        const row = rows[index];
        if (!row) return;
        setReading(row.term, entry.term);
        setWords(row.name, entry.shown);
        setWords(row.meaning, entry.meaning);
        setHidden(row.group, !entry.opensGroup);
        setText(row.letter, entry.opensGroup ? reading.group : '');
        setWords(row.groupPlace, entry.opensGroup ? entry.groupPlace : '');
        setEarth(row.earth, earth && entry.earth ? entry.earth.start : '');
        row.element.classList.toggle('closing', entry.closing);
        row.element.classList.toggle('running', index === reading.running);
        row.element.setAttribute('aria-label', describeEntry(reading, index, earth));
      });
    },
    /**
     * Fill the large entry.
     * @param {import('./sequence-reading.js').SequenceReading} reading
     * @param {number} index
     * @param {'pure' | 'earth'} mode
     */
    writeFocus(reading, index, mode) {
      const entry = reading.entries[index];
      const key = `${index}|${mode}`;
      if (!entry || key === focusKey) return false;
      focusKey = key;
      const earth = mode === 'earth';
      const running = index === reading.running;
      focus.element.dataset.index = String(index);
      focus.element.classList.toggle('closing', entry.closing);
      focus.element.classList.toggle('running', running);
      focus.element.setAttribute('aria-posinset', String(index + 1));
      focus.element.setAttribute('aria-label', describeEntry(reading, index, earth));
      setWords(focus.title, `${reading.unit}  ·  ${entry.place}`);
      setWords(focus.group, `${reading.group} ${entry.groupPlace}`);
      setHidden(focus.now, !running);
      setWords(focus.now, running ? `·  ${WORDS.now}` : '');
      setText(focus.name, entry.shown);
      setWords(focus.meaning, entry.meaning);
      setReading(focus.term, entry.term);
      beads.update(entry.siblings, entry.local, 9);
      setEarth(focus.earth, earth && entry.earth ? entry.earth.span : '', true);
      return true;
    },
    /** Forget what was written (the next write and writeFocus write everything). */
    reset() {
      writtenFor = null;
      focusKey = '';
    },
  };
}
