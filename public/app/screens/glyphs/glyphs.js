/**
 * glyphs.js - the GLYPHS screen: the balanced quinary glyphs the app draws, all of them at once, and a
 * converter from a decimal number to glyphs.
 *
 *   .gl-head          GLYPHS and what they are
 *   .gl-body          scrolls when the window cannot hold it (the .more-below fade says so)
 *     .gl-phase       the cycle (glyphs-figures.js buildCycle): 48 two-stroke states round a circle, the 8
 *                     one-stroke states outside it; the state the focused level is in now lit, with the
 *                     states it has gone through along the rail; at the centre the state picked, or the lit one
 *     .gl-scalars     the 5 x 5 two-stroke scalar glyphs (-12..12) and the line of five one-stroke ones (-2..2)
 *     .gl-convert     a whole number in base 10 -> glyphs: scalar (balanced base 5 or 25) or phase (an odometer
 *                     of base 8 or 48), one stroke or two (glyphs-reading.js convert)
 *
 * Input: a glyph of the cycle is picked by a click or a tap (again: back to the lit one); Left / Right (and Up /
 * Down) step the pick round its ring (`step`). The converter reads its field on every keystroke. (The calculator of
 * glyphs with their derivative is the MATH screen's.)
 *
 * STATE: what is picked and what the converter holds belong to this screen alone, so they live here and are
 * remembered while the page lives (`remembered`). TIME: the screen is drawn again when the focused level's state
 * changes (its `nextChange`, from the core's phase through the shim) or the running Blink ends (the shell's stamp).
 *
 * Nothing here is an Earth unit: EARTH mode shows the same screen.
 */
import { Unit } from '../../../lib/fractonica.js';
import { quinaryStateCount } from '../../model/shim-quinary-glyph.js';
import { quinarySvg } from '../../drawing/glyphs.js';
import { h, setText, setWords, watchOverflow } from '../../shell/dom.js';
import { steadyCaret } from '../../shell/steady-caret.js';
import { buildCycle, buildScalarChart } from './glyphs-figures.js';
import { KINDS, LARGEST, convert, describeState, parseDecimal } from './glyphs-reading.js';

/** px per design unit of the converter's glyphs (the countdowns' size). */
const OUT_U = 5;

/** What the screen keeps between visits while the page lives. */
const remembered = { picked: null, text: '100', kind: 'scalar', strokes: 2 };

const mod = (n, m) => ((n % m) + m) % m;

/** @type {import('../contract.js').ScreenModule} */
export const screen = {
  id: 'glyphs',
  mount(host, app) {
    const { store, frc } = app;
    const blinkLevel = frc.unitLevel(Unit.BLINK);

    // --- the head -----------------------------------------------------------------
    const title = h('div', { class: 'caps title' });
    const sub = h('div', { class: 'caps sub' });
    setWords(title, 'glyphs');
    setWords(sub, 'balanced quinary  ·  scalar and phase');

    // --- the cycle ----------------------------------------------------------------
    const cycle = buildCycle(frc);
    const centreHead = h('div', { class: 'caps gl-c-head' });
    const centreValue = h('div', { class: 'gl-c-value value' });
    const centreSlope = h('div', { class: 'caps gl-c-slope' });
    const centreText = h('div', { class: 'gl-centre-text', 'aria-live': 'polite' }, centreHead, centreValue, centreSlope);
    const figure = h('div', { class: 'gl-cycle', role: 'group', tabindex: 0, 'aria-roledescription': 'cycle of glyphs' }, cycle.element, centreText);
    const phaseCaption = h('div', { class: 'caps gl-caption' });
    setWords(phaseCaption, `phase  ·  ${quinaryStateCount(2)} states of two strokes inside, ${quinaryStateCount(1)} of one outside`);
    const phase = h('section', { class: 'gl-phase', 'aria-label': 'Phase glyphs' }, phaseCaption, figure);

    // --- the scalars --------------------------------------------------------------
    const scalarCaption = h('div', { class: 'caps gl-caption' });
    setWords(scalarCaption, 'scalar  ·  two strokes, then one');
    const scalars = h('section', { class: 'gl-scalars', 'aria-label': 'Scalar glyphs' }, scalarCaption, buildScalarChart(frc));

    // --- the converter ------------------------------------------------------------
    const input = h('input', { type: 'text', class: 'goto-input gl-input', 'aria-label': 'A whole number in base 10', inputmode: 'numeric', autocomplete: 'off', spellcheck: 'false', maxlength: '28', placeholder: 'BASE 10' });
    input.value = remembered.text;
    const choice = (group, value, words, onpick) => {
      const button = h('button', { type: 'button', class: 'caps gl-choice', dataset: { [group]: String(value) }, onclick: onpick });
      setWords(button, words);
      return button;
    };
    const kindButtons = KINDS.map((kind) => choice('kind', kind, kind, () => setConverter({ kind })));
    const strokeButtons = [1, 2].map((strokes) => choice('strokes', strokes, strokes === 1 ? 'one stroke' : 'two strokes', () => setConverter({ strokes })));
    const outGlyphs = h('div', { class: 'gl-out' });
    const note = h('output', { class: 'caps gl-note', 'aria-live': 'polite' });
    const form = h('form', { class: 'gl-form', onsubmit: (event) => event.preventDefault() }, input);
    const convertCaption = h('div', { class: 'caps gl-caption' });
    setWords(convertCaption, 'convert  ·  base 10 to glyphs');
    const converter = h(
      'section',
      { class: 'gl-convert', 'aria-label': 'Convert a number to glyphs' },
      convertCaption,
      form,
      h('div', { class: 'gl-choices', role: 'group', 'aria-label': 'Kind of glyph' }, ...kindButtons),
      h('div', { class: 'gl-choices', role: 'group', 'aria-label': 'Strokes' }, ...strokeButtons),
      outGlyphs,
      note,
    );
    input.addEventListener('input', () => {
      remembered.text = input.value;
      drawConverter();
    });

    const body = h('div', { class: 'gl-body' }, phase, h('div', { class: 'gl-side' }, scalars, converter));
    const root = h('section', { class: 'glyph-screen', 'aria-label': 'Glyphs' }, h('header', { class: 'gl-head' }, title, sub), body);
    host.append(root);
    const overflow = watchOverflow(body);
    const dropCaret = steadyCaret(input, form, () => Number(getComputedStyle(input).getPropertyValue('--goto-scale')) || 1);
    // the form's invisible hit area (app.css, touch targets) is part of the field: a touch there types into it
    form.addEventListener('pointerdown', (event) => {
      if (event.target !== form) return;
      event.preventDefault();
      input.focus();
    });

    // --- the converter's drawing ----------------------------------------------------
    function setConverter(change) {
      Object.assign(remembered, change);
      drawConverter();
    }

    function drawConverter() {
      const { kind, strokes } = remembered;
      for (const button of kindButtons) button.setAttribute('aria-pressed', String(button.dataset.kind === kind));
      for (const button of strokeButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.strokes) === strokes));
      const read = parseDecimal(remembered.text);
      const result = read.ok ? convert(read.n, kind, strokes) : read;
      outGlyphs.replaceChildren();
      if (!result.ok) {
        const why = {
          empty: 'type a whole number',
          digits: 'digits only, a sign in front',
          large: `up to ${frc.formatCount(LARGEST)} either way`,
          negative: 'a phase counts up from 0',
        }[result.why];
        setWords(note, why);
        outGlyphs.dataset.states = '';
        return;
      }
      outGlyphs.append(
        ...result.glyphs.map(({ state, digit, weight }) =>
          h(
            'div',
            { class: 'gl-cell' },
            quinarySvg(state, { u: OUT_U, strokes }),
            h('span', { class: 'gl-num', text: kind === 'scalar' ? frc.formatCountSigned(digit) : frc.formatCount(digit) }),
            h('span', { class: 'gl-weight', text: `× ${frc.formatCount(weight)}` }),
          ),
        ),
      );
      outGlyphs.dataset.states = result.glyphs.map((glyph) => glyph.state).join(' ');
      const count = result.glyphs.length;
      setWords(note, `${kind === 'scalar' ? 'balanced base' : 'base'} ${result.base}  ·  ${count} ${count === 1 ? 'glyph' : 'glyphs'}`);
    }
    drawConverter();

    // --- the cycle's picking ----------------------------------------------------------
    /** The two-stroke state lit now (null outside the catalogue), as the last pass saw it. */
    let lit = null;

    function pick(next) {
      remembered.picked = next;
      drawCycle();
    }

    figure.addEventListener('click', (event) => {
      const group = event.target instanceof Element ? event.target.closest('.gl-glyph') : null;
      if (!group) return;
      const next = { strokes: Number(group.dataset.strokes), index: Number(group.dataset.index) };
      const same = remembered.picked?.strokes === next.strokes && remembered.picked.index === next.index;
      pick(same ? null : next);
    });

    function drawCycle() {
      const picked = remembered.picked;
      const shown = picked ?? (lit === null ? null : { strokes: 2, index: lit });
      cycle.update({ lit, selected: picked, centre: shown });
      if (!shown) {
        setText(centreHead, '');
        setText(centreValue, '');
        setText(centreSlope, '');
        figure.setAttribute('aria-label', 'Cycle of glyphs');
        return;
      }
      const state = describeState(shown.index, shown.strokes);
      const head = picked ? `state ${state.index} of ${state.count}` : `${frc.formatLevelName(store.state.focus)} now  ·  state ${state.index} of ${state.count}`;
      setWords(centreHead, head);
      setText(centreValue, frc.formatCountSigned(state.value));
      setWords(centreSlope, `${state.slope}${shown.strokes === 1 ? '  ·  one stroke' : ''}`);
      figure.setAttribute('aria-label', `Cycle of glyphs. ${head}: ${frc.formatCountSigned(state.value)}, ${state.slope}`);
    }

    return {
      update(frame) {
        let next = null;
        lit = null;
        if (frame.inCatalogue) {
          const quinary = frame.quinary(store.state.focus);
          lit = quinary.state;
          // the lit state's change, or the end of the running Blink (the shell's stamp carries it) if sooner
          const blinkEnd = frame.cycle(blinkLevel).end;
          next = quinary.nextChange !== null && quinary.nextChange < blinkEnd ? quinary.nextChange : blinkEnd;
        }
        drawCycle();
        overflow.check();
        return { next };
      },
      step(delta) {
        const from = remembered.picked ?? { strokes: 2, index: lit ?? 0 };
        pick({ strokes: from.strokes, index: mod(from.index + delta, quinaryStateCount(from.strokes)) });
        return true;
      },
      unmount() {
        overflow.destroy();
        dropCaret();
        root.remove();
      },
    };
  },
};
