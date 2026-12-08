/**
 * math-calculator.js - the MATH screen's calculator: two wave digits (glyphs WITH their derivative, the dot), one
 * operation the core computes on their amplitudes and dots (math-arithmetic.js, SPEC §17), and an animation that
 * plays it on the phases (the owner's guide, 2026-12-08). Its form controls are the GLYPHS converter's (.gl-form,
 * .gl-input, .gl-choice, .gl-note, .gl-caption in styles/glyphs.css); the rest is styles/math.css.
 *
 *   section.ma-calc
 *     .ma-inputs     A and B: a state back, the field ("9^" is the falling 9; Up / Down in the field step it too),
 *                    a state on, the glyph, its phase and slope
 *     .ma-ops        the operation: add, subtract, interfere, scale, beat · carrier; one stroke or two
 *     .ma-figure     svg.ma-circle: the 4M phases round a circle, clockwise from the node at 12 (the peak at 3, the
 *                    valley at 9; the falling half, the dotted states, marked inside the rail), A, B and the
 *                    walkers, the way walked (or, for scale, the hops as chords); the walkers' glyphs in the middle
 *                    svg.ma-wave: two cycles of the double arc wave (the core's wave roots: an arc above the axis, an
 *                    arc below), from -2M to 6M so that every walk is drawn without a jump; the peak and valley lines
 *                    the amplitude bounces off; A, B, the walkers and the way walked; beside it the amplitude rule,
 *                    -M .. M, with each walker's amplitude, the way it moves (the dot is the way down) and its glyph
 *     .ma-result     the result's glyphs and the computation line by line: the rule, the raw sum, the bounce, the
 *                    phase arithmetic it is
 *     .ma-replay     the animation again
 *
 * The animation steps the walkers a state at a time (walkOf): a phase is discrete, so nothing glides; under reduced
 * motion the result is shown at once. Places come from the core (`frc.arcPoint` on a ring carrier and on the wave
 * roots), so no trigonometry is written here; colours are CSS (styles/math.css).
 */
import { ringCarrier } from '../../drawing/arcs.js';
import { quinaryInk, quinarySvg, quinaryTop } from '../../drawing/glyphs.js';
import { prefersReducedMotion } from '../../instrument/motion.js';
import { h, setText, setWords, svg } from '../../shell/dom.js';
import { steadyCaret } from '../../shell/steady-caret.js';
import { OPERATIONS, extremeOf, waveArithmetic } from './math-arithmetic.js';

/** The figures in their own units. */
export const CALC = Object.freeze({
  circle: { half: 120, r: 84, falling: 76, quarters: 104, quarterU: 1.5, marks: 70, centreU: 3.6, centreY: -6 },
  wave: { r: 30, left: 30, half: 50, rule: 296, ruleGlyph: 12, glyphU: 1.7 },
});
/** The walk's pace: a whole walk takes about this long, a step no less and no more than these (ms). */
const PACE = { walk: 1500, min: 70, max: 280, turn: 650 };
/** px per design unit of the operands' and the result's glyphs. */
const INPUT_U = 3.6;
const RESULT_U = 5;
/** What each operation is called, as a button and to assistive technology. */
const NAMES = { add: 'add', subtract: 'subtract', interfere: 'interfere', scale: 'scale', pair: 'beat · carrier' };
const SPOKEN = { add: 'plus', subtract: 'minus', interfere: 'interfering with', scale: 'scaled by', pair: 'beat and carrier of' };

const fixed = (value) => Number(value.toFixed(3));
const mod = (n, m) => ((n % m) + m) % m;

/** An operation's mark, drawn (the guide's circled signs; the circled plus is not written as a character: in this
 *  app it marks Earth text). */
export function operationMark(op) {
  const r = 5.2;
  const d = fixed(r * Math.SQRT1_2);
  const ring = (cx = 0) => svg('circle', { cx, cy: 0, r });
  const parts = {
    add: [ring(), svg('path', { d: `M${-r} 0H${r}M0 ${-r}V${r}` })],
    subtract: [ring(), svg('path', { d: `M${-r} 0H${r}` })],
    interfere: [svg('rect', { x: -r, y: -r, width: 2 * r, height: 2 * r }), svg('path', { d: `M${-r} 0H${r}M0 ${-r}V${r}` })],
    scale: [ring(), svg('path', { d: `M${-d} ${-d}L${d} ${d}M${d} ${-d}L${-d} ${d}` })],
    pair: [ring(-3.4), ring(3.4), svg('path', { d: `M-8.6 0H1.8M5 -3.2V3.2M1.8 0H8.6` })],
  }[op];
  return svg('svg', { class: 'ma-mark', viewBox: op === 'pair' ? '-10 -6.5 20 13' : '-6.5 -6.5 13 13', 'aria-hidden': 'true' }, ...parts);
}

/**
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 * @param {{ texts: Record<1 | 2, [string, string]>, op: string, strokes: 1 | 2 }} remembered what the calculator
 *   holds while the page lives (the screen's)
 * @param {{ resized?: () => void }} [hooks] resized: the section changed its height (the screen's fade checks)
 * @returns {{ element: HTMLElement, destroy: () => void }}
 */
export function buildCalculator(frc, remembered, { resized = () => {} } = {}) {
  const { OPERATE, parseWave, phaseOf, walkOf, waveAt, waveText } = waveArithmetic(frc);
  // --- the operands --------------------------------------------------------------------------
  const operands = [0, 1].map((which) => buildOperand(frc, which, (text) => {
    remembered.texts[remembered.strokes][which] = text;
    compute({ typed: true });
  }, (delta) => stepOperand(which, delta)));

  // --- the operation and the strokes -------------------------------------------------------------
  const choice = (group, value, onpick, ...content) => h('button', { type: 'button', class: 'caps gl-choice', dataset: { [group]: String(value) }, onclick: onpick }, ...content);
  const opButtons = OPERATIONS.map((op) => {
    const label = h('span');
    setWords(label, NAMES[op]);
    return choice('op', op, () => set({ op }), operationMark(op), label);
  });
  const strokeButtons = [1, 2].map((strokes) => {
    const button = choice('arithStrokes', strokes, () => set({ strokes }));
    setWords(button, strokes === 1 ? 'one stroke' : 'two strokes');
    return button;
  });

  // --- the figure ---------------------------------------------------------------------------------
  const figure = buildFigure(frc);

  // --- the result ---------------------------------------------------------------------------------
  const out = h('div', { class: 'ma-out' });
  const lines = h('div', { class: 'ma-lines' });
  const note = h('output', { class: 'caps gl-note ma-note', 'aria-live': 'polite' });
  const replay = h('button', { type: 'button', class: 'caps ma-replay', onclick: () => play() });
  setWords(replay, 'play again');

  const caption = h('div', { class: 'caps gl-caption ma-caption' });
  setWords(caption, 'arithmetic  ·  waves with their derivative');
  const element = h(
    'section',
    { class: 'ma-calc', 'aria-label': 'Wave arithmetic' },
    caption,
    h('div', { class: 'ma-inputs' }, operands[0].element, operands[1].element),
    h('div', { class: 'ma-ops' }, h('div', { class: 'gl-choices', role: 'group', 'aria-label': 'Operation' }, ...opButtons), h('div', { class: 'gl-choices', role: 'group', 'aria-label': 'Strokes' }, ...strokeButtons)),
    figure.element,
    h('div', { class: 'ma-result' }, out, lines, h('div', { class: 'ma-foot' }, note, replay)),
  );

  // --- computing --------------------------------------------------------------------------------
  /** The last good computation: what the figure plays. */
  let shown = null;
  let typing = 0;

  function set(change) {
    Object.assign(remembered, change);
    compute({});
  }

  function stepOperand(which, delta) {
    const M = extremeOf(remembered.strokes);
    const read = parseWave(remembered.texts[remembered.strokes][which], M);
    const phase = read.ok ? phaseOf(read.wave, M) : 0;
    const text = waveText(waveAt(phase + delta, M), M);
    remembered.texts[remembered.strokes][which] = text;
    compute({});
  }

  function compute({ typed = false }) {
    const { op, strokes } = remembered;
    const M = extremeOf(strokes);
    for (const button of opButtons) button.setAttribute('aria-pressed', String(button.dataset.op === op));
    for (const button of strokeButtons) button.setAttribute('aria-pressed', String(Number(button.dataset.arithStrokes) === strokes));
    const reads = operands.map((operand, which) => operand.show(remembered.texts[strokes][which], strokes, M));
    clearTimeout(typing);
    const bad = reads.findIndex((read) => !read.ok);
    if (bad >= 0) {
      const why = { empty: 'type a wave digit: 9, or 9^ for the falling 9', form: 'a whole number, ^ after it for the dot', range: `up to ${frc.formatCount(M)} either way` }[reads[bad].why];
      setWords(note, `${bad === 0 ? 'a' : 'b'}: ${why}`);
      out.replaceChildren();
      lines.replaceChildren();
      replay.hidden = true;
      shown = null;
      figure.clear(strokes);
      resized();
      return;
    }
    const [a, b] = reads.map((read) => read.wave);
    const result = OPERATE[op](a, b, M);
    shown = { op, strokes, M, a, b, result, walk: walkOf(op, a, b, M) };
    drawResult(frc, out, lines, shown);
    const plain = reads.find((read) => read.plain);
    setWords(note, plain ? `${frc.formatCount(M)} is an extreme: it takes no dot` : spokenResult(frc, shown));
    replay.hidden = false;
    resized();
    // a number being typed is played once the typing rests
    if (typed) typing = setTimeout(play, 260);
    else play();
  }

  function play() {
    if (shown) figure.play(shown);
  }

  compute({});
  return {
    element,
    destroy() {
      clearTimeout(typing);
      figure.stop();
      for (const operand of operands) operand.destroy();
    },
  };
}

/** One operand: a state back, the field, a state on, its glyph, its phase and slope. */
function buildOperand(frc, which, ontext, onstep) {
  const { parseWave, phaseOf } = waveArithmetic(frc);
  const name = which === 0 ? 'a' : 'b';
  const input = h('input', { type: 'text', class: 'goto-input gl-input ma-input', 'aria-label': `Wave digit ${name.toUpperCase()}: a whole number, ^ after it for the falling one`, autocomplete: 'off', autocapitalize: 'off', spellcheck: 'false', maxlength: '6', placeholder: '9^' });
  const form = h('form', { class: 'gl-form ma-form', onsubmit: (event) => event.preventDefault() }, input);
  const step = (delta) => {
    const button = h('button', { type: 'button', class: 'ma-step', dataset: { step: String(delta) }, 'aria-label': `${name.toUpperCase()}: a state ${delta < 0 ? 'back' : 'on'}`, onclick: () => onstep(delta) }, svg('svg', { viewBox: '-4 -4 8 8', 'aria-hidden': 'true' }, svg('path', { d: delta < 0 ? 'M1.4 -2.6L-1.4 0L1.4 2.6' : 'M-1.4 -2.6L1.4 0L-1.4 2.6' })));
    return button;
  };
  const glyph = h('div', { class: 'ma-glyph' });
  const read = h('div', { class: 'caps ma-read' });
  const label = h('div', { class: 'caps ma-name' });
  setWords(label, name);
  const element = h('div', { class: 'ma-operand', dataset: { operand: name } }, label, step(-1), form, step(1), glyph, read);
  input.addEventListener('input', () => ontext(input.value));
  input.addEventListener('keydown', (event) => {
    const delta = { ArrowUp: 1, ArrowDown: -1 }[event.key];
    if (!delta) return;
    event.preventDefault();
    onstep(delta);
  });
  // the form's invisible hit area (app.css, touch targets) is part of the field: a touch there types into it
  form.addEventListener('pointerdown', (event) => {
    if (event.target !== form) return;
    event.preventDefault();
    input.focus();
  });
  const dropCaret = steadyCaret(input, form, () => Number(getComputedStyle(input).getPropertyValue('--goto-scale')) || 1);
  return {
    element,
    /** Show `text` (unless it is being typed) and what it reads as. */
    show(text, strokes, M) {
      if (input.value !== text) input.value = text;
      const result = parseWave(text, M);
      glyph.replaceChildren();
      if (!result.ok) {
        setText(read, '');
        element.classList.add('bad');
        return result;
      }
      element.classList.remove('bad');
      const phase = phaseOf(result.wave, M);
      glyph.append(quinarySvg(phase, { u: INPUT_U, strokes }));
      setWords(read, `φ ${frc.formatCount(phase)}  ·  ${slopeWords(result.wave, M)}`);
      return result;
    },
    destroy: dropCaret,
  };
}

const slopeWords = ({ x, sigma }, M) => (x === M ? 'peak' : x === -M ? 'valley' : sigma === 1 ? 'rising' : 'falling');

/** The result in words, for assistive technology (the live note). */
function spokenResult(frc, { op, M, a, b, result }) {
  const { phaseOf } = waveArithmetic(frc);
  const said = (w) => `${frc.formatCountSigned(w.x)} ${slopeWords(w, M)}`;
  const head = `a ${said(a)} ${SPOKEN[op]} b ${said(b)}`;
  if (op === 'pair') return `${head}: beat ${said(result.beat)}, carrier ${said(result.carrier)}`;
  return `${head}: ${said(result.out)}, φ ${frc.formatCount(phaseOf(result.out, M))}`;
}

// --- the result's text ------------------------------------------------------------------------------

/** Tokens of a line: words (engraved), a number, a wave digit (its dot drawn over it), an operator, a mark. */
function tokens(frc) {
  const words = (text) => {
    const span = h('span', { class: 'caps ma-w' });
    setWords(span, text);
    return span;
  };
  const num = (n, paren = false) => h('span', { class: 'ma-n', text: paren && n < 0 ? `(${frc.formatCountSigned(n)})` : frc.formatCountSigned(n) });
  const digit = (w, paren = false) => {
    const neg = paren && w.x < 0;
    return h('span', { class: 'ma-n' }, neg ? '(' : null, h('span', { class: `ma-v${w.sigma === -1 ? ' dotted' : ''}`, text: frc.formatCountSigned(w.x) }), neg ? ')' : null);
  };
  const op = (text) => h('span', { class: 'ma-o', text });
  const phase = (p) => h('span', { class: 'ma-n' }, 'φ ', frc.formatCount(p));
  return { words, num, digit, op, phase, mark: operationMark };
}

const line = (...parts) => h('div', { class: 'ma-line' }, ...parts.flat());

/** The computation, line by line, and the result's glyphs. */
function drawResult(frc, out, lines, { op, strokes, M, a, b, result }) {
  const { phaseOf, waveText } = waveArithmetic(frc);
  const t = tokens(frc);
  const T = 4 * M;
  const pa = phaseOf(a, M);
  const pb = phaseOf(b, M);
  const glyphOf = (w, caption) => {
    const cell = h('div', { class: 'ma-cell' }, quinarySvg(phaseOf(w, M), { u: RESULT_U, strokes }), h('div', { class: 'ma-cell-v' }, t.digit(w), h('span', { class: 'ma-phi', text: `φ ${frc.formatCount(phaseOf(w, M))}` })));
    if (caption) {
      const words = h('div', { class: 'caps ma-cell-c' });
      setWords(words, caption);
      cell.prepend(words);
    }
    return cell;
  };
  /** How a raw sum met the boundary. */
  const bounceLine = (lead, y, sigmaRaw, w, bounce) => {
    if (bounce === 'crest') return line(t.words(`${lead}over the peak:`), t.num(2 * M), t.op(' − '), t.num(y), t.op(' = '), t.digit(w), t.words('· the dot flips'));
    if (bounce === 'trough') return line(t.words(`${lead}under the valley:`), t.num(-2 * M), t.op(' − '), t.num(y, true), t.op(' = '), t.digit(w), t.words('· the dot flips'));
    if (bounce === 'touch') return line(t.words(`${lead}onto an extreme, which takes no dot:`), t.digit(w));
    return line(t.words(`${lead}within the extremes, ${sigmaRaw === 1 ? 'no dot' : 'with the dot'}:`), t.digit(w));
  };
  /** The phase arithmetic the operation is. */
  const phaseLine = (left, how, right, w) => {
    const raw = { plus: left + right, minus: left - right, times: left * right }[how];
    return line(t.words('as phases:'), t.num(left), t.op({ plus: ' + ', minus: ' − ', times: ' × ' }[how]), t.num(right, true), t.op(' = '), t.num(raw), raw === mod(raw, T) ? [] : [t.words('mod'), t.num(T), t.op(' = '), t.num(mod(raw, T))], t.op(' → '), t.digit(w));
  };
  /** The sum's rule and raw amplitude. */
  const sumLines = (x, y, r) => {
    const rule = {
      1: 'rule 1 · rising and rising: the amplitudes add',
      2: 'rule 2 · rising and falling: the falling one less the rising one, a dot',
      3: 'rule 3 · falling and falling: the two dots annihilate, the sum turns over',
    }[r.rule];
    const fall = x.sigma === -1 ? x : y;
    const rise = x.sigma === -1 ? y : x;
    const raw = {
      1: [t.digit(x), t.op(' + '), t.digit(y, true)],
      2: [t.digit(fall), t.op(' − '), t.digit(rise, true)],
      3: [t.op('−('), t.digit(x), t.op(' + '), t.digit(y, true), t.op(')')],
    }[r.rule];
    return [line(t.words(rule)), line(t.words('y ='), raw, t.op(' = '), t.num(r.y)), bounceLine('', r.y, r.sigmaRaw, r.out, r.bounce)];
  };

  let cells;
  let rows;
  switch (op) {
    case 'add':
      cells = [glyphOf(result.out)];
      rows = [...sumLines(a, b, result), phaseLine(pa, 'plus', pb, result.out)];
      break;
    case 'subtract':
      cells = [glyphOf(result.out)];
      rows = [line(t.words('b mirrored, its dot kept:'), t.digit(b), t.op(' → '), t.digit(result.negated)), ...sumLines(a, result.negated, result), phaseLine(pa, 'minus', pb, result.out)];
      break;
    case 'interfere': {
      const { S, v, V, carry } = result;
      const low = carry.low;
      const carried = { x: carry.c, sigma: 1 };
      cells = [glyphOf(result.out, 'one digit'), h('div', { class: 'ma-carry' }, glyphOf(carried, 'with a carry'), glyphOf(low, ' '))];
      rows = [
        line(t.words('displacements add: s ='), t.digit(a), t.op(' + '), t.digit(b, true), t.op(' = '), t.num(S)),
        line(t.words('velocities σ (m − |x|):'), t.num(v[0]), t.op(' + '), t.num(v[1], true), t.op(' = '), t.num(V), t.words(V > 0 ? '· rising' : V < 0 ? '· falling, a dot' : '· none: as a')),
        bounceLine('one digit: ', S, result.sigma, result.out, result.bounce),
        line(t.words('with a carry:'), t.num(carry.c), t.op(' × '), t.num(carry.base), t.op(' + '), t.digit(low, true), t.op(' = '), t.num(S)),
      ];
      break;
    }
    case 'scale': {
      const [first, times] = result.factors;
      cells = [glyphOf(result.out)];
      rows = [
        line(t.words('b as a signed phase:'), t.num(times)),
        line(t.words(`a's phase taken`), t.num(Math.abs(times)), t.words(times < 0 ? 'times, backwards' : times === 1 ? 'time' : 'times')),
        phaseLine(first, 'times', times, result.out),
      ];
      break;
    }
    case 'pair': {
      const [[a0, a1], [b0, b1]] = result.back;
      cells = [glyphOf(result.beat, 'beat'), glyphOf(result.carrier, 'carrier')];
      rows = [
        line(t.words('beat: a'), t.mark('subtract'), t.words('b ='), t.digit(result.beat)),
        line(t.words('carrier: a'), t.mark('add'), t.words('b ='), t.digit(result.carrier)),
        line(t.words('back: beat'), t.mark('add'), t.words('carrier is twice a, so a is'), t.digit(a0), t.words('or'), t.digit(a1)),
        line(t.words('carrier'), t.mark('subtract'), t.words('beat is twice b, so b is'), t.digit(b0), t.words('or'), t.digit(b1)),
        line(t.words('each one of two, half a wave apart')),
      ];
      break;
    }
    default:
      throw new RangeError(op);
  }
  out.replaceChildren(...cells);
  lines.replaceChildren(...rows);
  out.dataset.result = op === 'pair' ? `${waveText(result.beat, M)} ${waveText(result.carrier, M)}` : waveText(result.out, M);
  out.dataset.phase = op === 'pair' ? `${phaseOf(result.beat, M)} ${phaseOf(result.carrier, M)}` : String(phaseOf(result.out, M));
}

// --- the figure ---------------------------------------------------------------------------------------

/**
 * The circle of phases and the double arc wave with its amplitude rule, and the player that walks them.
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 */
function buildFigure(frc) {
  const { phaseOf, waveAt } = waveArithmetic(frc);
  const C = CALC.circle;
  const W = CALC.wave;
  const roots = [0, 1].map((half) => frc.arcWaveRoot(half));

  const circle = svg('svg', { class: 'ma-circle', viewBox: `${-C.half} ${-C.half} ${2 * C.half} ${2 * C.half}`, role: 'img' });
  const waveSvg = svg('svg', { class: 'ma-wave', viewBox: `0 ${-W.half} ${W.rule + 44} ${2 * W.half}`, 'aria-hidden': 'true' });
  const element = h('div', { class: 'ma-figure' }, circle, waveSvg);

  /** The next step of the walk being played (0: none). */
  let timer = 0;
  let M = 12;

  // --- places ---------------------------------------------------------------------------------------
  const carrier = (r) => ringCarrier(frc, 0, 0, r);
  const onCircle = (u, r = C.r) => frc.arcPoint(carrier(r), u / (4 * M));
  /** The arc of half-cycle k of the wave drawn (k = -1 .. 3; u from 2Mk to 2M(k + 1)), in the wave's units. */
  const halfArc = (k) => {
    const parity = mod(k, 2);
    const root = roots[parity];
    return { cx: W.left + (root.cx + 2 * (k - parity) + 2) * W.r, cy: root.cy * W.r, radius: root.radius * W.r, start: root.start, sweep: root.sweep };
  };
  const onWave = (u) => {
    const k = Math.min(3, Math.floor(u / (2 * M)));
    return frc.arcPoint(halfArc(k), (u - 2 * M * k) / (2 * M));
  };
  /** The way along the wave from u0 to u1, half by half. */
  const wavePath = (u0, u1) => {
    if (u0 === u1) return '';
    const [lo, hi] = [Math.min(u0, u1), Math.max(u0, u1)];
    let d = '';
    for (let k = Math.floor(lo / (2 * M)); k * 2 * M < hi && k <= 3; k++) {
      const from = Math.max(lo, 2 * M * k);
      const to = Math.min(hi, 2 * M * (k + 1));
      const [t0, t1] = [(from - 2 * M * k) / (2 * M), (to - 2 * M * k) / (2 * M)];
      d += frc.arcSvgPath(halfArc(k), u0 < u1 ? t0 : t1, u0 < u1 ? t1 : t0);
    }
    return d;
  };
  const ruleY = (x) => fixed((-x * W.r) / M);

  // --- the parts that move ----------------------------------------------------------------------------
  const layer = (parent, cls) => {
    const g = svg('g', { class: cls });
    parent.append(g);
    return g;
  };
  const still = { circle: null, wave: null };
  const moving = { circle: null, wave: null };

  function drawStill(strokes) {
    M = extremeOf(strokes);
    const T = 4 * M;
    circle.replaceChildren();
    waveSvg.replaceChildren();
    // the circle: the rail, the falling half, a dot per state, the four quarters' glyphs
    const dotR = M > 2 ? 1.5 : 3;
    still.circle = layer(circle, 'ma-still');
    still.circle.append(
      svg('circle', { class: 'ma-rail', r: C.r }),
      svg('path', { class: 'ma-falling', d: frc.arcSvgPath(carrier(C.falling), M / T, (3 * M) / T) }),
    );
    for (let p = 0; p < T; p++) {
      const at = onCircle(p);
      still.circle.append(svg('circle', { class: `ma-state${p % M === 0 ? ' quarter' : ''}`, cx: fixed(at.x), cy: fixed(at.y), r: p % M === 0 ? dotR * 1.5 : dotR }));
    }
    for (const p of [0, M, 2 * M, 3 * M]) {
      const at = onCircle(p, C.quarters);
      const g = svg('g', { class: 'ma-quarter' });
      g.append(...quinaryInk(p, { u: C.quarterU, x: fixed(at.x), y: fixed(quinaryTop(at.y, C.quarterU)), strokes }));
      still.circle.append(g);
    }
    // the wave: the axis, the peak and valley lines, two cycles of arcs (the middle one, 0 .. 4M, brighter), a dot per state
    still.wave = layer(waveSvg, 'ma-still');
    const right = W.left + 8 * W.r;
    still.wave.append(
      svg('path', { class: 'ma-axis', d: `M${W.left} 0H${right}` }),
      svg('path', { class: 'ma-bound peak', d: `M${W.left} ${-W.r}H${right}` }),
      svg('path', { class: 'ma-bound valley', d: `M${W.left} ${W.r}H${right}` }),
      svg('text', { class: 'ma-label', x: W.left - 4, y: -W.r + 2.5, 'text-anchor': 'end', text: frc.formatCountSigned(M) }),
      svg('text', { class: 'ma-label', x: W.left - 4, y: 2.5, 'text-anchor': 'end', text: frc.formatCountSigned(0) }),
      svg('text', { class: 'ma-label', x: W.left - 4, y: W.r + 2.5, 'text-anchor': 'end', text: frc.formatCountSigned(-M) }),
    );
    for (let k = -1; k <= 2; k++) still.wave.append(svg('path', { class: `ma-arc${k === 0 || k === 1 ? ' main' : ''}`, d: frc.arcSvgPath(halfArc(k)) }));
    for (let u = -2 * M; u <= 6 * M; u++) {
      const at = onWave(u);
      still.wave.append(svg('circle', { class: `ma-state${mod(u, M) === 0 ? ' quarter' : ''}`, cx: fixed(at.x), cy: fixed(at.y), r: mod(u, M) === 0 ? 1.6 : M > 2 ? 1.1 : 1.6 }));
    }
    // the amplitude rule: a tick per amplitude, longer at 0 and the extremes
    let ticks = `M${W.rule} ${-W.r}V${W.r}`;
    for (let x = -M; x <= M; x++) {
      const long = x === 0 || Math.abs(x) === M ? 4 : 2;
      ticks += `M${W.rule - long} ${ruleY(x)}H${W.rule}`;
    }
    still.wave.append(svg('path', { class: 'ma-rule', d: ticks }));
    moving.circle = layer(circle, 'ma-moving');
    moving.wave = layer(waveSvg, 'ma-moving');
  }

  /** Draw the walkers at frame k of a computation. */
  function drawFrame(shown, k, bAt) {
    const { walk, strokes, a } = shown;
    const T = 4 * M;
    const frame = walk.frames[k];
    const starts = walk.frames[0];
    const c = [];
    const w = [];
    // the way walked, or the hops so far
    if (walk.trail)
      frame.forEach((u, i) => {
        if (u === starts[i]) return;
        c.push(svg('path', { class: `ma-trail w${i}`, d: frc.arcSvgPath(carrier(C.r), starts[i] / T, u / T) }));
        w.push(svg('path', { class: `ma-trail w${i}`, d: wavePath(starts[i], u) }));
      });
    if (walk.hops && k > 0) {
      const points = walk.frames.slice(0, k + 1).map(([u]) => onCircle(u));
      c.push(svg('path', { class: 'ma-chords', d: points.map((p, i) => `${i ? 'L' : 'M'}${fixed(p.x)} ${fixed(p.y)}`).join('') }));
    }
    // A and B where they stand
    const mark = (cls, u, letter) => {
      const p = onCircle(u);
      const inner = onCircle(u, C.marks);
      c.push(svg('circle', { class: `ma-mark-${cls}`, cx: fixed(p.x), cy: fixed(p.y), r: 4.6 }), svg('text', { class: `ma-letter ${cls}`, x: fixed(inner.x), y: fixed(inner.y + 2.6), 'text-anchor': 'middle', text: letter }));
      const q = onWave(u);
      w.push(svg('circle', { class: `ma-mark-${cls}`, cx: fixed(q.x), cy: fixed(q.y), r: 3.4 }));
    };
    mark('a', phaseOf(a, M), 'A');
    mark('b', bAt, 'B');
    // the walkers
    frame.forEach((u, i) => {
      const p = onCircle(u);
      const q = onWave(u);
      c.push(svg('circle', { class: `ma-walker w${i}`, cx: fixed(p.x), cy: fixed(p.y), r: 3.6 }));
      w.push(svg('circle', { class: `ma-walker w${i}`, cx: fixed(q.x), cy: fixed(q.y), r: 3 }));
    });
    // the middle of the circle: each walker's glyph and phase
    const spread = frame.length === 2 ? 26 : 0;
    frame.forEach((u, i) => {
      const x = (i - (frame.length - 1) / 2) * 2 * spread;
      const g = svg('g', { class: `ma-centre w${i}` });
      g.append(...quinaryInk(mod(u, T), { u: C.centreU, x, y: fixed(quinaryTop(C.centreY, C.centreU)), strokes }));
      c.push(g, svg('text', { class: 'ma-phase', x, y: 24, 'text-anchor': 'middle', text: `φ ${frc.formatCount(mod(u, T))}` }));
    });
    // the rule: each walker's amplitude, the way it moves, its glyph; the peak or valley line lit while a walker is on it
    frame.forEach((u, i) => {
      const state = waveAt(u, M);
      const y = ruleY(state.x);
      const shape = Math.abs(state.x) === M ? `M${W.rule - 4} ${y}H${W.rule + 4}` : state.sigma === 1 ? `M${W.rule - 3.5} ${y + 2.5}L${W.rule} ${y - 3}L${W.rule + 3.5} ${y + 2.5}Z` : `M${W.rule - 3.5} ${y - 2.5}L${W.rule} ${y + 3}L${W.rule + 3.5} ${y - 2.5}Z`;
      w.push(svg('path', { class: `ma-rule-mark w${i}`, d: shape }));
      const g = svg('g', { class: `ma-rule-glyph w${i}` });
      const gx = W.rule + W.ruleGlyph + i * 16;
      g.append(...quinaryInk(mod(u, T), { u: W.glyphU, x: gx, y: fixed(quinaryTop(Math.max(-W.r + 4, Math.min(W.r - 4, y)), W.glyphU)), strokes }));
      w.push(g);
      if (Math.abs(state.x) === M) w.push(svg('path', { class: 'ma-bound lit', d: `M${W.left} ${y}H${W.left + 8 * W.r}` }));
    });
    moving.circle.replaceChildren(...c);
    moving.wave.replaceChildren(...w);
    const last = k === walk.frames.length - 1;
    element.dataset.op = shown.op;
    element.classList.toggle('done', last);
    element.dataset.frame = `${k}/${walk.frames.length - 1}`;
    element.dataset.walkers = frame.map((u) => mod(u, T)).join(' ');
  }

  function stop() {
    clearTimeout(timer);
    timer = 0;
  }

  return {
    element,
    clear(strokes) {
      stop();
      drawStill(strokes);
      circle.setAttribute('aria-label', 'Circle of phases');
      element.classList.remove('done');
      element.dataset.frame = '';
      element.dataset.walkers = '';
    },
    stop,
    /** Play a computation's walk from the start (at once under reduced motion). */
    play(shown) {
      stop();
      if (extremeOf(shown.strokes) !== M || !still.circle) drawStill(shown.strokes);
      circle.setAttribute('aria-label', `Circle of ${4 * M} phases: ${spokenWalk(frc, shown)}`);
      const { frames, b } = shown.walk;
      const steps = frames.length - 1;
      if (prefersReducedMotion() || steps === 0) {
        drawFrame(shown, steps, b[1]);
        return;
      }
      const pace = Math.max(PACE.min, Math.min(PACE.max, PACE.walk / steps));
      let k = 0;
      drawFrame(shown, 0, b[0]);
      const next = () => {
        k += 1;
        drawFrame(shown, k, b[1]);
        if (k < steps) timer = setTimeout(next, pace);
        else timer = 0;
      };
      // B turned first (subtract), then the walk
      timer = setTimeout(next, b[0] === b[1] ? pace * 2 : PACE.turn);
    },
  };
}

/** The walk in words, for the circle's label. */
function spokenWalk(frc, { op, M, walk }) {
  const T = 4 * M;
  const [first, last] = [walk.frames[0], walk.frames[walk.frames.length - 1]];
  const where = (u) => `φ ${frc.formatCount(mod(u, T))}`;
  if (op === 'pair') return `the beat walks from ${where(first[0])} to ${where(last[0])}, the carrier to ${where(last[1])}`;
  if (op === 'scale') return `${walk.frames.length - 1} hops from φ 0 to ${where(last[0])}`;
  return `from ${where(first[0])} to ${where(last[0])}`;
}
