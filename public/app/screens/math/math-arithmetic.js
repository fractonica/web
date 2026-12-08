/**
 * math-arithmetic.js - arithmetic of wave digits: two glyphs WITH their derivative (the dot) combined directly on
 * their amplitudes and dots, by integer sums and one reflection, never through a table (the owner's guide,
 * 2026-12-08: "Binary Operations Between Two Wave Digits"). No DOM here: the MATH screen's calculator
 * (math-calculator.js) draws what these return.
 *
 * A wave digit of d strokes is W = (x, sigma): its amplitude x in [-M, M], M = (5^d - 1) / 2 (2 for one stroke, 12
 * for two), and the sign of its derivative, sigma = +1 rising (no dot) or -1 falling (the dot). The extremes +M and
 * -M are turning points: they never carry the dot (a dotted extreme is written as the undotted one). Each W is one
 * of the 4M phases of a wave, phi in Z_4M, and that phase is the glyph's state index (model/shim-quinary-glyph.js):
 *
 *   rising   phi = x mod 4M             0 .. M on the way up, 3M .. 4M-1 coming up from the valley
 *   falling  phi = (2M - x) mod 4M      M+1 .. 3M-1, from the peak down through the node at 2M
 *
 * On the double arc wave of the app (a cycle is the core's two wave roots, `frc.arcWaveRoot(0)` above the axis and
 * `(1)` below it) phase phi is the point phi / 4M of the way along: x counts the states from the nearest node, signed
 * by the arc it is on, and the dot is the middle half of the cycle, from the peak over to the valley.
 *
 * The operations (each is exactly the phase arithmetic it names; test/math-arithmetic.test.js checks every pair):
 *
 *   add        W1 (+) W2   reflect(s1 s2 (s1 x1 + s2 x2), s1 s2)            phi1 + phi2
 *                          rule 1 rising + rising: y = x1 + x2, no dot
 *                          rule 2 rising + falling: y = b - a (the falling one's amplitude less the rising one's), dot
 *                          rule 3 falling + falling: the two dots (half a wave each) annihilate, y = -(x1 + x2), no dot
 *   negate     (-) W       (-x, sigma): the strokes mirror, the dot stays     -phi
 *   subtract   W1 (-) W2   W1 (+) ((-) W2)                                    phi1 - phi2
 *   interfere  W1 [+] W2   displacements add, S = x1 + x2; the dot from the net velocity V = v1 + v2, v = sigma
 *                          (M - |x|) (fastest at a node, still at an extreme; V = 0 keeps W1's); in one digit S
 *                          reflects, with a carry it is divided in balanced base 2M + 1 (not a phase operation)
 *   scale      W1 (x) W2   the phase of W1 taken W2's signed phase times      phi1 x phi2
 *   pair       beat W1 (-) W2 and carrier W1 (+) W2 (2 cos a cos b = cos(a - b) + cos(a + b)); from the pair, W1 and W2
 *              come back up to half a wave
 *
 * reflect(y, sigma) for y in [-2M, 2M]: |y| < M stays; y = +-M is the extreme, no dot; y > M bounces off the peak to
 * 2M - y and y < -M off the valley to -2M - y, and the dot flips.
 *
 * Where the guide and its phase map disagree, the phase map wins (it is the guide's own test of every rule):
 * (-)(-M) is +M (phi 3M -> M), so -M (+) +M = 0 and -M (+) -M is the dotted 0 (phi 3M + 3M = 2M); and the
 * falling 7 (+) the falling -5 is -2 (17 + 29 = 46), it is the falling 7 (+) the falling 5 that gives -12.
 */
import { quinaryExtreme } from '../../model/shim-quinary-glyph.js';

/** The operations, in the order the calculator offers them. */
export const OPERATIONS = Object.freeze(['add', 'subtract', 'interfere', 'scale', 'pair']);

/** @typedef {{ x: number, sigma: 1 | -1 }} Wave a wave digit: amplitude and the sign of its derivative */
/** @typedef {'crest' | 'trough' | 'touch' | null} Bounce how a raw sum met the boundary: over the peak, under the valley, onto an extreme, or not */

const mod = (n, m) => ((n % m) + m) % m;

/** M, the largest amplitude of a digit of `strokes` strokes (2 or 12). */
export const extremeOf = (strokes) => quinaryExtreme(strokes);

/** A wave digit, written canonically: an extreme never carries the dot. Throws past the extremes. */
export function wave(x, sigma, M) {
  if (!Number.isInteger(x) || Math.abs(x) > M) throw new RangeError(`amplitude ${x} outside -${M}..${M}`);
  if (sigma !== 1 && sigma !== -1) throw new RangeError(`derivative sign ${sigma}`);
  return { x: x || 0, sigma: Math.abs(x) === M ? 1 : sigma }; // || 0: no -0 (from a mirrored 0)
}

/** The phase of a wave digit, 0 .. 4M - 1 (the glyph's state). */
export const phaseOf = ({ x, sigma }, M) => (sigma === 1 ? mod(x, 4 * M) : mod(2 * M - x, 4 * M));

/** The wave digit at a phase (any integer, taken mod 4M). */
export function waveAt(phase, M) {
  const p = mod(phase, 4 * M);
  if (p <= M) return { x: p, sigma: 1 };
  if (p < 3 * M) return { x: 2 * M - p, sigma: -1 };
  return { x: p - 4 * M, sigma: 1 };
}

/** A phase as the shorter way round: -2M < signed <= 2M. */
export function signedPhase(phase, M) {
  const p = mod(phase, 4 * M);
  return p > 2 * M ? p - 4 * M : p;
}

/**
 * The boundary reflection of a raw amplitude y in [-2M, 2M] whose derivative so far is `sigma`.
 * @returns {Wave & { bounce: Bounce }}
 */
export function reflect(y, sigma, M) {
  if (!Number.isInteger(y) || Math.abs(y) > 2 * M) throw new RangeError(`raw amplitude ${y} outside -${2 * M}..${2 * M}`);
  if (y > M) return { ...wave(2 * M - y, -sigma, M), bounce: 'crest' };
  if (y < -M) return { ...wave(-2 * M - y, -sigma, M), bounce: 'trough' };
  if (Math.abs(y) === M) return { x: y, sigma: 1, bounce: 'touch' };
  return { x: y, sigma, bounce: null };
}

/**
 * W1 (+) W2: phase superposition.
 * @returns {{ rule: 1 | 2 | 3, y: number, sigmaRaw: 1 | -1, out: Wave, bounce: Bounce }}
 */
export function add(a, b, M) {
  const rule = a.sigma === 1 && b.sigma === 1 ? 1 : a.sigma !== b.sigma ? 2 : 3;
  const sigmaRaw = /** @type {1 | -1} */ (a.sigma * b.sigma);
  const y = sigmaRaw * (a.sigma * a.x + b.sigma * b.x) || 0;
  const { bounce, ...out } = reflect(y, sigmaRaw, M);
  return { rule, y, sigmaRaw, out, bounce };
}

/** (-) W: the strokes mirror, the dot stays (+M and -M trade places). */
export const negate = (w, M) => wave(-w.x, w.sigma, M);

/** W1 (-) W2 = W1 (+) ((-) W2). */
export function subtract(a, b, M) {
  const negated = negate(b, M);
  return { negated, ...add(a, negated, M) };
}

/**
 * W1 [+] W2: two displacements meeting at one place.
 * @returns {{ S: number, v: [number, number], V: number, sigma: 1 | -1, out: Wave, bounce: Bounce,
 *            carry: { c: -1 | 0 | 1, low: Wave, base: number } }}
 */
export function interfere(a, b, M) {
  const S = a.x + b.x;
  const v = /** @type {[number, number]} */ ([a.sigma * (M - Math.abs(a.x)), b.sigma * (M - Math.abs(b.x))]);
  const V = v[0] + v[1];
  const sigma = V > 0 ? 1 : V < 0 ? -1 : a.sigma;
  const { bounce, ...out } = reflect(S, sigma, M);
  const base = 2 * M + 1;
  const c = S > M ? 1 : S < -M ? -1 : 0;
  return { S, v, V, sigma, out, bounce, carry: { c, low: wave(S - c * base, sigma, M), base } };
}

/**
 * W1 (x) W2: W1's phase taken W2's signed phase times.
 * @returns {{ factors: [number, number], product: number, phase: number, out: Wave }}
 */
export function scale(a, b, M) {
  const factors = /** @type {[number, number]} */ ([phaseOf(a, M), signedPhase(phaseOf(b, M), M)]);
  const product = factors[0] * factors[1] || 0;
  const phase = mod(product, 4 * M);
  return { factors, product, phase, out: waveAt(phase, M) };
}

/**
 * The beat and the carrier of W1 and W2, and what comes back from them: beat (+) carrier is twice W1, carrier (-)
 * beat twice W2, so each is one of two waves half a wave apart.
 * @returns {{ beat: Wave, carrier: Wave, back: [Wave, Wave][] }} back: [W1's two candidates, W2's]
 */
export function pair(a, b, M) {
  const beat = subtract(a, b, M).out;
  const carrier = add(a, b, M).out;
  const halves = (twice) => /** @type {[Wave, Wave]} */ ([waveAt(twice / 2, M), waveAt(twice / 2 + 2 * M, M)]);
  return {
    beat,
    carrier,
    back: [halves(phaseOf(add(beat, carrier, M).out, M)), halves(phaseOf(subtract(carrier, beat, M).out, M))],
  };
}

/** Every operation by name, for the calculator: what it reads of the two digits. */
export const OPERATE = Object.freeze({ add, subtract, interfere, scale, pair });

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
export function walkOf(op, a, b, M) {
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
      const negated = mod(-pb, T);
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

/**
 * Read a wave digit as written: a whole number in -M..M (a sign in front, spaces ignored) and, for the dot, a
 * mark after it: ^ (the guide's), a full stop, a combining dot above or a dot above. A dotted extreme is the
 * extreme (`plain`: it was written with a dot it cannot carry).
 * @returns {{ ok: true, wave: Wave, plain: boolean } | { ok: false, why: 'empty' | 'form' | 'range' }}
 */
export function parseWave(text, M) {
  const compact = String(text).replace(/\s+/g, '');
  if (compact === '') return { ok: false, why: 'empty' };
  const match = /^([-+−]?)(\d+)̇?([\^.˙̇]?)$/.exec(compact);
  if (!match) return { ok: false, why: 'form' };
  const magnitude = Number(match[2]);
  if (magnitude > M) return { ok: false, why: 'range' };
  const x = /[-−]/.test(match[1]) && magnitude !== 0 ? -magnitude : magnitude;
  const dotted = match[3] !== '' || compact.includes('̇');
  return { ok: true, wave: wave(x, dotted ? -1 : 1, M), plain: dotted && Math.abs(x) === M };
}

/** A wave digit as the guide writes it in plain text: "9^", "-9", "0^" (for a field). */
export const waveText = ({ x, sigma }) => `${x}${sigma === -1 ? '^' : ''}`;
