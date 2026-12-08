/**
 * wave-field.js - the wave under the fixed hairline: the canvas of the WAVE
 * screen and the control that scrubs time (DESIGN.md sections 8 and 10).
 *
 * WHAT IS DRAWN (drawing/wave.js does the arcs):
 *   the axis · every cycle of the focused level in view, each with a dotted line
 *   at its start and its name ("34η") · elapsed lit up to the hairline · below,
 *   the threshold rule: a tick at every quarter of every cycle in view, the four
 *   words under the cycle that holds the instant (the next one lit; EARTH mode:
 *   its time under each) · the hairline · the point of now.
 *
 * TIME MOVES UNDER THE HAIRLINE. A cycle is `cell.width` px wide, so the
 * instant under the hairline lies `fraction x width` px after the start of
 * its cycle: that is the whole placement. The fraction is the core's.
 *
 * SCRUBBING: drag the wave and the cursor follows (store.setCursor), released
 * it coasts (velocity x 0.92 per frame) and, where it comes to rest within
 * 6 px of a threshold, it takes exactly that threshold's instant (the core's).
 * With reduced motion there is no coasting. A horizontal wheel or trackpad
 * swipe scrubs too; a vertical one changes the scale, as on the instrument.
 * Keys, when the wave has the focus: Left / Right to the previous / next
 * threshold, Page Up / Page Down one whole cycle, Home back to now.
 *
 * The px -> instant step of a scrub is the core's: a place in a cycle is a
 * phase (`frc.fracFromDouble`, a change of container) and `cat.timeAtPhase`
 * gives the first microsecond at it. Nothing is interpolated here.
 *
 * ANCHORS: a small ring on the wave's thick line at every threshold it draws:
 * the ends and middles of its arcs, which are the peaks, nodes, valleys and
 * ends of the level under the focus (model/halves.js `waveThresholdPlaces`;
 * the instants are the core's, wave-reading.js `readAnchors`). Where they
 * would stand closer than MIN_ANCHOR_GAP px, only the focused level's own four
 * per cycle are shown. A press that does not move selects the anchor nearest
 * to it within a 44 x 44 px square: the label beside it says the threshold
 * and the stamp of its instant (EARTH mode: the civil date and time). A second
 * press on it, or on the label, travels there (`store.setCursor`). Escape, a
 * press anywhere else, or the anchor leaving the view lets it go. Keys: Enter
 * on the wave selects the anchor nearest to the hairline and gives the label
 * the focus; on the label Left / Right move to the neighbouring anchor and
 * Enter travels. A press that moves is a scrub, exactly as before.
 */
import { engraved, fitCanvas, line, measure, text } from '../../drawing/canvas.js';
import { paintNowPoint } from '../../drawing/arcs.js';
import { WAVE_RADIUS, WAVE_REACH, anchorPoints, fitWaveCell, paintAnchors, paintWave } from '../../drawing/wave.js';
import { canvasFont, theme } from '../../design/tokens.js';
import { paintReading } from '../../instrument/draw.js';
import { prefersReducedMotion } from '../../instrument/motion.js';
import { EARTH_SIGN } from '../../model/earth.js';
import { waveSteps, waveThresholdPlaces } from '../../model/halves.js';
import { stepThreshold } from '../../model/travel.js';
import { capture, h, setHidden, setReading, setWords } from '../../shell/dom.js';
import { readAnchor, readAnchors } from './wave-reading.js';

/** A press that travels less than this is not a scrub. */
const DRAG_SLOP = 3;
/** Inertia: the velocity keeps this share per 60 Hz frame (DESIGN.md section 10). */
const DECAY = 0.92;
const FRAME_MS = 1000 / 60;
/** Coasting ends below this speed (px per ms). */
const REST_SPEED = 0.02;
/** A release slower than this does not coast. */
const FLING_SPEED = 0.05;
/** Released within this many px of a threshold, the cursor takes it. */
const SNAP_PX = 6;
/** The velocity of a release is measured over the last this many ms. */
const VELOCITY_WINDOW_MS = 90;
/** After the last wheel event, this long until the scrub is taken as released. */
const WHEEL_REST_MS = 160;
/** A vertical wheel changes the scale by one level per this much delta (as on the instrument). */
const WHEEL_STEP = 80;
/** Redraw when the fastest ink has moved this far (px). */
const MOVE_PX = 0.5;
/** No cycle further than this from the hairline is ever in view. */
const FAR = 64;
/** Anchors closer than this (px) on the line are too close to tell apart: then only the focused level's are shown. */
const MIN_ANCHOR_GAP = 10;
/** A press selects the nearest anchor within a square this wide around it (a finger's target, app.css). */
const ANCHOR_HIT = 44;
/** The label stands this far above (or below) its anchor, and this far from the field's sides (px). */
const LABEL_GAP = 10;
const LABEL_EDGE = 6;

/**
 * @param {object} options
 * @param {import('../../model/store.js').Store} options.store
 * @param {() => void} [options.refresh] ask for a pass (the selected anchor is drawn on the next one)
 */
export function createWaveField({ store, refresh = () => {} }) {
  const { frc, cat } = store;

  /**
   * The instant `fraction` (0..1) of the way through cycle `cycle` of `level`: the core's first microsecond at
   * that phase. A place after the closing instant (the catalogue's last, clipped cycle) is the closing instant.
   */
  const instantInCycle = (level, cycle, fraction) => cat.timeAtPhase(level, cycle, frc.fracFromDouble(fraction)) ?? cat.last;
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const element = document.createElement('div');
  element.className = 'wave-field';
  element.tabIndex = 0;
  element.setAttribute('role', 'slider');
  element.setAttribute('aria-label', 'Timeline: the moment under the hairline');
  element.setAttribute('aria-orientation', 'horizontal');
  element.setAttribute('aria-valuemin', '0');
  element.append(canvas);

  // the label of the selected anchor: a button beside the slider (a slider's children are not read), placed over
  // the wave by `placeLabel`; a click on it travels to the anchor's instant
  const labelWord = h('span', { class: 'caps anchor-word' });
  const labelGo = h('span', { class: 'caps anchor-go', text: 'GO TO' });
  const labelStamp = h('span', { class: 'anchor-stamp' });
  const labelEarth = h('span', { class: 'earth anchor-earth', hidden: true });
  const label = h('button', { type: 'button', class: 'anchor-label', hidden: true }, h('span', { class: 'anchor-head' }, labelWord, labelGo), labelStamp, labelEarth);

  /** Where things stand in the canvas, px; null until the element has a size. */
  let box = null;
  /** The cell of the focused level at the fitted size (drawing/wave.js). */
  let cell = null;
  /** The anchors of one cycle at the fitted size: the places of `waveThresholdPlaces` with their x, y in the cell. */
  let places = [];
  /** The instants of the anchors of a cycle, asked of the core once (key: the cycle). */
  const anchorInstants = new Map();
  /** The anchors at the last paint, in time order, canvas px: { x, y, level, quarter, instant, own, lit }. */
  let anchorsInView = [];
  /** The selected anchor (one of anchorsInView, matched by its instant from paint to paint), or null. */
  let selected = null;
  /** What the label shows (a change rewrites it), its size, and where it may stand (canvas px). */
  let labelKey = null;
  let labelSize = { width: 0, height: 0 };
  let labelBand = { top: 0, bottom: 0 };

  /**
   * Fit the canvas to its element and the cell to the canvas. Call when the
   * size, the layout or the focus changed.
   * @returns {boolean} false while the element has no size
   */
  function fit() {
    const width = element.clientWidth;
    const height = element.clientHeight;
    if (width < 2 || height < 60) return false;
    const big = store.state.layout === 'desktop';
    // the names of the cycles stand at the top, the threshold rule with its words at the bottom
    const below = big ? 36 : 30;
    const ruleY = height - below;
    const axisY = (ruleY + 4) / 2;
    const reach = ruleY - axisY - 4;
    const scale = Math.min(big ? 1.5 : 1.25, Math.max(0.6, reach / WAVE_REACH));
    box = { width, height, big, ruleY, axisY, reach, scale, hairX: Math.round(width / 2) + 0.5 };
    cell = fitWaveCell(frc, store.state.focus, (WAVE_RADIUS * reach) / WAVE_REACH, reach - 2, big ? 3 : 2);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    // the anchors: every threshold of the level under the focus, unless neighbours stand too close to tell apart
    // (the cycle's start, where the previous cycle's END stands, counts as a neighbour of the first)
    const all = waveThresholdPlaces(frc, cell.level);
    const points = anchorPoints(frc, cell, all);
    let gap = Infinity;
    points.reduce((previous, point) => {
      gap = Math.min(gap, Math.hypot(point.x - previous.x, point.y - previous.y));
      return point;
    }, { x: 0, y: 0 });
    places = all.map((place, i) => ({ ...place, ...points[i] })).filter((place) => gap >= MIN_ANCHOR_GAP || place.own);
    anchorInstants.clear();
    return true;
  }

  /**
   * Paint a reading of wave-reading.js.
   * @param {import('../../model/frame.js').Frame} frame
   * @param {ReturnType<typeof import('./wave-reading.js').readWave>} reading
   * @returns {{ frameMs: number | null }} how soon the ink will have moved
   */
  function paint(frame, reading) {
    if (!box || cell.level !== store.state.focus) {
      if (!fit()) return { frameMs: null };
    }
    const { color, line: weight, glow, font, alpha } = theme();
    const { width, height, big, ruleY, axisY, reach, scale, hairX } = box;
    const ctx = fitCanvas(canvas, width, height);
    const focus = store.state.focus;
    const wave = reading.lit ? reading.wave : null;
    const originX = hairX - (wave ? wave.fraction : 0) * cell.width;
    const first = wave ? Number(wave.cycle < BigInt(FAR) ? wave.cycle : BigInt(FAR)) : FAR;
    const after = wave ? wave.count - 1n - wave.cycle : BigInt(FAR);
    const last = Number(after < BigInt(FAR) ? after : BigInt(FAR));
    const from = Math.max(-first, Math.floor(-originX / cell.width) - 1);
    const to = Math.min(last, Math.ceil((width - originX) / cell.width));

    line(ctx, 0, axisY, width, axisY, { color: color.etch2, width: weight.engrave });

    // where each cycle begins: a dotted line, and the cycle's name beside it
    ctx.save();
    ctx.strokeStyle = color.etch2;
    ctx.lineWidth = weight.engrave;
    ctx.setLineDash([1, 3]);
    ctx.beginPath();
    for (let k = from; k <= to + 1; k++) {
      if (k > last + 1) break;
      const x = originX + k * cell.width;
      ctx.moveTo(x, axisY - reach);
      ctx.lineTo(x, axisY + reach);
    }
    ctx.stroke();
    ctx.restore();
    const nameSize = (big ? 13 : 11) * Math.min(1.1, scale);
    if (wave) {
      const face = canvasFont('reading', nameSize, font.valueWeight);
      for (let k = from; k <= to; k++) {
        const name = frc.formatCycleName(focus, wave.cycle + BigInt(k), true);
        ctx.font = face;
        const x = originX + k * cell.width + 5 + ctx.measureText(name).width / 2;
        paintReading(ctx, name, x, axisY - reach + nameSize * 0.72, nameSize);
      }
    }
    // an anchor's label stands below the cycle names and above the threshold rule
    labelBand = { top: axisY - reach + nameSize * 0.72 + 5, bottom: ruleY - 3 };

    // the wave itself
    const sigma = big ? glow.sigmaDesktop : glow.sigmaPhone;
    const depth = cell.halves[0].layers.length;
    const now = wave ? waveSteps(frame, focus, depth) : null;
    const point = paintWave(ctx, frc, cell, { originX, axisY, left: 0, right: width, first, last }, now, { heroWidth: big ? weight.heroDesktop : weight.heroPhone, sigma });

    // the threshold rule
    line(ctx, 0, ruleY, width, ruleY, { color: color.etch2, width: weight.engrave });
    if (wave) {
      const wordSize = (big ? 6.6 : 5.8) * Math.min(1.15, Math.max(0.9, scale));
      const earthSize = big ? 8.5 : 7.5;
      const wordFont = canvasFont('caps', wordSize);
      const earthFont = canvasFont('reading', earthSize, font.earthWeight);
      // a label is centred under its tick but never cut by the canvas's edge (a threshold near the edge keeps
      // its whole word; the tick still marks the place)
      const place = (x, label, face, tracking) => {
        const half = measure(ctx, label, face, tracking) / 2 + 2;
        const centre = Math.min(Math.max(x, half), width - half);
        return { centre, from: centre - half, to: centre + half };
      };
      // a small wave has its thresholds close together: when the labels of the running cycle, where they are
      // drawn, would run into each other, only the next threshold keeps its word (and its time)
      const fits = (label, face, tracking, gap) => {
        const boxes = wave.thresholds
          .filter((item) => item.time !== null && label(item))
          .map((item) => place(originX + item.fraction * cell.width, label(item), face, tracking))
          .sort((p, q) => p.centre - q.centre);
        return boxes.every((box, i) => i === 0 || boxes[i - 1].to + gap <= box.from);
      };
      const wordsFit = fits((item) => engraved(item.word), wordFont, wordSize * 0.18, 2);
      const earthFit = fits((item) => item.earth, earthFont, 0, 1);
      for (let k = from; k <= to; k++) {
        for (const threshold of wave.thresholds) {
          const x = originX + (k + threshold.fraction) * cell.width;
          if (x < -40 || x > width + 40) continue;
          // the clipped last cycle of the catalogue: a quarter the core does not reach is not marked
          if (k === 0 && threshold.time === null) continue;
          const lit = k === 0 && threshold.next;
          // (a node, where the wave crosses its axis, is one of the anchors drawn below)
          line(ctx, x, ruleY, x, ruleY + 5, { color: lit ? color.lumen : k === 0 ? color.etch3 : color.etch2, width: 1 });
          if (k !== 0) continue;
          if (wordsFit || threshold.next) {
            const word = engraved(threshold.word);
            text(ctx, word, place(x, word, wordFont, wordSize * 0.18).centre, ruleY + 15, { font: wordFont, color: lit ? color.lumen : color.limbBetween, tracking: wordSize * 0.18, align: 'center' });
          }
          if (threshold.earth && (earthFit || threshold.next)) text(ctx, threshold.earth, place(x, threshold.earth, earthFont, 0).centre, ruleY + (big ? 28 : 26), { font: earthFont, color: color.earth, align: 'center' });
        }
      }
    }

    // the anchors: every threshold of the thick line in view (the selected one lets go when it leaves the view)
    anchorsInView = [];
    if (wave) {
      for (let k = from; k <= to; k++) {
        const cycleX = originX + k * cell.width;
        if (cycleX > width + ANCHOR_HIT || cycleX + cell.width < -ANCHOR_HIT) continue;
        const instants = instantsOf(wave.cycle + BigInt(k));
        places.forEach((place, i) => {
          const { instant, level, quarter } = instants[i];
          const x = cycleX + place.x;
          if (instant === null || x < -ANCHOR_HIT || x > width + ANCHOR_HIT) return;
          anchorsInView.push({ x, y: axisY + place.y, level, quarter, instant, own: place.own > 0, lit: instant <= frame.t });
        });
      }
    }
    const chosen = selected ? (anchorsInView.find((anchor) => anchor.instant === selected.instant && anchor.x >= 0 && anchor.x <= width) ?? null) : null;
    if (selected && !chosen) deselect();
    else selected = chosen;
    paintAnchors(ctx, anchorsInView, chosen, { big });

    // the hairline: fixed; time moves under it
    line(ctx, hairX, axisY - reach, hairX, ruleY - 2, { color: color.bone, width: weight.hair, alpha: alpha.alidade });
    if (point) paintNowPoint(ctx, point, big ? 3.2 : 2.6, sigma);
    placeLabel();

    describe(reading);
    if (!wave || !store.live) return { frameMs: null };
    // how long until the fastest ink has moved MOVE_PX: the wave under the hairline, or the point on its arc
    const deepest = cell.halves[0].layers[depth - 1];
    const arcTravel = Math.abs(deepest.arcs[0].sweep) * deepest.arcs[0].radius;
    const child = frame.cycle(deepest.level);
    const perHalf = Number(child.end - child.start) / 2000;
    return { frameMs: Math.min((perHalf * MOVE_PX) / arcTravel, (wave.millis * MOVE_PX) / cell.width) };
  }

  /** The slider as assistive technology hears it: which cycle is under the hairline. */
  function describe(reading) {
    const set = (name, value) => {
      if (element.getAttribute(name) !== value) element.setAttribute(name, value);
    };
    if (reading.lit) {
      set('aria-valuemax', String(reading.wave.count - 1n));
      set('aria-valuenow', String(reading.wave.cycle));
    } else {
      element.removeAttribute('aria-valuenow');
    }
    set('aria-valuetext', reading.describe);
  }

  // --- anchors ------------------------------------------------------------------------

  /** The anchors' instants in one cycle of the wave (the core's; asked once per cycle and fit). */
  function instantsOf(cycle) {
    const key = String(cycle);
    let instants = anchorInstants.get(key);
    if (!instants) {
      if (anchorInstants.size > 32) anchorInstants.clear();
      instants = readAnchors(frc, cat, cell.level, cycle, places);
      anchorInstants.set(key, instants);
    }
    return instants;
  }

  /** The anchor a press at (x, y) means: the nearest within ANCHOR_HIT / 2 px each way, or null. */
  function anchorAt(x, y) {
    let best = null;
    let distance = Infinity;
    for (const anchor of anchorsInView) {
      const dx = anchor.x - x;
      const dy = anchor.y - y;
      if (Math.abs(dx) > ANCHOR_HIT / 2 || Math.abs(dy) > ANCHOR_HIT / 2 || anchor.x < 0 || anchor.x > box.width) continue;
      if (Math.hypot(dx, dy) < distance) [best, distance] = [anchor, Math.hypot(dx, dy)];
    }
    return best;
  }

  /** Write the label of the selected anchor (only when what it says changed) and set it beside the anchor. */
  function placeLabel() {
    if (!selected || !box) {
      if (!label.hidden) setHidden(label, true);
      labelKey = null;
      return;
    }
    const { mode, theme: themeName, layout } = store.state;
    const here = store.time() === selected.instant;
    const key = `${selected.level} ${selected.quarter} ${selected.instant} ${mode} ${here} ${themeName} ${layout}`;
    if (key !== labelKey) {
      const words = readAnchor(frc, cat, selected, mode, here);
      setWords(labelWord, words.word);
      setHidden(labelGo, here);
      setReading(labelStamp, words.stamp);
      // EARTH mode only: the civil date and time, led by the Earth sign (pure mode: hidden and empty)
      if (words.earth) labelEarth.replaceChildren(h('span', { class: 'sign', 'aria-hidden': 'true', text: EARTH_SIGN }), words.earth);
      else labelEarth.replaceChildren();
      setHidden(labelEarth, !words.earth);
      label.setAttribute('aria-label', words.label);
      setHidden(label, false);
      labelSize = { width: label.offsetWidth, height: label.offsetHeight };
      labelKey = key;
    }
    // above the anchor, else below it; clear of the cycle names and the threshold rule's words; inside the field
    const { width, height } = labelSize;
    const above = selected.y - LABEL_GAP - height;
    const below = selected.y + LABEL_GAP;
    let top = above;
    if (above < labelBand.top) top = below + height <= labelBand.bottom || selected.y - labelBand.top < labelBand.bottom - selected.y ? below : above;
    top = Math.max(0, Math.min(top, box.height - height));
    const left = Math.max(LABEL_EDGE, Math.min(selected.x - width / 2, box.width - LABEL_EDGE - width));
    label.style.transform = `translate(${Math.round(element.offsetLeft + left)}px, ${Math.round(element.offsetTop + top)}px)`;
  }

  /** Select an anchor: its label shows (and takes the keyboard's focus when asked). */
  function select(anchor, { focus = false } = {}) {
    selected = anchor;
    placeLabel();
    listenAround(true);
    if (focus) label.focus({ preventScroll: true });
    refresh();
  }

  /**
   * Let the selected anchor go. The keyboard's focus, if the label had it, returns to the wave (not after a
   * press elsewhere: that press puts the focus where it lands).
   */
  function deselect({ keepFocus = false } = {}) {
    if (!selected) return;
    const hadFocus = document.activeElement === label;
    selected = null;
    placeLabel();
    listenAround(false);
    if (hadFocus && !keepFocus) element.focus({ preventScroll: true });
    refresh();
  }

  /** Travel to the selected anchor's instant: the cursor, as every way of travelling. */
  function travel() {
    if (!selected) return;
    stopCoast();
    store.setCursor(selected.instant);
  }

  /** The anchors in view and inside the field, in time order (the keyboard moves along these). */
  const shownAnchors = () => (box ? anchorsInView.filter((anchor) => anchor.x >= 0 && anchor.x <= box.width) : []);

  // while an anchor is selected: a press anywhere but the wave and its label lets it go, and so does Escape
  // (before the shell takes Escape to mean "back to now")
  let listening = false;
  const onPressAround = (event) => {
    if (!element.contains(event.target) && !label.contains(event.target)) deselect({ keepFocus: true });
  };
  const onEscape = (event) => {
    if (event.key !== 'Escape' || !selected) return;
    event.preventDefault();
    event.stopPropagation();
    deselect();
  };
  function listenAround(on) {
    if (on === listening) return;
    listening = on;
    const method = on ? 'addEventListener' : 'removeEventListener';
    document[method]('pointerdown', onPressAround, true);
    document[method]('keydown', onEscape, true);
  }

  label.addEventListener('click', travel);
  label.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    const shown = shownAnchors();
    const index = shown.findIndex((anchor) => anchor.instant === selected?.instant);
    const next = index === -1 ? null : shown[index + (event.key === 'ArrowRight' ? 1 : -1)];
    if (next) select(next);
  });

  // for tests and tools/shoot.mjs: the anchors in view, viewport px (not reachable by assistive technology)
  Object.defineProperty(element, 'waveAnchors', {
    value: () => {
      const rect = element.getBoundingClientRect();
      return shownAnchors().map(({ x, y, level, quarter, instant, own, lit }) => ({ x: rect.left + x, y: rect.top + y, level, quarter, instant: String(instant), own, lit }));
    },
  });

  // --- scrubbing --------------------------------------------------------------------

  /** Where the scrub started: a cycle and a place in it, and how far the wave has been moved since (px). */
  let anchor = null;
  let drag = null;
  let coast = null;
  let pendingShift = null;
  let pendingFrame = null;
  let wheelRest = null;
  let wheelFocus = 0;
  /** The cursor as the scrub last set it: when it is another, someone else moved it (NOW, a key, a tumbler). */
  let placed = null;

  /** Begin a scrub at the instant shown. @returns {boolean} false outside the catalogue */
  function grab() {
    const t = store.time();
    if (!cell || !cat.contains(t)) return false;
    const cycle = cat.cycleAt(t, cell.level);
    anchor = { level: cell.level, cycle: cycle.cycle, fraction: cycle.fraction, count: cat.cycleCount(cell.level), width: cell.width };
    return true;
  }

  /** Show the instant that lies `shift` px of wave to the right of the hairline's place at the grab. */
  function scrubTo(shift) {
    if (!anchor || anchor.level !== store.state.focus) return;
    // dragging the wave to the right brings earlier time under the hairline
    const place = anchor.fraction - shift / anchor.width;
    const whole = Math.floor(place);
    let cycle = anchor.cycle + BigInt(whole);
    let fraction = place - whole;
    if (cycle < 0n) [cycle, fraction] = [0n, 0];
    if (cycle >= anchor.count) [cycle, fraction] = [anchor.count - 1n, 1];
    store.setCursor(instantInCycle(anchor.level, cycle, fraction));
    placed = store.state.cursor;
  }

  /** Coalesce a burst of pointer events into one scrub per frame. */
  function scrubSoon(shift) {
    pendingShift = shift;
    if (pendingFrame !== null) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = null;
      scrubTo(pendingShift);
    });
  }

  function flush() {
    if (pendingFrame === null) return;
    cancelAnimationFrame(pendingFrame);
    pendingFrame = null;
    scrubTo(pendingShift);
  }

  /** The scrub has come to rest: within 6 px of a threshold, take the threshold. */
  function settle() {
    anchor = null;
    const t = store.time();
    if (!cell || store.state.cursor === null || !cat.contains(t)) return;
    const cycle = cat.cycleAt(t, cell.level);
    const points = cat.cyclePoints(cell.level, cycle.cycle); // start, peak, node, valley, end
    let best = null;
    points.forEach((instant, quarter) => {
      const distance = Math.abs(cycle.fraction - quarter / 4) * cell.width;
      if (instant !== null && distance <= SNAP_PX && (best === null || distance < best.distance)) best = { instant, distance };
    });
    if (best && best.instant !== t) store.setCursor(best.instant);
  }

  function stopCoast() {
    if (coast) cancelAnimationFrame(coast.frame);
    coast = null;
  }

  element.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || drag) return;
    stopCoast();
    // the keys work after a press; the focus ring is for the keyboard's focus (a press on an anchor drew it)
    element.focus({ preventScroll: true, focusVisible: false });
    if (!grab()) return;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, moved: false, samples: [{ x: event.clientX, at: performance.now() }] };
    capture(element, event.pointerId);
    event.preventDefault();
  });
  element.addEventListener('pointermove', (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const shift = event.clientX - drag.x;
    if (!drag.moved && Math.abs(shift) < DRAG_SLOP) return;
    drag.moved = true;
    const now = performance.now();
    drag.samples.push({ x: event.clientX, at: now });
    while (drag.samples.length > 2 && now - drag.samples[0].at > VELOCITY_WINDOW_MS) drag.samples.shift();
    scrubSoon(shift);
  });
  const release = (event) => {
    if (!drag || event.pointerId !== drag.id) return;
    const { moved, samples, x } = drag;
    const pressY = drag.y;
    drag = null;
    if (!moved) {
      // a press that did not move: an anchor (a second press on the selected one travels), or nothing
      anchor = null;
      if (event.type === 'pointercancel') return;
      const rect = element.getBoundingClientRect();
      const hit = anchorAt(x - rect.left, pressY - rect.top);
      if (hit === null) deselect();
      else if (selected && hit.instant === selected.instant) travel();
      else select(hit);
      return;
    }
    flush();
    const firstSample = samples[0];
    const lastSample = samples[samples.length - 1];
    const elapsed = lastSample.at - firstSample.at;
    const stale = performance.now() - lastSample.at > VELOCITY_WINDOW_MS;
    const velocity = elapsed > 0 && !stale ? (lastSample.x - firstSample.x) / elapsed : 0;
    if (prefersReducedMotion() || Math.abs(velocity) < FLING_SPEED) {
      settle();
      return;
    }
    // inertia: the wave keeps moving and slows by the design's decay
    coast = { velocity, shift: lastSample.x - x, at: performance.now(), frame: 0 };
    const step = (now) => {
      if (store.state.cursor !== placed) {
        // the cursor was taken elsewhere while the wave coasted: the coasting is over
        coast = null;
        anchor = null;
        return;
      }
      const dt = Math.min(64, now - coast.at);
      coast.at = now;
      coast.velocity *= DECAY ** (dt / FRAME_MS);
      coast.shift += coast.velocity * dt;
      scrubTo(coast.shift);
      const edge = store.state.cursor === cat.first || store.state.cursor === cat.last;
      if (Math.abs(coast.velocity) < REST_SPEED || edge || !anchor) {
        coast = null;
        settle();
      } else coast.frame = requestAnimationFrame(step);
    };
    coast.frame = requestAnimationFrame(step);
  };
  element.addEventListener('pointerup', release);
  element.addEventListener('pointercancel', release);

  element.addEventListener(
    'wheel',
    (event) => {
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 30 : 1;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) {
        // sideways: scrub, as if the wave were dragged by that much
        stopCoast();
        if (wheelRest === null && !grab()) return;
        if (wheelRest !== null) clearTimeout(wheelRest.timer);
        const shift = (wheelRest?.shift ?? 0) - event.deltaX * unit;
        wheelRest = {
          shift,
          timer: setTimeout(() => {
            wheelRest = null;
            flush();
            settle();
          }, WHEEL_REST_MS),
        };
        scrubSoon(shift);
        return;
      }
      // rolling away (up) goes in: one level finer
      wheelFocus += event.deltaY * unit;
      while (wheelFocus <= -WHEEL_STEP) {
        wheelFocus += WHEEL_STEP;
        store.stepFocus(1);
      }
      while (wheelFocus >= WHEEL_STEP) {
        wheelFocus -= WHEEL_STEP;
        store.stepFocus(-1);
      }
    },
    { passive: false },
  );

  element.addEventListener('keydown', (event) => {
    const t = store.time();
    const level = store.state.focus;
    let target;
    if (event.key === 'Home') {
      store.returnToNow();
    } else if (!cat.contains(t)) {
      return;
    } else if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
      target = stepThreshold(frc, cat, t, level, event.key === 'ArrowRight' ? 1 : -1);
    } else if (event.key === 'PageDown' || event.key === 'PageUp') {
      const cycle = cat.cycleAt(t, level);
      const next = cycle.cycle + (event.key === 'PageDown' ? 1n : -1n);
      target = next < 0n ? cat.first : next >= cat.cycleCount(level) ? cat.last : instantInCycle(level, next, cycle.fraction);
    } else if (event.key === 'Enter') {
      // the anchor nearest to the hairline, its label taking the focus (the selected one: travel there)
      if (selected) travel();
      else {
        const nearest = shownAnchors().reduce((best, anchor) => (best === null || Math.abs(anchor.x - box.hairX) < Math.abs(best.x - box.hairX) ? anchor : best), null);
        if (nearest) select(nearest, { focus: true });
      }
      event.preventDefault();
      event.stopPropagation();
      return;
    } else return;
    event.preventDefault();
    event.stopPropagation();
    stopCoast();
    if (target !== undefined && target !== null) store.setCursor(target);
  });

  return {
    /** The control's root: focusable, role="slider". */
    element,
    /** The label of the selected anchor: mount it beside `element`, in the same positioned box (styles/wave.css). */
    label,
    fit,
    paint,
    /**
     * The instants at the left and right edge of the wave in view, for the
     * Sun lane's window mark; null when nothing is lit.
     * @param {ReturnType<typeof import('./wave-reading.js').readWave>} reading
     * @returns {{ from: bigint, to: bigint } | null}
     */
    window(reading) {
      if (!box || !cell || !reading.lit) return null;
      const { cycle, count, fraction } = reading.wave;
      const at = (px) => {
        const place = fraction + px / cell.width;
        const whole = Math.floor(place);
        const index = cycle + BigInt(whole);
        if (index < 0n) return cat.first;
        if (index >= count) return cat.last;
        return instantInCycle(cell.level, index, place - whole);
      };
      return { from: at(-box.hairX), to: at(box.width - box.hairX) };
    },
    /** The point where the hairline crosses the axis, in viewport px: the plate's marks centre on it. */
    centre() {
      const rect = element.getBoundingClientRect();
      return box ? { cx: rect.left + box.hairX, cy: rect.top + box.axisY, r0: 0 } : { cx: rect.left + rect.width / 2, cy: rect.top + rect.height / 2, r0: 0 };
    },
    destroy() {
      stopCoast();
      if (pendingFrame !== null) cancelAnimationFrame(pendingFrame);
      if (wheelRest !== null) clearTimeout(wheelRest.timer);
      listenAround(false);
      label.remove();
      element.remove();
    },
  };
}
