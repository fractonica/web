/**
 * shim-day-phase.js - TEMPORARY SHIM: where in the local civil day an instant falls, as a state of the 48-state
 * quinary glyph (the CALENDAR's yellow glyph at the start of every Tetrad).
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │ THIS FILE IS A SHIM. The core gives an instant's civil fields in a zone │
 * │ (frc_civil_from_time) and counts the quinary glyph's states of a        │
 * │ cycle's phase (requested as frc_glyph5_at, model/shim-quinary-glyph.js),│
 * │ but no core function says how far through its civil day an instant is. │
 * │ Requested:                                                              │
 * │   frc_status_t frc_civil_day_phase(const frc_civil_t *civil,            │
 * │       frc_frac_t *out);  // (h·3600 + m·60 + s + µs/1e6) / 86 400       │
 * │   and the glyph state of a bare phase (frc_glyph5_of_phase).            │
 * │ When they exist, delete this file and call them.                        │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * THE COUNT (the owner, 2026-12-09): the civil day of the browser's zone is cut into 48 equal states, half an
 * hour each, read off the clock face: 00:00 is state 0, 00:30 state 1, 12:00 state 24, 23:59 state 47. A day
 * the zone's clock is set back or on (23 or 25 hours) is read off the clock all the same: the state is the clock
 * reading's, not the time elapsed since midnight. The state is a phase of the day, so it is drawn with the
 * glyph's dot on the falling branch, like every phase glyph (shim-quinary-glyph.js quinaryOutline).
 *
 * Earth arithmetic, not the clock's: no Fractonica quantity is touched. The state depends on the zone, so it is
 * the same in PURE and EARTH mode (PURE writes no clock time beside it).
 */
import { QUINARY_STATES } from './shim-quinary-glyph.js';

/** Seconds in a civil day as the clock face counts it. */
const DAY_SECONDS = 24 * 60 * 60;

/**
 * The 48-state glyph of the civil day at `t`, in the browser's zone.
 * @param {import('../../lib/fractonica.js').Fractonica} frc
 * @param {bigint} t an instant
 * @returns {number} 0..47
 */
export function dayPhaseState(frc, t) {
  const civil = frc.civilFromTime(t, frc.utcOffsetSeconds(t));
  const seconds = civil.hour * 3600 + civil.minute * 60 + civil.second;
  return Math.floor((seconds * QUINARY_STATES) / DAY_SECONDS);
}
