/**
 * math-arithmetic.js - arithmetic of wave digits for the MATH screen: two glyphs WITH their derivative (the dot)
 * combined on their amplitudes and dots (the owner's guide, 2026-12-08: "Binary Operations Between Two Wave
 * Digits"). THE ARITHMETIC IS THE CORE'S (SPEC §17, frc_wave_* through lib/fractonica.js): this file only names
 * the results the way the calculator draws them, reads what is typed through frc.parseWave, and plans the walk the
 * animation plays (walkOf), whose every state comes from the core too. No DOM here: math-calculator.js draws.
 *
 * A wave digit of d strokes is W = (x, sigma): its amplitude x in [-M, M], M = (5^d - 1) / 2 (2 for one stroke, 12
 * for two: the balanced base-5 glyph, model/shim-quinary-glyph.js), and the sign of its derivative, sigma = +1
 * rising (no dot) or -1 falling (the dot). The extremes +M and -M take no dot. Each W is one of the 4M phases of a
 * wave, phi in Z_4M, and that phase is the glyph's state index (SPEC §17.1):
 *
 *   rising   phi = x mod 4M             0 .. M on the way up, 3M .. 4M-1 coming up from the valley
 *   falling  phi = (2M - x) mod 4M      M+1 .. 3M-1, from the peak down through the node at 2M
 *
 * On the double arc wave of the app (a cycle is the core's two wave roots, `frc.arcWaveRoot(0)` above the axis and
 * `(1)` below it) phase phi is the point phi / 4M of the way along: x counts the states from the nearest node, signed
 * by the arc it is on, and the dot is the middle half of the cycle, from the peak over to the valley.
 *
 * The operations (SPEC §17.3-17.6; test/math-arithmetic.test.js checks every pair against the phase arithmetic):
 *
 *   add        W1 (+) W2   R(s1 s2 (s1 x1 + s2 x2), s1 s2)                    phi1 + phi2     frc.waveAdd
 *   negate     (-) W       (-x, sigma): the strokes mirror, the dot stays     -phi            frc.waveNegate
 *   subtract   W1 (-) W2   W1 (+) ((-) W2)                                    phi1 - phi2     frc.waveSubtract
 *   interfere  W1 [+] W2   displacements add, the dot from the net velocity (not a phase operation)
 *                                                                                             frc.waveInterfere
 *   scale      W1 (x) W2   the phase of W1 taken W2's signed phase times      phi1 x phi2     frc.waveScale
 *   pair       beat W1 (-) W2 and carrier W1 (+) W2, and W1 and W2 back from them, up to half a wave
 *                                                                                             frc.wavePair
 *
 * R(y, sigma), the boundary reflection (frc.waveReflect): |y| < M stays; y = +-M is the extreme, no dot; y > M
 * bounces off the peak to 2M - y and y < -M off the valley to -2M - y, and the dot flips.
 */
import { Bounce } from '../../../lib/fractonica.js';
import { quinaryExtreme } from '../../model/shim-quinary-glyph.js';

/** The operations, in the order the calculator offers them. */
export const OPERATIONS = Object.freeze(['add', 'subtract', 'interfere', 'scale', 'pair']);

/** @typedef {{ x: number, sigma: 1 | -1 }} Wave a wave digit: amplitude and the sign of its derivative */
/** @typedef {'crest' | 'trough' | 'touch' | null} BounceName how a raw sum met the boundary: over the peak, under the valley, onto an extreme, or not */

const mod = (n, m) => ((n % m) + m) % m;

/** The core's frc_bounce_t by the name the calculator's lines use. */
const BOUNCE_NAMES = Object.freeze({ [Bounce.NONE]: null, [Bounce.CREST]: 'crest', [Bounce.TROUGH]: 'trough', [Bounce.TOUCH]: 'touch' });

/** M, the largest amplitude of a digit of `strokes` strokes (2 or 12). */
export const extremeOf = (strokes) => quinaryExtreme(strokes);

const bound = new WeakMap();

/**
 * The arithmetic bound to one loaded core: every function takes M last, as the calculator holds it. A digit or an M
 * the core refuses is thrown as the core's FractonicaError (FRC_ERR_ARG).
 * @param {import('../../../lib/fractonica.js').Fractonica} frc
 */
export function waveArithmetic(frc) {
  let made = bound.get(frc);
  if (!made) {
    made = arithmeticOf(frc);
    bound.set(frc, made);
  }
  return made;
}

/** @param {import('../../../lib/fractonica.js').Fractonica} frc */
function arithmeticOf(frc) {
  /** The phase of a wave digit, 0 .. 4M - 1 (the glyph's state). */
  const phaseOf = (w, M) => frc.wavePhase(M, w);

  /** The wave digit at a phase (any integer, taken mod 4M). @returns {Wave} */
  const waveAt = (phase, M) => frc.waveAtPhase(M, phase);

  /** A wave digit, written canonically: an extreme never carries the dot. */
  const wave = (x, sigma, M) => waveAt(phaseOf({ x, sigma }, M), M);

  /** A phase as the shorter way round: -2M < signed <= 2M. */
  const signedPhase = (phase, M) => frc.waveSignedPhase(M, phase);

  /** R(y, sigma) for a raw amplitude y in [-2M, 2M]. @returns {Wave & { bounce: BounceName }} */
  function reflect(y, sigma, M) {
    const { out, bounce } = frc.waveReflect(M, y, sigma);
    return { ...out, bounce: BOUNCE_NAMES[bounce] };
  }

  /** The core's frc_wave_sum_t as the calculator's lines read it. */
  const sumOf = (r) => ({ rule: r.rule, y: r.raw, sigmaRaw: r.rawSigma, out: r.out, bounce: BOUNCE_NAMES[r.bounce] });

  /**
   * W1 (+) W2: phase superposition.
   * @returns {{ rule: 1 | 2 | 3, y: number, sigmaRaw: 1 | -1, out: Wave, bounce: BounceName }}
   */
  const add = (a, b, M) => sumOf(frc.waveAdd(M, a, b));

  /** (-) W: the strokes mirror, the dot stays (+M and -M trade places). */
  const negate = (w, M) => frc.waveNegate(M, w);

  /** W1 (-) W2 = W1 (+) ((-) W2); `negated` is (-) W2. */
  function subtract(a, b, M) {
    const r = frc.waveSubtract(M, a, b);
    return { negated: r.addend, ...sumOf(r) };
  }

  /**
   * W1 [+] W2: two displacements meeting at one place.
   * @returns {{ S: number, v: [number, number], V: number, sigma: 1 | -1, out: Wave, bounce: BounceName,
   *            carry: { c: -1 | 0 | 1, low: Wave, base: number } }}
   */
  function interfere(a, b, M) {
    const r = frc.waveInterfere(M, a, b);
    return { S: r.sum, v: [...r.velocities], V: r.net, sigma: r.sigma, out: r.out, bounce: BOUNCE_NAMES[r.bounce], carry: { c: r.carry, low: r.low, base: 2 * M + 1 } };
  }

  /**
   * W1 (x) W2: W1's phase taken W2's signed phase times.
   * @returns {{ factors: [number, number], product: number, phase: number, out: Wave }}
   */
  function scale(a, b, M) {
    const r = frc.waveScale(M, a, b);
    return { factors: [r.factor, r.times], product: Number(r.product), phase: r.phase, out: r.out };
  }

  /**
   * The beat and the carrier of W1 and W2, and what comes back from them: beat (+) carrier is twice W1, carrier (-)
   * beat twice W2, so each is one of two waves half a wave apart.
   * @returns {{ beat: Wave, carrier: Wave, back: [Wave, Wave][] }} back: [W1's two candidates, W2's]
   */
  function pair(a, b, M) {
    const r = frc.wavePair(M, a, b);
    return { beat: r.beat, carrier: r.carrier, back: [[...r.firsts], [...r.seconds]] };
  }

  /** Every operation by name, for the calculator. */
  const OPERATE = Object.freeze({ add, subtract, interfere, scale, pair });

  /**
   * Read a wave digit as written (SPEC §17.7, frc.parseWave): a whole number in -M..M (a sign in front, spaces
   * ignored) and, for the dot, a mark after it: ^ (the guide's), a full stop, a combining dot above or a dot above.
   * A dotted extreme is the extreme (`plain`: it was written with a dot it cannot carry).
   * @returns {{ ok: true, wave: Wave, plain: boolean } | { ok: false, why: 'empty' | 'form' | 'range' }}
   */
  function parseWave(text, M) {
    const typed = String(text);
    if (typed.trim() === '') return { ok: false, why: 'empty' };
    try {
      const { wave: read, dotDropped } = frc.parseWave(M, typed);
      return { ok: true, wave: read, plain: dotDropped };
    } catch (error) {
      if (error?.status === 'FRC_ERR_PARSE') return { ok: false, why: 'form' };
      if (error?.status === 'FRC_ERR_RANGE') return { ok: false, why: 'range' };
      throw error;
    }
  }

  /** A wave digit as the guide writes it in plain text, for a field: "9^", "-9", "0^" (frc.formatWave, in ASCII). */
  const waveText = (w, M) => frc.toAscii(frc.formatWave(M, w));

  return Object.freeze({ wave, phaseOf, waveAt, signedPhase, reflect, add, negate, subtract, interfere, scale, pair, OPERATE, parseWave, waveText, walkOf: (op, a, b, M) => walkOf(frc, op, a, b, M) });
}

/**
 * An operation shown step by step, for the calculator's animation. Places are phases UNROLLED along the wave (u, a
 * phase counted without wrapping: the walker's place on the circle is u / 4M of a turn, on the double arc wave of two
 * cycles from u = -2M to 6M it is drawn without a jump); the state shown at u is `waveAt(u)`.
 *
 *   add, subtract  one walker from A, a state at a time, B's signed phase (subtract: (-) B's) forward or back
 *   pair           two walkers from A at once: the beat back by B, the carrier on by it
 *   scale          one walker from 0 hopping by A's signed phase, |B's signed phase| times (backwards when it is
 *                  negative): the hops are chords of the circle
 *   interfere      one walker over the amplitudes: from A, B's amplitude a unit at a time, up or down, turning at
 *                  an extreme (the dot is the way it moves), then the dot the net velocity gives
 *
 * @returns {{ frames: number[][], trail: boolean, hops: boolean, b: [number, number] }}
 *   frames: the walkers' places, the first the start, the last the result; trail: draw the way walked; hops: draw
 *   chords between frames; b: where B stands before and after the operation turns it (subtract negates it)
 */
function walkOf(frc, op, a, b, M) {
  const { phaseOf, signedPhase, reflect, interfere, negate } = waveArithmetic(frc);
  const T = 4 * M;
  const pa = phaseOf(a, M);
  const pb = phaseOf(b, M);
  const sb = signedPhase(pb, M);
  /** Walk each start by its delta, a state at a time; a walker that has arrived waits for the others. */
  const walk = (starts, deltas) => {
    const steps = Math.max(...deltas.map(Math.abs));
    return Array.from({ length: steps + 1 }, (_, k) => starts.map((start, i) => start + Math.sign(deltas[i]) * Math.min(k, Math.abs(deltas[i]))));
  };
  /** The u of a phase nearest to the last place, within the wave drawn (two cycles from -2M). */
  const near = (phase, last) => {
    let u = mod(phase, T);
    while (u - last > 2 * M && u - T >= -2 * M) u -= T;
    while (last - u > 2 * M && u + T <= 6 * M) u += T;
    return u;
  };
  switch (op) {
    case 'add':
      return { frames: walk([pa], [sb]), trail: true, hops: false, b: [pb, pb] };
    case 'subtract': {
      const negated = phaseOf(negate(b, M), M);
      return { frames: walk([pa], [signedPhase(negated, M)]), trail: true, hops: false, b: [pb, negated] };
    }
    case 'pair':
      return { frames: walk([pa, pa], [signedPhase(-pb, M), sb]), trail: true, hops: false, b: [pb, pb] };
    case 'scale': {
      const hop = signedPhase(pa, M) * Math.sign(sb);
      const frames = [[0]];
      for (let k = 1; k <= Math.abs(sb); k++) frames.push([near(hop * k, frames[k - 1][0])]);
      return { frames, trail: false, hops: true, b: [pb, pb] };
    }
    case 'interfere': {
      const frames = [[pa]];
      let y = a.x;
      const up = Math.sign(b.x);
      for (let k = 1; k <= Math.abs(b.x); k++) {
        y += up;
        const moving = reflect(y, /** @type {1 | -1} */ (up || 1), M);
        frames.push([near(phaseOf(moving, M), frames[k - 1][0])]);
      }
      const last = frames[frames.length - 1][0];
      const out = interfere(a, b, M).out;
      if (mod(last, T) !== phaseOf(out, M)) frames.push([near(phaseOf(out, M), last)]);
      return { frames, trail: false, hops: false, b: [pb, pb] };
    }
    default:
      throw new RangeError(`no operation ${op}`);
  }
}
