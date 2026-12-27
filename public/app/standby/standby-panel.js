/**
 * standby-panel.js - the STANDBY panel and the mark that opens it (docs/GUIDE.md, "Standby").
 *
 *   .standby-mark       a disc half dark, beside the mode's ring; lit while standby is on
 *   .standby-panel      over the page (a phone: all of it; a desktop: beside the rail)
 *     SCREEN SAVER      START
 *     STANDBY           OFF / ON, what is captured next and how far off it is, or why nothing is
 *     EVENTS            ASCENT, PEAK, DESCENT, VALLEY
 *     NAME              what the stories are signed with
 *     STORIES           each with PLAY, SAVE and DELETE (which asks for a second press)
 *
 * It shows what it is told and says what was pressed; standby.js does the rest. PURE mode names no Earth unit here:
 * a story has no date, no length and no size but in EARTH mode, where its Earth moment is added.
 */
import { ringCarrier } from '../drawing/arcs.js';
import { h, setHidden, setReading, setText, setWords, svg, watchOverflow } from '../shell/dom.js';
import { steadyCaret } from '../shell/steady-caret.js';
import { EVENTS } from './standby-plan.js';
import { NAME_LENGTH } from './standby-settings.js';
import { EVENT_WORDS } from './story-words.js';

/** A second press on DELETE counts for this long, ms. */
const SURE_MS = 6000;

/** The mark: a ring of the mode's size, its right half filled: on one side light, on the other dark. */
function markSvg(frc) {
  return svg(
    'svg',
    { class: 'mode-ring', viewBox: '-9 -9 18 18', width: 18, height: 18, 'aria-hidden': 'true' },
    svg('circle', { r: 8.5, class: 'ink' }),
    svg('path', { d: `${frc.arcSvgPath(ringCarrier(frc, 0, 0, 5.4), 0, 0.5)}Z`, class: 'solid' }),
  );
}

const button = (words, attributes = {}) => {
  const element = h('button', { type: 'button', ...attributes, class: `caps gl-choice ${attributes.class ?? ''}`.trim() });
  setWords(element, words);
  return element;
};

/**
 * @param {object} options
 * @param {import('../../lib/fractonica.js').Fractonica} options.frc
 * @param {ReturnType<typeof import('./standby-settings.js').createSettings>} options.settings
 * @param {{ open(): void, close(): void, saver(): void, on(value: boolean): void, event(event: string, chosen: boolean): void,
 *   name(text: string): void, play(story: object): void, save(story: object): void, remove(story: object): void }} options.does
 */
export function createPanel({ frc, settings, does }) {
  const mark = h('button', { type: 'button', class: 'standby-mark', 'aria-haspopup': 'dialog', onclick: () => does.open() }, markSvg(frc));

  const title = h('h2', { class: 'caps title', id: 'standby-title' });
  setWords(title, 'standby');
  const close = button('close', { class: 'sb-close', onclick: () => does.close() });
  const section = (words, ...children) => {
    const label = h('h3', { class: 'caps sb-label' });
    setWords(label, words);
    return h('section', { class: 'sb-section' }, label, ...children);
  };
  const choices = (...children) => h('div', { class: 'sb-choices' }, ...children);

  const start = button('start', { class: 'sb-start', 'aria-label': 'Start the screen saver', onclick: () => does.saver() });

  const off = button('off', { onclick: () => does.on(false), 'aria-label': 'Standby off' });
  const on = button('on', { onclick: () => does.on(true), 'aria-label': 'Standby on' });
  const nextTitle = h('span', { class: 'sb-title' });
  const nextEvent = h('span', { class: 'caps sb-event' });
  const nextIn = h('span', { class: 'sb-in' });
  const nextEarth = h('span', { class: 'earth', hidden: true });
  const next = h('div', { class: 'sb-next', hidden: true }, h('div', { class: 'sb-line' }, nextTitle, nextEvent), h('div', { class: 'sb-line' }, nextIn, nextEarth));
  const problem = h('p', { class: 'sb-words', role: 'status' });

  const events = new Map(
    EVENTS.map((event) => [event, button(EVENT_WORDS[event], { dataset: { event }, onclick: () => does.event(event, !settings.events.has(event)) })]),
  );

  const name = h('input', {
    type: 'text',
    class: 'sb-name',
    'aria-label': 'Name on the stories',
    maxlength: NAME_LENGTH,
    autocomplete: 'off',
    autocapitalize: 'words',
    spellcheck: 'false',
    enterkeyhint: 'done',
    onchange: () => {
      does.name(name.value);
      name.value = settings.name;
    },
    onkeydown: (event) => {
      if (event.key === 'Enter') name.blur();
    },
  });
  name.value = settings.name;
  const field = h('div', { class: 'sb-field' }, name);
  steadyCaret(name, field, () => 1);

  const shelfWords = h('p', { class: 'sb-words', role: 'status' });
  const list = h('ul', { class: 'sb-stories' });

  const body = h(
    'div',
    { class: 'sb-body' },
    section('screen saver', choices(start)),
    section('standby', choices(off, on), next, problem),
    section('events', choices(...events.values())),
    section('name', field),
    section('stories', shelfWords, list),
  );
  const element = h(
    'div',
    { class: 'standby-panel', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'standby-title', tabindex: '-1', hidden: true },
    h('div', { class: 'sb-head' }, title, close),
    body,
  );
  const overflow = watchOverflow(body);

  /** What the person set. */
  function reflect() {
    const isOn = settings.on;
    mark.classList.toggle('lit', isOn);
    mark.setAttribute('aria-label', isOn ? 'Standby and screen saver. Standby is on' : 'Standby and screen saver');
    off.setAttribute('aria-pressed', String(!isOn));
    on.setAttribute('aria-pressed', String(isOn));
    for (const [event, choice] of events) choice.setAttribute('aria-pressed', String(settings.events.has(event)));
  }

  /**
   * What is captured next, or why nothing is.
   * @param {{ title: string, event: string, distance: string, earth: string } | null} what
   * @param {string} words '' for none
   */
  function tell(what, words) {
    setHidden(next, what === null);
    if (what) {
      setReading(nextTitle, what.title);
      setWords(nextEvent, EVENT_WORDS[what.event]);
      setReading(nextIn, what.distance);
      setText(nextEarth, what.earth);
      setHidden(nextEarth, what.earth === '');
    }
    setText(problem, words);
    setHidden(problem, words === '');
  }

  /** DELETE asks for a second press: it says so, and forgets the first after a while. */
  function deleteButton(story) {
    const plain = 'delete';
    const element = button(plain, { 'aria-label': `Delete ${story.title}, ${EVENT_WORDS[story.event]}` });
    let sure = null;
    const forget = () => {
      clearTimeout(sure);
      sure = null;
      setWords(element, plain);
      element.classList.remove('sure');
      element.setAttribute('aria-label', `Delete ${story.title}, ${EVENT_WORDS[story.event]}`);
    };
    element.addEventListener('click', () => {
      if (sure !== null) {
        forget();
        does.remove(story);
        return;
      }
      setWords(element, 'yes, delete');
      element.classList.add('sure');
      element.setAttribute('aria-label', `Press again to delete ${story.title}, ${EVENT_WORDS[story.event]}`);
      sure = setTimeout(forget, SURE_MS);
    });
    element.addEventListener('blur', () => sure !== null && forget());
    return element;
  }

  /**
   * The list of the stories.
   * @param {{ story: object, stamp: string, earth: string }[]} rows newest first
   * @param {string} words what the shelf says ('' for none)
   */
  function show(rows, words) {
    const said = words || (rows.length === 0 ? 'None yet.' : '');
    setText(shelfWords, said);
    setHidden(shelfWords, said === '');
    list.replaceChildren(
      ...rows.map(({ story, stamp, earth }) => {
        const who = h('span', { class: 'sb-title' });
        setReading(who, story.title);
        const what = h('span', { class: 'caps sb-event' });
        setWords(what, EVENT_WORDS[story.event]);
        const when = h('span', { class: 'sb-stamp' });
        setReading(when, stamp);
        const by = `${story.title}, ${EVENT_WORDS[story.event]}`;
        return h(
          'li',
          { class: 'sb-story', dataset: { id: story.id } },
          h('span', { class: 'sb-emoji', text: story.emoji, 'aria-hidden': 'true' }),
          h('div', { class: 'sb-line' }, who, what),
          h('div', { class: 'sb-line' }, h('span', { class: 'sb-by', text: story.name }), when),
          earth ? h('span', { class: 'earth', text: earth }) : null,
          choices(
            button('play', { 'aria-label': `Play ${by}`, onclick: () => does.play(story) }),
            button('save', { 'aria-label': `Save ${by} as a file`, onclick: () => does.save(story) }),
            deleteButton(story),
          ),
        );
      }),
    );
    overflow.check();
  }

  reflect();
  return {
    mark,
    element,
    get open() {
      return !element.hidden;
    },
    setOpen(value) {
      if (!value && name.value !== settings.name) does.name(name.value);
      setHidden(element, !value);
      mark.setAttribute('aria-expanded', String(value));
      if (value) {
        name.value = settings.name;
        overflow.check();
      }
    },
    reflect,
    tell,
    show,
  };
}
