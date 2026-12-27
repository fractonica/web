/**
 * sound.js - what standby is heard by: a soft click where each Blink of a countdown begins, and the bell at the event,
 * which is mixed into the film ALONE (aloud, the microphone would hear it a second time).
 *
 * Browsers let a page sound only after a press: `unlock` is called inside one (the switch of standby, or the first
 * touch after a reload); until then everything here is silent and nothing is an error. No context is made before
 * that, for a browser says so in the console.
 *
 * The clicks are laid on the AudioContext's own time line, all of them at once, and never polled: their instants
 * are the core's (standby-plan.js blinkStarts). Their sound is the iPhone's (ios App/Standby/BlinkClicks.swift).
 */

/** The click: how loud (of 1; softer than a key's), how high (Hz), how soon it dies away and how long it is (s). */
const CLICK = Object.freeze({ level: 0.16, pitch: 1900, attack: 0.0006, fades: 0.004, length: 0.03 });
/** The bell: its first partial (Hz), then each partial's ratio, share and life (s); how loud over what was heard. */
const BELL = Object.freeze({
  pitch: 523.25,
  level: 0.32,
  attack: 0.006,
  partials: Object.freeze([
    Object.freeze({ ratio: 1, share: 1, life: 1.9 }),
    Object.freeze({ ratio: 2, share: 0.55, life: 1.3 }),
    Object.freeze({ ratio: 2.76, share: 0.32, life: 0.8 }),
    Object.freeze({ ratio: 5.4, share: 0.12, life: 0.4 }),
  ]),
});
/** Nothing decays to 0 exactly on an exponential ramp. */
const SILENCE = 0.0001;

/**
 * @param {import('../../lib/fractonica.js').Fractonica} frc for its sine (the page has no trigonometry of its own)
 * @param {{ window?: Window }} [options]
 */
export function createSound(frc, { window: win = globalThis.window } = {}) {
  /** @type {AudioContext | null} */
  let context = null;
  let clickBuffer = null;
  /** The clicks laid out and not yet over: the gain they all go through. */
  let clicks = null;

  const ready = () => context !== null && context.state === 'running';

  /** Inside a press: make the context, or wake it. @returns {Promise<boolean>} whether it can sound now */
  async function unlock() {
    try {
      if (context === null) {
        const Context = win.AudioContext ?? win.webkitAudioContext;
        if (!Context) return false;
        context = new Context({ latencyHint: 'interactive' });
      }
      if (context.state !== 'running') await context.resume();
    } catch {
      // no sound then
    }
    return ready();
  }

  function clickSound() {
    if (clickBuffer) return clickBuffer;
    const { sampleRate } = context;
    const buffer = context.createBuffer(1, Math.ceil(CLICK.length * sampleRate), sampleRate);
    const samples = buffer.getChannelData(0);
    for (let k = 0; k < samples.length; k += 1) {
      const at = k / sampleRate;
      samples[k] = CLICK.level * Math.min(at / CLICK.attack, 1) * Math.exp(-at / CLICK.fades) * frc.sin(2 * frc.constants.PI * CLICK.pitch * at);
    }
    clickBuffer = buffer;
    return buffer;
  }

  /** Take back every click that has not sounded. */
  function stopClicks() {
    clicks?.disconnect();
    clicks = null;
  }

  /**
   * Lay out the clicks at `instants` (what is past is left out), seen from `now()`.
   * @returns {number} how many were laid out: 0 while the sound is locked
   */
  function click(instants, now) {
    stopClicks();
    if (!ready()) return 0;
    const sound = clickSound();
    clicks = context.createGain();
    clicks.connect(context.destination);
    // the sound leaves the loudspeaker a little after its time (a wireless one: a good deal)
    const late = Number.isFinite(context.outputLatency) ? context.outputLatency : (context.baseLatency ?? 0);
    const zero = context.currentTime;
    const present = now();
    let count = 0;
    for (const instant of instants) {
      if (instant < present) continue;
      const source = context.createBufferSource();
      source.buffer = sound;
      source.connect(clicks);
      source.start(Math.max(zero, zero + Number(instant - present) / 1e6 - late));
      count += 1;
    }
    return count;
  }

  /**
   * The sound of a film: what the microphone hears, with the bell at `bellIn` seconds from now laid over it.
   * @param {MediaStream | null} heard the camera's stream (its audio tracks), or null: only the bell
   * @param {number | null} bellIn null: no bell
   * @returns {{ track: MediaStreamTrack | null, stop: () => void }}
   */
  function film(heard, bellIn) {
    const own = heard?.getAudioTracks()[0] ?? null;
    if (!ready()) return { track: own, stop() {} };
    const mixed = context.createMediaStreamDestination();
    const nodes = [];
    if (own) {
      const source = context.createMediaStreamSource(heard);
      source.connect(mixed);
      nodes.push(source);
    }
    if (bellIn !== null) {
      const at = context.currentTime + Math.max(0, bellIn);
      for (const { ratio, share, life } of BELL.partials) {
        const tone = context.createOscillator();
        const gain = context.createGain();
        tone.frequency.value = BELL.pitch * ratio;
        gain.gain.setValueAtTime(SILENCE, at);
        gain.gain.exponentialRampToValueAtTime(BELL.level * share, at + BELL.attack);
        gain.gain.exponentialRampToValueAtTime(SILENCE, at + life);
        tone.connect(gain).connect(mixed);
        tone.start(at);
        tone.stop(at + life);
        nodes.push(tone, gain);
      }
    }
    return {
      track: mixed.stream.getAudioTracks()[0] ?? own,
      stop() {
        for (const node of nodes) node.disconnect();
        for (const track of mixed.stream.getTracks()) track.stop();
      },
    };
  }

  return {
    get ready() {
      return ready();
    },
    unlock,
    click,
    stopClicks,
    film,
  };
}
