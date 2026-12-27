/**
 * shim-octant-period.js - TEMPORARY SHIM: when an Octant's reading reaches a value (SPEC 18).
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │ THIS FILE IS A SHIM. The core reads an Octant at an instant             │
 * │ (frc_octant_at) and gives each Octant's start (frc_octant_by_index),    │
 * │ but no function gives the instant its value reaches a given reading:    │
 * │ the start of the 64 periods of its first two digits, for the DIARY's    │
 * │ Octant map (the owner, 2026-12-15). Requested:                          │
 * │   frc_status_t frc_octant_time(const frc_catalogue_t *, uint32_t index, │
 * │       uint64_t value, frc_time_t *out);                                 │
 * │       // the first microsecond of υ cycle index · 2^45 + value (18.1)   │
 * │ When it exists, delete this file and call it.                           │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * Meanwhile the υ cycle is the core's own: fractonica.h says index << 45 | value is the υ cycle index of
 * frc_cycle_at at that instant, so the instant is the start of that cycle (`cat.cycleByIndex` on
 * FRC_OCTANT_LEVEL), rounded up to the microsecond as every instant of SPEC 3. A value is built from its octal
 * digits as SPEC 18.2 reads them (digit k is bits 3 (15 − k) .. 3 (15 − k) + 2). Pure-safe: no Earth unit here.
 */

/** The value whose first octal digits are `prefix` (most significant first, each 0..7) and the rest 0. */
export function octantValue(frc, prefix) {
  const digits = BigInt(frc.constants.OCTANT_DIGITS);
  let value = 0n;
  prefix.forEach((digit, k) => {
    if (!Number.isInteger(digit) || digit < 0 || digit > 7) throw new RangeError(`an octal digit is 0..7, not ${digit}`);
    value |= BigInt(digit) << (3n * (digits - 1n - BigInt(k)));
  });
  return value;
}

/** The instant Octant `index` (0 begins at the series' first eclipse) reaches `value` (a BigInt below 2^45). */
export function octantTime(frc, cat, index, value) {
  const bits = BigInt(frc.constants.OCTANT_BITS);
  return cat.cycleByIndex(frc.constants.OCTANT_LEVEL, (BigInt(index) << bits) | value).start;
}

/**
 * The periods of Octant `index` by its first `digits` octal digits (8^digits of them; 64 for two), in order:
 * { digits: [d1, d2, ...], start, end }. The last one ends where the next Octant begins (null past the catalogue).
 */
export function octantPeriods(frc, cat, index, digits = 2) {
  const count = 8 ** digits;
  const starts = [];
  for (let k = 0; k < count; k += 1) {
    const prefix = Array.from({ length: digits }, (_, j) => Math.floor(k / 8 ** (digits - 1 - j)) % 8);
    let start = null;
    try {
      start = octantTime(frc, cat, index, octantValue(frc, prefix));
    } catch {
      start = null;
    }
    starts.push({ digits: prefix, start });
  }
  let next = null;
  try {
    next = cat.octantByIndex(index + 1).start;
  } catch {
    next = null;
  }
  return starts.map((period, k) => Object.freeze({ digits: Object.freeze(period.digits), start: period.start, end: k + 1 < count ? starts[k + 1].start : next }));
}

/** The bits below the first `digits` octal digits of a value. */
const bitsBelow = (frc, digits) => 3n * BigInt(frc.constants.OCTANT_DIGITS - digits);

/** An Octant's value or slip cut to its first `digits` octal digits, as the iPhone's NOW reads it: "144 520". */
export function octantFigure(frc, value, digits) {
  return frc.formatOctal(value >> bitsBelow(frc, digits), digits, true);
}

/**
 * When the first `digits` octal digits of the running Octant's value next change: the instant it reaches the next
 * prefix, its end at the latest; null past the catalogue.
 * @param {{ index: number, value: bigint, end: bigint | null }} octant cat.octantAt(t)
 */
export function octantNextChange(frc, cat, octant, digits) {
  const below = bitsBelow(frc, digits);
  const value = ((octant.value >> below) + 1n) << below;
  if (value >> BigInt(frc.constants.OCTANT_BITS) !== 0n) return octant.end;
  try {
    return octantTime(frc, cat, octant.index, value);
  } catch {
    return null;
  }
}
