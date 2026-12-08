/**
 * math.js - the MATH screen: arithmetic of wave digits, the balanced quinary glyphs WITH their derivative (the
 * dot), after the owner's guide "Binary Operations Between Two Wave Digits" (2026-12-08).
 *
 *   .ma-head     MATH and what it is
 *   .ma-body     scrolls when the window cannot hold it (the .more-below fade says so)
 *     .ma-calc   the calculator (math-calculator.js): A and B, an operation (add, subtract, interfere, scale, beat
 *                and carrier), one stroke or two; the result the core computes on amplitudes and dots (SPEC §17,
 *                through math-arithmetic.js), line by line, and played a state at a time on the circle of
 *                phases, the double arc wave and the amplitude rule
 *
 * STATE: what the calculator holds belongs to this screen alone, so it lives here and is remembered while the page
 * lives (`remembered`). TIME: nothing here moves with time; `update` returns the end of the running Blink only
 * because the shell's stamp carries it. The animation is the calculator's own, and stops when the screen goes.
 * The shell's arrow keys move the focus as on NOW (the fields' Up / Down are the fields').
 *
 * Nothing here is an Earth unit: EARTH mode shows the same screen.
 */
import { Unit } from '../../../lib/fractonica.js';
import { h, setWords, watchOverflow } from '../../shell/dom.js';
import { buildCalculator } from './math-calculator.js';

/** A and B as typed, per number of strokes (the guide's peak bounce, 10 and 5; one stroke: 1 and 2), the operation. */
const remembered = { texts: { 1: ['1', '2'], 2: ['10', '5'] }, op: 'add', strokes: 2 };

/** @type {import('../contract.js').ScreenModule} */
export const screen = {
  id: 'math',
  mount(host, app) {
    const { frc } = app;
    const blinkLevel = frc.unitLevel(Unit.BLINK);

    const title = h('div', { class: 'caps title' });
    const sub = h('div', { class: 'caps sub' });
    setWords(title, 'math');
    setWords(sub, 'wave digits  ·  arithmetic with the derivative');

    /** @type {{ check: () => void, destroy: () => void } | null} */
    let overflow = null;
    const calculator = buildCalculator(frc, remembered, { resized: () => overflow?.check() });
    const body = h('div', { class: 'ma-body' }, calculator.element);
    const root = h('section', { class: 'math-screen', 'aria-label': 'Math' }, h('header', { class: 'ma-head' }, title, sub), body);
    host.append(root);
    overflow = watchOverflow(body);

    return {
      update(frame) {
        overflow?.check();
        return { next: frame.inCatalogue ? frame.cycle(blinkLevel).end : null };
      },
      unmount() {
        overflow?.destroy();
        calculator.destroy();
        root.remove();
      },
    };
  },
};
