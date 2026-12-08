/**
 * sequence.js - the SEQUENCE screen: the names of the Helions of a Nuclide (SPEC 15.7), Adam to YHWH, on the
 * rim of the LADDER's wheel, gathered in their seven ζ of eleven (ported from the iOS app's SequenceScreen).
 *
 * The wheel has no ends: past YHWH, the entry that closes the circle (drawn in the one red; the core's last
 * name, Jesus, shown by the name the owner chose: model/shim-helion-meaning.js), it goes on with Adam. The
 * entry at the wheel's middle is shown large: its name, what the name means, "HELION · n OF 11",
 * "ζ n OF 7 · NOW" when it is the running Helion, its term and the beads of its ζ. At the right edge every
 * entry is a tick on a spine (sequence-ink.js); a window wide enough holds a dial of all the names instead.
 *
 *   turn the wheel     drag it vertically (it settles on an entry, a flick carries on), the mouse wheel /
 *                      trackpad, Up / Down (and Left / Right from anywhere on the screen), Page Up / Down (a ζ),
 *                      Home / End (Adam / YHWH), or press anywhere on the spine or the dial
 *   bring an entry to the middle   tap its row
 *
 * STATE: the place at the middle is a place on the circle counted without end (`shown`, fractional while the
 * wheel turns; sequence-reading.js `entryIndex` takes it round). It belongs to this screen alone (no other
 * screen shows it), so it lives here, and is remembered while the page lives (`remembered`): coming back to the
 * screen finds the wheel where it was left. The first time the screen is shown the running Helion is at the middle.
 *
 * TIME: the entries are read again only when the running Helion changes, the mode changes, or the cursor moves
 * (the reading is a value the rows compare). Nothing on the screen moves with time between those instants; the
 * pass returns the end of the running Blink only because the shell's stamp (<html data-stamp>) carries it.
 *
 * Parts: sequence-reading.js (what it says, as data), sequence-rows.js (the DOM and its text), sequence-ink.js
 * (the spine and the dial), drawing/wheel.js (the LADDER's rim and rail), styles/sequence.css.
 */
import { Unit } from '../../../lib/fractonica.js';
import { theme, withAlpha } from '../../design/tokens.js';
import { disc, engraved, fitCanvas, ring } from '../../drawing/canvas.js';
import { WHEEL, paintBandRail, paintRim, rimPoint, rowAtOffset, rowOffset, wheelRim } from '../../drawing/wheel.js';
import { easeInOut, prefersReducedMotion } from '../../instrument/motion.js';
import { EARTH_SIGN } from '../../model/earth.js';
import { capture, h, setHidden, setWords } from '../../shell/dom.js';
import { DIAL_LABEL_REACH, dialIndexAt, paintNameDial, paintNameSpine, spineIndexAt } from './sequence-ink.js';
import { WORDS, entryIndex, nearestPlace, readSequence } from './sequence-reading.js';
import { buildRows } from './sequence-rows.js';

/** A row leaving the wheel's window fades out over the last px of rim before the window's edge. */
const EDGE_FADE = 12;
/** Heights of a row at rest and of the row at the middle (styles/sequence.css uses the same). */
const ROW_HEIGHT = 47;
const FOCUS_HEIGHT = 184;
/** The large entry: its ring off the rim, the ring's radius, where its text begins, its name's size (iOS FocusMetrics). */
const FOCUS = Object.freeze({
  phone: { ringX: 16, ringRadius: 13, textX: 62, nameSize: 36 },
  desktop: { ringX: 18, ringRadius: 15, textX: 68, nameSize: 44 },
});
/** The mark of a row at rest on the rim. */
const MARK = 2.6;
/** Half the length of rail a row takes: a row at rest, and how much more the large one takes. */
const RAIL_REACH = 14;
const RAIL_FOCUS = 45;
/** Pointer travel that turns the wheel by one entry (the LADDER's). */
const PX_PER_ENTRY = 62;
const TAP_SLOP = 5;
const GLIDE_MS = 220;
/** A flick carries the wheel on as far as it would travel in this long at the speed it was let go. */
const CARRY_MS = 300;
/** Slower than this (px per ms) a release is not a flick. */
const FLICK_SPEED = 0.25;
/** After this long without a wheel event the wheel settles on the nearest entry. */
const WHEEL_IDLE_MS = 140;
/** Where the content begins on a desktop (the phone keeps `app.insetTop()` free for the corner marks). */
const DESKTOP_TOP = 62;
/** The title and the Earth heading end this far below the top of the content (the LADDER's). */
const HEADS = 64;
/** From the right edge of the screen to the right edge of the list's column: the phone, a desktop with the spine. */
const EDGE = Object.freeze({ phone: 51, desktop: 86 });
/** A desktop with a dial: the list's column ends this far right of the rim (iOS: x 560 of 1280, the rim at 156). */
const LIST_WIDTH = 394;
/** The dial's ring at most (iOS: 226), and the smallest worth drawing; below it the spine stands at the edge. */
const DIAL_RADIUS = 226;
const DIAL_MIN = 140;
/** The spine: its strip at the right (the LADDER's), the ticks ending 18 px in, 6 px of room at its ends. */
const SPINE = Object.freeze({ width: 48, edge: 18, pad: 6, top: 31, bottom: 4, desktopRight: 34 });

/** The place at the middle, remembered while the page lives (null until the screen is first shown). */
let remembered = null;

/** Ease out: a carried wheel slows to rest. */
const easeOut = (x) => 1 - (1 - x) ** 3;

export const screen = {
  id: 'sequence',
  /**
   * @param {HTMLElement} host
   * @param {import('../contract.js').App} app
   * @returns {import('../contract.js').ScreenInstance}
   */
  mount(host, app) {
    const { store, frc, cat, ground } = app;
    const helionLevel = frc.unitLevel(Unit.HELION);
    const blinkLevel = frc.unitLevel(Unit.BLINK);

    // --- the tree -----------------------------------------------------------------
    const canvas = h('canvas', { class: 'seq-canvas', 'aria-hidden': 'true' });
    const title = h('div', { class: 'caps title' });
    const sub = h('div', { class: 'caps sub' });
    const starts = h('span', { class: 'earth caps seq-starts', hidden: true });
    const wheel = h('div', { class: 'seq-wheel', role: 'listbox', tabindex: 0, 'aria-activedescendant': 'seq-focus' });
    const scrub = h('div', { class: 'seq-scrub', role: 'slider', tabindex: 0, 'aria-orientation': 'vertical', 'aria-valuemin': '1' });
    const root = h('section', { class: 'sequence', 'aria-label': 'Sequence' }, h('header', { class: 'seq-head' }, title, sub), h('div', { class: 'seq-heads', 'aria-hidden': 'true' }, starts), canvas, wheel, scrub);
    host.append(root);

    /** @type {import('./sequence-reading.js').SequenceReading | null} */
    let reading = null;
    let tree = null;
    /** What the wheel shows right now: the place at its middle, fractional while it turns. */
    let shown = 0;
    /** Where everything stands for the current box; null until the box has a size. */
    let geometry = null;

    const count = () => reading?.entries.length ?? 0;

    // --- geometry -----------------------------------------------------------------
    /** How many rows fit in `room` px of rim beyond the middle. */
    const rowsIn = (room) => (room < WHEEL.focusPitch ? 0 : 1 + Math.floor((room - WHEEL.focusPitch) / WHEEL.pitch));

    function layout() {
      const width = root.clientWidth;
      const height = root.clientHeight;
      if (width < 2 || height < 2) return false;
      const phone = store.state.layout === 'phone';
      const inset = phone ? app.insetTop() : DESKTOP_TOP;
      const headBottom = inset + HEADS;
      const cy = Math.round((headBottom + height) / 2);
      const rimX = phone ? 46 : 78;
      const above = cy - headBottom - 4;
      const below = height - cy - (phone ? 4 : 26);
      // a desktop with room right of the list holds the dial of all the names; elsewhere the spine stands at the edge
      let dial = null;
      let column = width - (phone ? EDGE.phone : EDGE.desktop);
      if (!phone) {
        const listEnd = rimX + LIST_WIDTH;
        const room = width - listEnd;
        const dialCy = Math.round((inset + height) / 2);
        const radius = Math.min(DIAL_RADIUS, room / 2 - DIAL_LABEL_REACH, (height - inset) / 2 - DIAL_LABEL_REACH);
        if (radius >= DIAL_MIN) {
          dial = { cx: Math.round(listEnd + room / 2), cy: dialCy, radius: Math.floor(radius) };
          column = listEnd;
        }
      }
      const spineRight = phone ? 0 : SPINE.desktopRight;
      const spine = {
        x: width - spineRight - SPINE.edge,
        top: inset + SPINE.top + SPINE.pad,
        bottom: height - SPINE.bottom - SPINE.pad,
        box: { left: width - spineRight - SPINE.width, top: inset + SPINE.top, width: SPINE.width, height: height - SPINE.bottom - inset - SPINE.top },
      };
      const metrics = phone ? FOCUS.phone : FOCUS.desktop;
      geometry = { width, height, phone, cy, rimX, above, below, before: rowsIn(above), after: rowsIn(below), rim: wheelRim(frc, rimX, cy), column, dial, spine, metrics };
      root.dataset.scrub = dial ? 'dial' : 'spine';
      root.style.setProperty('--inset', `${inset}px`);
      root.style.setProperty('--edge', `${width - column}px`);
      // the scrub's box: the dial with its names, or the strip of the spine
      const box = dial
        ? { left: dial.cx - dial.radius - DIAL_LABEL_REACH, top: dial.cy - dial.radius - DIAL_LABEL_REACH, width: 2 * (dial.radius + DIAL_LABEL_REACH), height: 2 * (dial.radius + DIAL_LABEL_REACH) }
        : spine.box;
      Object.assign(scrub.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
      scrub.setAttribute('aria-orientation', dial ? 'horizontal' : 'vertical');
      const rect = root.getBoundingClientRect();
      // the plate's machining marks are turned on the wheel's centre (as on the LADDER)
      ground.set({ cx: rect.left + geometry.rim.cx, cy: rect.top + cy, r0: WHEEL.radius % 26 });
      fitName();
      return true;
    }

    /** The large name, as large as the room before the column allows (iOS: scaled down to fit). */
    function fitName() {
      if (!tree || !geometry) return;
      const { name } = tree.focus;
      const base = geometry.metrics.nameSize;
      name.style.fontSize = `${base}px`;
      const room = geometry.column - (geometry.rimX + geometry.metrics.textX);
      const natural = name.offsetWidth;
      if (natural > room && natural > 0) name.style.fontSize = `${((base * room) / natural).toFixed(2)}px`;
    }

    // --- placing and painting -----------------------------------------------------
    let showing = new Set();
    let placedFocus = -1;

    /** How visible a row `rows` away from the middle is: fainter with distance, gone at the edge (the LADDER's). */
    function fadeOf(rows, offset) {
      const room = offset < 0 ? geometry.above : geometry.below;
      const edge = Math.min(1, Math.max(0, (room - Math.abs(offset)) / EDGE_FADE));
      return edge * (1 - Math.min(0.62, Math.max(0, Math.abs(rows) - 1) * 0.15));
    }

    function describeScrub() {
      const n = count();
      if (n === 0) return;
      const index = entryIndex(n, Math.round(shown));
      const entry = reading.entries[index];
      scrub.setAttribute('aria-valuemax', String(n));
      scrub.setAttribute('aria-valuenow', String(index + 1));
      scrub.setAttribute('aria-valuetext', `${entry.term} ${entry.shown}`);
    }

    function place() {
      if (!reading || !tree || (!geometry && !layout())) return;
      const g = geometry;
      const n = count();
      const { color, glow } = theme();
      const mode = store.state.mode;
      const nearest = Math.round(shown);
      remembered = nearest;
      const focusIndex = entryIndex(n, nearest);
      const ctx = fitCanvas(canvas, g.width, g.height);
      canvas.style.width = `${g.width}px`;
      canvas.style.height = `${g.height}px`;

      if (focusIndex !== placedFocus) {
        placedFocus = focusIndex;
        if (tree.writeFocus(reading, focusIndex, mode)) fitName();
        describeScrub();
      }

      const focusEntry = reading.entries[focusIndex];
      const at = rimPoint(frc, g.rim, rowOffset(nearest - shown));
      if (focusEntry.closing) {
        // the entry that closes the circle glows red, as visible light does on the LADDER
        const halo = ctx.createRadialGradient(at.x, at.y, 0, at.x, at.y, 120);
        halo.addColorStop(0, withAlpha(color.hAlpha, 0.13));
        halo.addColorStop(1, withAlpha(color.hAlpha, 0));
        ctx.fillStyle = halo;
        ctx.fillRect(at.x - 120, at.y - 120, 240, 240);
      }
      paintRim(ctx, frc, g.rim, Math.max(g.above, g.below) + 50);

      const next = new Set();
      /** @type {{ from: number, to: number, marked: boolean, alpha: number, key: number, place: number }[]} */
      const runs = [];
      const first = Math.ceil(shown - g.before - 1);
      const last = Math.floor(shown + g.after + 1);
      for (let p = first; p <= last; p++) {
        const index = entryIndex(n, p);
        if (next.has(index) || (index === focusIndex && p !== nearest)) continue; // a window longer than the circle
        const entry = reading.entries[index];
        const rows = p - shown;
        const offset = rowOffset(rows);
        const large = p === nearest;
        const fade = large ? 1 : fadeOf(rows, offset);
        const point = rimPoint(frc, g.rim, offset);
        // the rail: one arc per run of entries of one ζ, the closing entry's own
        if (fade > 0) {
          const key = entry.closing ? -1 : entry.group;
          const reach = RAIL_REACH + RAIL_FOCUS * Math.max(0, 1 - Math.abs(rows));
          const alpha = Math.min(1, 2.5 * fade);
          const run = runs[runs.length - 1];
          if (run && run.key === key && run.place === p - 1) Object.assign(run, { to: offset + reach, place: p, alpha: Math.max(run.alpha, alpha) });
          else runs.push({ from: offset - reach, to: offset + reach, marked: entry.closing, alpha, key, place: p });
        }
        const running = index === reading.running;
        if (large) {
          const style = tree.focus.element.style;
          style.transform = `translateY(${(point.y - FOCUS_HEIGHT / 2).toFixed(2)}px)`;
          style.setProperty('--rx', `${point.x.toFixed(2)}px`);
          const ink = entry.closing ? color.hAlpha : color.lumen;
          const cx = point.x + g.metrics.ringX;
          ring(ctx, cx, point.y, g.metrics.ringRadius, { color: ink, width: 1.3, glow: { sigma: glow.sigmaPhone, alpha: glow.arc } });
          if (running) disc(ctx, cx, point.y, 3, { color: color.lumen });
          continue;
        }
        if (fade <= 0) continue;
        const element = tree.rows[index].element;
        next.add(index);
        setHidden(element, false);
        element.style.transform = `translateY(${(point.y - ROW_HEIGHT / 2).toFixed(2)}px)`;
        element.style.setProperty('--rx', `${point.x.toFixed(2)}px`);
        element.style.opacity = fade.toFixed(3);
        disc(ctx, point.x, point.y, MARK, { color: color.void, alpha: fade });
        ring(ctx, point.x, point.y, MARK, { color: entry.closing ? color.hAlpha : color.etch3, width: 0.9, alpha: fade });
        if (running) disc(ctx, point.x, point.y, 2.2, { color: color.lumen, alpha: fade });
      }
      for (const index of showing) if (!next.has(index)) setHidden(tree.rows[index].element, true);
      showing = next;
      paintBandRail(ctx, frc, g.rim, runs);
      if (g.dial) paintNameDial(ctx, frc, { ...g.dial, entries: reading.entries, running: reading.running, shown });
      else paintNameSpine(ctx, { ...g.spine, entries: reading.entries, running: reading.running, shown, before: g.before, after: g.after });
    }

    // --- turning ------------------------------------------------------------------
    let glide = null;
    const stopGlide = () => {
      if (glide) cancelAnimationFrame(glide.frame);
      glide = null;
    };

    /** Let the wheel run to a place and come to rest there (a cut under reduced motion). */
    function glideTo(target, { ms = GLIDE_MS, ease = easeInOut } = {}) {
      stopGlide();
      if (prefersReducedMotion() || Math.abs(shown - target) < 0.01) {
        shown = target;
        place();
        return;
      }
      const from = shown;
      const started = performance.now();
      const step = (now) => {
        const x = Math.min(1, (now - started) / ms);
        shown = from + (target - from) * ease(x);
        place();
        if (x < 1) glide.frame = requestAnimationFrame(step);
        else glide = null;
      };
      glide = { frame: requestAnimationFrame(step), target };
    }

    /** Follow a turn in progress: the wheel stands between entries. */
    function turnTo(value) {
      shown = value;
      place();
    }

    /** Turn by whole entries from where the wheel is going (keys, the shell's Left / Right). */
    function stepBy(delta) {
      if (count() === 0) return;
      glideTo(Math.round(glide ? glide.target : shown) + delta);
    }

    /** A ζ's worth of entries (Page Up / Down): how many the running ζ has, as the core counts them. */
    const page = () => reading?.entries[0]?.siblings ?? 1;

    function onKey(event) {
      if (event.altKey || event.ctrlKey || event.metaKey || count() === 0) return;
      const n = count();
      const steps = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1, PageDown: page(), PageUp: -page() };
      if (event.key in steps) stepBy(steps[event.key]);
      else if (event.key === 'Home') glideTo(nearestPlace(n, 0, Math.round(shown)));
      else if (event.key === 'End') glideTo(nearestPlace(n, n - 1, Math.round(shown)));
      else return;
      event.preventDefault();
      event.stopPropagation();
    }
    wheel.addEventListener('keydown', onKey);
    scrub.addEventListener('keydown', onKey);

    /** The place whose row is under a height of the screen (viewport px), or null outside the window. */
    function placeAt(clientY) {
      if (!geometry) return null;
      const offset = clientY - root.getBoundingClientRect().top - geometry.cy;
      const rows = rowAtOffset(offset);
      if (rows < -geometry.before - 0.5 || rows > geometry.after + 0.5) return null;
      return Math.round(shown + rows);
    }

    let drag = null;
    wheel.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || drag) return;
      stopGlide();
      drag = { id: event.pointerId, x: event.clientX, y: event.clientY, start: shown, moved: false, samples: [{ t: event.timeStamp, y: event.clientY }] };
      capture(wheel, event.pointerId);
      wheel.focus({ preventScroll: true });
      event.preventDefault();
    });
    wheel.addEventListener('pointermove', (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      if (!drag.moved && Math.hypot(event.clientX - drag.x, event.clientY - drag.y) < TAP_SLOP) return;
      drag.moved = true;
      drag.samples.push({ t: event.timeStamp, y: event.clientY });
      if (drag.samples.length > 8) drag.samples.shift();
      // dragging up brings the later entries to the middle
      turnTo(drag.start - (event.clientY - drag.y) / PX_PER_ENTRY);
    });
    const release = (event) => {
      if (!drag || event.pointerId !== drag.id) return;
      const { moved, y, samples } = drag;
      drag = null;
      if (!moved) {
        if (event.type !== 'pointerup') return glideTo(Math.round(shown));
        const target = placeAt(y);
        return glideTo(target ?? Math.round(shown));
      }
      // a flick carries the wheel on to where it would have come to rest
      const recent = samples.filter((sample) => event.timeStamp - sample.t < 100);
      const firstSample = recent[0];
      const lastSample = recent[recent.length - 1];
      const speed = recent.length > 1 && lastSample.t > firstSample.t ? (lastSample.y - firstSample.y) / (lastSample.t - firstSample.t) : 0;
      if (Math.abs(speed) >= FLICK_SPEED && !prefersReducedMotion()) {
        const target = Math.round(shown - (speed * CARRY_MS) / PX_PER_ENTRY);
        glideTo(target, { ms: Math.min(900, GLIDE_MS + 30 * Math.abs(target - shown)), ease: easeOut });
      } else glideTo(Math.round(shown));
    };
    wheel.addEventListener('pointerup', release);
    wheel.addEventListener('pointercancel', release);

    // the spine and the dial: the entry under the pointer (or in its direction from the dial's centre) comes to
    // the middle, on the lap of the circle the wheel is on
    let scrubbing = null;
    function seek(event) {
      const n = count();
      if (!geometry || n === 0) return;
      const rect = root.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const index = geometry.dial ? dialIndexAt({ ...geometry.dial, count: n }, x, y) : spineIndexAt({ ...geometry.spine, count: n }, y);
      turnTo(nearestPlace(n, index, shown));
    }
    scrub.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || scrubbing !== null) return;
      stopGlide();
      scrubbing = event.pointerId;
      capture(scrub, event.pointerId);
      scrub.focus({ preventScroll: true });
      event.preventDefault();
      seek(event);
    });
    scrub.addEventListener('pointermove', (event) => {
      if (event.pointerId === scrubbing) seek(event);
    });
    const endScrub = (event) => {
      if (event.pointerId !== scrubbing) return;
      scrubbing = null;
      glideTo(Math.round(shown));
    };
    scrub.addEventListener('pointerup', endScrub);
    scrub.addEventListener('pointercancel', endScrub);

    let idle = null;
    const onWheel = (event) => {
      if (event.ctrlKey || count() === 0) return; // a pinch on a trackpad: leave it to the browser
      event.preventDefault();
      stopGlide();
      const px = event.deltaMode === 1 ? event.deltaY * 30 : event.deltaY;
      turnTo(shown + px / PX_PER_ENTRY);
      clearTimeout(idle);
      idle = setTimeout(() => {
        idle = null;
        if (!drag && scrubbing === null) glideTo(Math.round(shown));
      }, WHEEL_IDLE_MS);
    };
    root.addEventListener('wheel', onWheel, { passive: false });

    const observer = new ResizeObserver(() => {
      if (!layout()) return;
      place();
    });
    observer.observe(root);

    /** Make the rows once the reading says how many entries there are. */
    function ensureRows() {
      const n = count();
      if (tree && tree.rows.length === n) return;
      tree = buildRows(n);
      showing = new Set();
      placedFocus = -1;
      wheel.replaceChildren(...tree.rows.map((row) => row.element), tree.focus.element);
      fitName();
    }

    let firstPass = true;
    let readFor = '';

    return {
      update(frame, changed) {
        const mode = store.state.mode;
        if (firstPass || changed?.has('layout')) layout();
        // the entries change with the running Helion (and its Nuclide) and with the mode; outside the catalogue
        // they are those of its first or last Nuclide
        const at = frame.inCatalogue ? String(frame.cycle(helionLevel).cycle) : frame.t < cat.first ? 'before' : 'after';
        const key = `${at}|${mode}`;
        let reread = false;
        if (key !== readFor) {
          readFor = key;
          reading = readSequence(frame, mode);
          ensureRows();
          tree.write(reading, mode);
          setWords(title, reading.title);
          setWords(sub, reading.subtitle);
          wheel.setAttribute('aria-label', `${reading.title}: ${reading.entries.length} ${frc.formatUnitName(Unit.HELION, true)}`);
          scrub.setAttribute('aria-label', reading.subtitle);
          const earth = mode === 'earth';
          setHidden(starts, !earth);
          starts.replaceChildren(...(earth ? [h('span', { class: 'sign', 'aria-hidden': 'true', text: EARTH_SIGN }), engraved(WORDS.starts)] : []));
          placedFocus = -1;
          reread = true;
        }
        if (firstPass) shown = remembered ?? reading.running ?? 0;
        if (firstPass || changed !== null || reread) place();
        firstPass = false;
        // nothing here moves with time but the running entry; the shell's stamp carries the Blink
        return { next: frame.inCatalogue ? frame.cycle(blinkLevel).end : null };
      },
      step(delta) {
        stepBy(delta);
        return true;
      },
      unmount() {
        observer.disconnect();
        stopGlide();
        clearTimeout(idle);
        root.remove();
      },
    };
  },
};
