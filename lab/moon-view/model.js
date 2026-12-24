/**
 * model.js - the Earth seen from a fixed observatory on the Moon: where the
 * Sun, the Moon and the Moon's shadow are at a moment, how the Earth looks
 * from there, and where it hangs in the Moon's sky. No DOM.
 *
 * THE IDEA (the owner, 2026-12-14). The solar year can be read from the Moon.
 * The Moon keeps one face to the Earth, so from a fixed place on its near
 * side the Earth hangs almost still in the sky: it wanders round a small box
 * (the libration, about ±8° by ±7°) and shows phases opposite to the Moon's.
 * At every solar eclipse the observatory sees a Full Earth with the Moon's
 * own shadow on it: the umbra's dark spot when the eclipse is total, the
 * antumbra's lighter ring when it is annular, only the penumbra's soft disc
 * when it is partial. And all year the Earth's axis and its day and night
 * show the season: the light reaches over the north pole in June and over
 * the south pole in December, the Sun stands over the tropic it is heading
 * for, and at the equinoxes the line between day and night runs through
 * both poles.
 *
 * The octal year (SPEC draft, the owner's option A, 2026-12-14) counts the
 * υ rung (depth 20, level 19) in years of 8^15 = 2^45 cycles from the
 * series' FIRST eclipse. A Saros interval holds P(19) / 2^47 = 18.0216...
 * of them, whatever its real length, so the reading of a moment is its
 * position in the catalogue (SPEC 2.2) times that ratio. At the first
 * eclipse the octal year starts with a Full Earth seen from the Moon.
 *
 * THE ASTRONOMY. Small, self-contained and accurate enough to place the
 * Moon's shadow on the Earth to some tens of kilometres:
 *   time    the catalogue's own time scale (SPEC 2.1): Unix seconds are UT
 *           before 1972 (TT minus the NASA ΔT polynomials), UTC from 1972 to
 *           2016 (TT − 32.184 s − TAI−UTC) and TT − 69.184 s from 2017 on.
 *   Sun     Meeus, Astronomical Algorithms, ch. 25 (low accuracy, ~0.01°).
 *   Moon    Meeus ch. 47 (ELP-2000/82 truncated: ~10″ in longitude).
 *   frames  mean equator and equinox of date; nutation is left out of the
 *           Sun, the Moon and the sidereal time alike, so it cancels.
 *   Moon's  Cassini's laws: the lunar equator is 1.54242° from the ecliptic
 *   axis    and its node is the orbit's node; the optical libration is
 *           Meeus ch. 53 (the physical libration, < 0.04°, is left out).
 *   shadow  the cones of the Moon's umbra and penumbra on the line from the
 *           Sun through the Moon, with the Besselian radii of the Moon
 *           (k = 0.2725076 penumbra, 0.272281 umbra) and the Sun 959.63″.
 *
 * WHAT THE OBSERVATORY SEES. The view looks from the site on the Moon to the
 * Earth's centre. Its "up" is lunar north (the Moon's own pole, as a sky
 * chart on the Moon would have it) and, as in every sky view, east is on the
 * left. The Earth is drawn as an orthographic disc of radius 1 (its true
 * angular size is about 1.9°); `project` maps a point of the Earth there.
 */

const RAD = Math.PI / 180;
const sin = (d) => Math.sin(d * RAD);
const cos = (d) => Math.cos(d * RAD);
const atan2d = (y, x) => Math.atan2(y, x) / RAD;
const asind = (x) => Math.asin(Math.max(-1, Math.min(1, x))) / RAD;
export const norm360 = (d) => ((d % 360) + 360) % 360;
export const norm180 = (d) => {
  const x = norm360(d);
  return x > 180 ? x - 360 : x;
};

/* ---- vectors ------------------------------------------------------------- */

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const unit = (a) => scale(a, 1 / len(a));
/** The unit vector of a longitude and latitude, degrees. */
export const vec = (lon, lat) => [cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)];

/* ---- constants ----------------------------------------------------------- */

export const AU = 149597870.7; // km
export const EARTH = Object.freeze({ a: 6378.137, f: 1 / 298.257223563 });
export const MOON_RADIUS = 1737.4; // km, mean
export const K_PENUMBRA = 0.2725076; // the Moon's radius in Earth radii, for the penumbra (Besselian)
export const K_UMBRA = 0.272281; //     and for the umbra (NASA's smaller k: the Moon's valleys)
export const SUN_RADIUS = AU * Math.tan((959.63 / 3600) * RAD); // km
export const LUNAR_INCLINATION = 1.54242; // degrees, the lunar equator to the ecliptic
export const OBLIQUITY_J2000 = 23.4392911;
const SYNODIC_MONTH = 29.530588853; // days
const TROPICAL_YEAR = 365.24219; // days

/** The υ rung (level 19), P(19), and the octal year of 2^45 of its cycles: octal years in one Saros. */
export const P19 = 2536315031250000;
export const OCTAL_PER_SAROS = P19 / 2 ** 47; // 18.021602210538...; both exact in a double
export const OCTAL_DIGITS = 4;

/* ---- time ---------------------------------------------------------------- */

/** TAI − UTC from each Unix instant on (seconds); 10 s from 1972-01-01. */
const LEAP_SECONDS = [
  [78796800, 11], [94694400, 12], [126230400, 13], [157766400, 14], [189302400, 15], [220924800, 16],
  [252460800, 17], [283996800, 18], [315532800, 19], [362793600, 20], [394329600, 21], [425865600, 22],
  [489024000, 23], [567993600, 24], [631152000, 25], [662688000, 26], [709948800, 27], [741484800, 28],
  [773020800, 29], [820454400, 30], [867715200, 31], [915148800, 32], [1136073600, 33], [1230768000, 34],
  [1341100800, 35], [1435708800, 36], [1483228800, 37],
];

/** ΔT = TT − UT1, the NASA polynomials (Espenak and Meeus), seconds, for a decimal year 1500 … 1972. */
export function deltaT(y) {
  if (y < 1600) {
    const u = (y - 1000) / 100;
    return 1574.2 - 556.01 * u + 71.23472 * u ** 2 + 0.319781 * u ** 3 - 0.8503463 * u ** 4 - 0.005050998 * u ** 5 + 0.0083572073 * u ** 6;
  }
  if (y < 1700) {
    const t = y - 1600;
    return 120 - 0.9808 * t - 0.01532 * t ** 2 + t ** 3 / 7129;
  }
  if (y < 1800) {
    const t = y - 1700;
    return 8.83 + 0.1603 * t - 0.0059285 * t ** 2 + 0.00013336 * t ** 3 - t ** 4 / 1174000;
  }
  if (y < 1860) {
    const t = y - 1800;
    return 13.72 - 0.332447 * t + 0.0068612 * t ** 2 + 0.0041116 * t ** 3 - 0.00037436 * t ** 4 + 0.0000121272 * t ** 5 - 0.0000001699 * t ** 6 + 0.000000000875 * t ** 7;
  }
  if (y < 1900) {
    const t = y - 1860;
    return 7.62 + 0.5737 * t - 0.251754 * t ** 2 + 0.01680668 * t ** 3 - 0.0004473624 * t ** 4 + t ** 5 / 233174;
  }
  if (y < 1920) {
    const t = y - 1900;
    return -2.79 + 1.494119 * t - 0.0598939 * t ** 2 + 0.0061966 * t ** 3 - 0.000197 * t ** 4;
  }
  if (y < 1941) {
    const t = y - 1920;
    return 21.2 + 0.84493 * t - 0.0761 * t ** 2 + 0.0020936 * t ** 3;
  }
  if (y < 1961) {
    const t = y - 1950;
    return 29.07 + 0.407 * t - t ** 2 / 233 + t ** 3 / 2547;
  }
  const t = y - 1975;
  return 45.45 + 1.067 * t - t ** 2 / 260 - t ** 3 / 718;
}

/** TT minus the catalogue's Unix seconds at `unix` (SPEC 2.1 and 14): see the top of this file. */
export function ttMinusUnix(unix) {
  if (unix >= 1483228800) return 69.184;
  if (unix >= 63072000) {
    let tai = 10;
    for (const [from, n] of LEAP_SECONDS) if (unix >= from) tai = n;
    return 32.184 + tai;
  }
  return deltaT(1970 + unix / (365.2425 * 86400));
}

/** Julian dates of a Unix instant: UT (for the Earth's turn) and TT (for the Sun and the Moon), and TT centuries since J2000. */
export function julian(unix) {
  const jdUT = unix / 86400 + 2440587.5;
  const jdTT = jdUT + ttMinusUnix(unix) / 86400;
  return { jdUT, jdTT, T: (jdTT - 2451545) / 36525 };
}

/** Greenwich mean sidereal time, degrees (Meeus 12.4), from the UT Julian date. */
export function gmst(jdUT) {
  const T = (jdUT - 2451545) / 36525;
  return norm360(280.46061837 + 360.98564736629 * (jdUT - 2451545) + 0.000387933 * T * T - (T * T * T) / 38710000);
}

/** The mean obliquity of the ecliptic, degrees (Meeus 22.2). */
export function obliquity(T) {
  return OBLIQUITY_J2000 - (46.815 * T + 0.00059 * T * T - 0.001813 * T * T * T) / 3600;
}

/** The nutation in longitude, degrees (Meeus ch. 22, 0.5″): only to compare with ephemerides of the true equinox. */
export function nutationInLongitude(T) {
  const omega = 125.04452 - 1934.136261 * T;
  const L = 280.4665 + 36000.7698 * T;
  const Lm = 218.3165 + 481267.8813 * T;
  return (-17.2 * sin(omega) - 1.32 * sin(2 * L) - 0.23 * sin(2 * Lm) + 0.21 * sin(2 * omega)) / 3600;
}

/* ---- the Sun (Meeus ch. 25) ---------------------------------------------- */

/**
 * The Sun from the Earth's centre: ecliptic longitude of the mean equinox of
 * date with the aberration (the direction its light arrives from), and its
 * distance in km.
 */
export function sun(T) {
  const L0 = 280.46646 + 36000.76983 * T + 0.0003032 * T * T;
  const M = 357.52911 + 35999.05029 * T - 0.0001537 * T * T;
  const e = 0.016708634 - 0.000042037 * T - 0.0000001267 * T * T;
  const C = (1.914602 - 0.004817 * T - 0.000014 * T * T) * sin(M) + (0.019993 - 0.000101 * T) * sin(2 * M) + 0.000289 * sin(3 * M);
  const v = M + C;
  const r = (1.000001018 * (1 - e * e)) / (1 + e * cos(v));
  return { lon: norm360(L0 + C - 0.00569), lat: 0, r: r * AU };
}

/* ---- the Moon (Meeus ch. 47) --------------------------------------------- */

// [D, M, M', F, Σl (1e-6 °), Σr (1e-3 km)]
const MOON_LR = [
  [0, 0, 1, 0, 6288774, -20905355], [2, 0, -1, 0, 1274027, -3699111], [2, 0, 0, 0, 658314, -2955968],
  [0, 0, 2, 0, 213618, -569925], [0, 1, 0, 0, -185116, 48888], [0, 0, 0, 2, -114332, -3149],
  [2, 0, -2, 0, 58793, 246158], [2, -1, -1, 0, 57066, -152138], [2, 0, 1, 0, 53322, -170733],
  [2, -1, 0, 0, 45758, -204586], [0, 1, -1, 0, -40923, -129620], [1, 0, 0, 0, -34720, 108743],
  [0, 1, 1, 0, -30383, 104755], [2, 0, 0, -2, 15327, 10321], [0, 0, 1, 2, -12528, 0],
  [0, 0, 1, -2, 10980, 79661], [4, 0, -1, 0, 10675, -34782], [0, 0, 3, 0, 10034, -23210],
  [4, 0, -2, 0, 8548, -21636], [2, 1, -1, 0, -7888, 24208], [2, 1, 0, 0, -6766, 30824],
  [1, 0, -1, 0, -5163, -8379], [1, 1, 0, 0, 4987, -16675], [2, -1, 1, 0, 4036, -12831],
  [2, 0, 2, 0, 3994, -10445], [4, 0, 0, 0, 3861, -11650], [2, 0, -3, 0, 3665, 14403],
  [0, 1, -2, 0, -2689, -7003], [2, 0, -1, 2, -2602, 0], [2, -1, -2, 0, 2390, 10056],
  [1, 0, 1, 0, -2348, 6322], [2, -2, 0, 0, 2236, -9884], [0, 1, 2, 0, -2120, 5751],
  [0, 2, 0, 0, -2069, 0], [2, -2, -1, 0, 2048, -4950], [2, 0, 1, -2, -1773, 4130],
  [2, 0, 0, 2, -1595, 0], [4, -1, -1, 0, 1215, -3958], [0, 0, 2, 2, -1110, 0],
  [3, 0, -1, 0, -892, 3258], [2, 1, 1, 0, -810, 2616], [4, -1, -2, 0, 759, -1897],
  [0, 2, -1, 0, -713, -2117], [2, 2, -1, 0, -700, 2354], [2, 1, -2, 0, 691, 0],
  [2, -1, 0, -2, 596, 0], [4, 0, 1, 0, 549, -1423], [0, 0, 4, 0, 537, -1117],
  [4, -1, 0, 0, 520, -1571], [1, 0, -2, 0, -487, -1739], [2, 1, 0, -2, -399, 0],
  [0, 0, 2, -2, -381, -4421], [1, 1, 1, 0, 351, 0], [3, 0, -2, 0, -340, 0],
  [4, 0, -3, 0, 330, 0], [2, -1, 2, 0, 327, 0], [0, 2, 1, 0, -323, 1165],
  [1, 1, -1, 0, 299, 0], [2, 0, 3, 0, 294, 0], [2, 0, -1, -2, 0, 8752],
];

// [D, M, M', F, Σb (1e-6 °)]
const MOON_B = [
  [0, 0, 0, 1, 5128122], [0, 0, 1, 1, 280602], [0, 0, 1, -1, 277693], [2, 0, 0, -1, 173237],
  [2, 0, -1, 1, 55413], [2, 0, -1, -1, 46271], [2, 0, 0, 1, 32573], [0, 0, 2, 1, 17198],
  [2, 0, 1, -1, 9266], [0, 0, 2, -1, 8822], [2, -1, 0, -1, 8216], [2, 0, -2, -1, 4324],
  [2, 0, 1, 1, 4200], [2, 1, 0, -1, -3359], [2, -1, -1, 1, 2463], [2, -1, 0, 1, 2211],
  [2, -1, -1, -1, 2065], [0, 1, -1, -1, -1870], [4, 0, -1, -1, 1828], [0, 1, 0, 1, -1794],
  [0, 0, 0, 3, -1749], [0, 1, -1, 1, -1565], [1, 0, 0, 1, -1491], [0, 1, 1, 1, -1475],
  [0, 1, 1, -1, -1410], [0, 1, 0, -1, -1344], [1, 0, 0, -1, -1335], [0, 0, 3, 1, 1107],
  [4, 0, 0, -1, 1021], [4, 0, -1, 1, 833], [0, 0, 1, -3, 777], [4, 0, -2, 1, 671],
  [2, 0, 0, -3, 607], [2, 0, 2, -1, 596], [2, -1, 1, -1, 491], [2, 0, -2, 1, -451],
  [0, 0, 3, -1, 439], [2, 0, 2, 1, 422], [2, 0, -3, -1, 421], [2, 1, -1, 1, -366],
  [2, 1, 0, 1, -351], [4, 0, 0, 1, 331], [2, -1, 1, 1, 315], [2, -2, 0, -1, 302],
  [0, 0, 1, 3, -283], [2, 1, 1, -1, -229], [1, 1, 0, -1, 223], [1, 1, 0, 1, 223],
  [0, 1, -2, -1, -220], [2, 1, -1, -1, -220], [1, 0, 1, 1, -185], [2, -1, -2, -1, 181],
  [0, 1, 2, 1, -177], [4, 0, -2, -1, 176], [4, -1, -1, -1, 166], [1, 0, 1, -1, -164],
  [4, 0, 1, -1, 132], [1, 0, -1, -1, -119], [4, -1, 0, -1, 115], [2, -2, 0, 1, 107],
];

/**
 * The Moon from the Earth's centre: ecliptic longitude and latitude of the
 * mean equinox of date, distance in km, and the arguments the libration needs
 * (F, the argument of latitude, and the mean ascending node).
 */
export function moon(T) {
  const T2 = T * T;
  const T3 = T2 * T;
  const T4 = T3 * T;
  const Lp = 218.3164477 + 481267.88123421 * T - 0.0015786 * T2 + T3 / 538841 - T4 / 65194000;
  const D = 297.8501921 + 445267.1114034 * T - 0.0018819 * T2 + T3 / 545868 - T4 / 113065000;
  const M = 357.5291092 + 35999.0502909 * T - 0.0001536 * T2 + T3 / 24490000;
  const Mp = 134.9633964 + 477198.8675055 * T + 0.0087414 * T2 + T3 / 69699 - T4 / 14712000;
  const F = 93.272095 + 483202.0175233 * T - 0.0036539 * T2 - T3 / 3526000 + T4 / 863310000;
  const A1 = 119.75 + 131.849 * T;
  const A2 = 53.09 + 479264.29 * T;
  const A3 = 313.45 + 481266.484 * T;
  const E = 1 - 0.002516 * T - 0.0000074 * T2;
  const eFactor = (m) => (m === 0 ? 1 : Math.abs(m) === 1 ? E : E * E);
  let sl = 0;
  let sr = 0;
  for (const [d, m, mp, f, cl, cr] of MOON_LR) {
    const arg = d * D + m * M + mp * Mp + f * F;
    const k = eFactor(m);
    sl += cl * k * sin(arg);
    sr += cr * k * cos(arg);
  }
  let sb = 0;
  for (const [d, m, mp, f, cb] of MOON_B) sb += cb * eFactor(m) * sin(d * D + m * M + mp * Mp + f * F);
  sl += 3958 * sin(A1) + 1962 * sin(Lp - F) + 318 * sin(A2);
  sb += -2235 * sin(Lp) + 382 * sin(A3) + 175 * sin(A1 - F) + 175 * sin(A1 + F) + 127 * sin(Lp - Mp) - 115 * sin(Lp + Mp);
  const node = 125.0445479 - 1934.1362891 * T + 0.0020754 * T2 + T3 / 467441 - T4 / 60616000;
  return { lon: norm360(Lp + sl / 1e6), lat: sb / 1e6, r: 385000.56 + sr / 1000, F: norm360(F), node: norm360(node) };
}

/* ---- the observatories ---------------------------------------------------- */

/** Places on the Moon to look from (selenographic, degrees; east positive, towards Mare Crisium). */
export const SITES = Object.freeze({
  medii: Object.freeze({ id: 'medii', name: 'Sinus Medii', lat: 0, lon: 0, note: 'the centre of the near side: the Earth near the zenith' }),
  tranquility: Object.freeze({ id: 'tranquility', name: 'Tranquility Base', lat: 0.674, lon: 23.473, note: 'Apollo 11: the Earth high in the west' }),
  smythii: Object.freeze({ id: 'smythii', name: 'Mare Smythii', lat: -1.3, lon: 87.5, note: 'the east limb: the Earth on the horizon, rising and setting with the libration' }),
  shackleton: Object.freeze({ id: 'shackleton', name: 'Shackleton rim', lat: -89.9, lon: 0, note: 'the south pole: the Earth low in the north, setting when the libration tips it' }),
});
export const DEFAULT_SITE = 'medii';

/** The local frame of a site, in Moon-fixed coordinates (x to 0° 0°, y to 90° E, z to the north pole). */
export function siteFrame(site) {
  const up = vec(site.lon, site.lat);
  const east = [-sin(site.lon), cos(site.lon), 0];
  return { up, east, north: cross(up, east) };
}

/* ---- the scene ------------------------------------------------------------ */

const toEquator = ([x, y, z], eps) => [x, y * cos(eps) - z * sin(eps), y * sin(eps) + z * cos(eps)];
const turnZ = ([x, y, z], deg) => [x * cos(deg) - y * sin(deg), x * sin(deg) + y * cos(deg), z];

/** The rotation that takes a1 to b1 and the plane of (a1, a2) to that of (b1, b2). */
function triad(a1, a2, b1, b2) {
  const A1 = unit(a1);
  const A2 = unit(cross(a1, a2));
  const A3 = cross(A1, A2);
  const B1 = unit(b1);
  const B2 = unit(cross(b1, b2));
  const B3 = cross(B1, B2);
  return (v) => add(add(scale(B1, dot(v, A1)), scale(B2, dot(v, A2))), scale(B3, dot(v, A3)));
}

/** The optical libration (Meeus ch. 53): the Moon-fixed longitude and latitude of the Earth, degrees. */
export function libration(m) {
  const I = LUNAR_INCLINATION;
  const W = m.lon - m.node;
  const A = atan2d(sin(W) * cos(m.lat) * cos(I) - sin(m.lat) * sin(I), cos(W) * cos(m.lat));
  return { l: norm180(A - m.F), b: asind(-sin(W) * cos(m.lat) * sin(I) - sin(m.lat) * cos(I)) };
}

/** The Earth from a site: Moon-fixed unit vector from the site to the Earth's centre, and the distance, km. */
function earthFromSite(m, lib, frame) {
  const fromCentre = scale(vec(lib.l, lib.b), m.r);
  const e = sub(fromCentre, scale(frame.up, MOON_RADIUS));
  const r = len(e);
  return { dir: scale(e, 1 / r), r };
}

/** Where the Earth stands in a site's sky (degrees): altitude, azimuth from north through east, and the libration box's x, y. */
function skyOf(dir, r, frame) {
  return {
    alt: asind(dot(dir, frame.up)),
    az: norm360(atan2d(dot(dir, frame.east), dot(dir, frame.north))),
    l: atan2d(dir[1], dir[0]), // the Earth's Moon-fixed longitude seen from the site (east positive)
    b: asind(dir[2]),
    radius: asind(EARTH.a / r), // its angular radius
  };
}

/** A Moon-fixed vector's place on the libration chart only (fast: no shadow, no view). */
export function skyAt(unix, site) {
  const { T } = julian(unix);
  const m = moon(T);
  const lib = libration(m);
  const frame = siteFrame(site);
  const { dir, r } = earthFromSite(m, lib, frame);
  return skyOf(dir, r, frame);
}

/**
 * Everything the page draws at one moment, seen from `site`.
 * Vectors are in the mean equator and equinox of date, from the Earth's centre.
 */
export function sceneAt(unix, site = SITES[DEFAULT_SITE]) {
  const time = julian(unix);
  const { T } = time;
  const eps = obliquity(T);
  const s = sun(T);
  const m = moon(T);
  const theta = gmst(time.jdUT);
  const sunDir = toEquator(vec(s.lon, 0), eps);
  const moonDir = toEquator(vec(m.lon, m.lat), eps);

  // The Moon's body: its pole, and the rotation from Moon-fixed to the equator of date.
  const lib = libration(m);
  const pole = toEquator(vec(m.node + 90, 90 - LUNAR_INCLINATION), eps);
  const fromMoon = triad([0, 0, 1], vec(lib.l, lib.b), pole, scale(moonDir, -1));
  const frame = siteFrame(site);
  const earth = earthFromSite(m, lib, frame);
  const sky = skyOf(earth.dir, earth.r, frame);

  // The view: from the site to the Earth's centre, lunar north up, east on the left.
  const v = unit(fromMoon(earth.dir));
  const up = unit(sub(pole, scale(v, dot(pole, v))));
  const right = cross(v, up);
  const view = { v, up, right };

  const toEarthFixed = (d) => {
    const g = turnZ(d, -theta);
    return { lat: asind(g[2]), lon: norm180(atan2d(g[1], g[0])) };
  };
  const toward = scale(v, -1); // from the Earth's centre to the site
  return {
    unix,
    T,
    theta,
    sun: { ...s, dir: sunDir, dec: asind(sunDir[2]), at: toEarthFixed(sunDir) },
    moon: { ...m, dir: moonDir },
    libration: lib,
    sky,
    view,
    subObserver: toEarthFixed(toward),
    lit: (1 + dot(sunDir, toward)) / 2, // the share of the Earth's disc in daylight
    waxing: norm360(m.lon - s.lon) > 180, // the Earth's phase grows towards Full Earth at new Moon
    pole: projectVector(view, [0, 0, 1]),
    sunOnDisc: projectVector(view, sunDir),
    shadow: shadowOf(m, s, moonDir, sunDir, view, theta),
  };
}

/** A vector of the equator of date on the view: x right, y up, z towards the observer (z > 0: on the near side). */
export function projectVector(view, d) {
  return { x: dot(d, view.right), y: dot(d, view.up), z: -dot(d, view.v) };
}

/** A point of the Earth (longitude east, latitude, degrees) on the view, at the scene's moment. */
export function project(scene, lon, lat) {
  return projectVector(scene.view, turnZ(vec(lon, lat), scene.theta));
}

/**
 * The point of the Earth under a point of the disc (x right, y up, radius 1),
 * on its near side: { lat, lon } (degrees), or null off the disc. The inverse
 * of `project`, which takes the Earth as a sphere.
 */
export function unproject(scene, x, y) {
  const r2 = x * x + y * y;
  if (r2 > 1) return null;
  const { right, up, v } = scene.view;
  const z = Math.sqrt(1 - r2);
  const d = [0, 1, 2].map((i) => x * right[i] + y * up[i] - z * v[i]);
  const g = turnZ(d, -scene.theta);
  return { lat: asind(Math.max(-1, Math.min(1, g[2]))), lon: norm180(atan2d(g[1], g[0])) };
}

/**
 * The Moon's shadow on the Earth, or null. The view looks nearly along the
 * shadow's axis, so its cones cut the disc in circles: centre (x, y) and
 * radii in Earth radii. `kind` is 'total' (umbra on the ground), 'annular'
 * (antumbra) or 'partial' (the axis misses the Earth); `ground` is the
 * central point (geodetic) when the axis meets the Earth. `greatest` is the
 * point of greatest eclipse at this moment: the central point, or for a
 * partial eclipse the ground under the axis's nearest approach (geocentric,
 * within a few tenths of a degree of the usual limb point).
 */
function shadowOf(m, s, moonDir, sunDir, view, theta) {
  const M = scale(moonDir, m.r);
  const S = scale(sunDir, s.r);
  const sm = sub(M, S);
  const dist = len(sm);
  const d = scale(sm, 1 / dist);
  const sinF1 = (SUN_RADIUS + K_PENUMBRA * EARTH.a) / dist;
  const sinF2 = (SUN_RADIUS - K_UMBRA * EARTH.a) / dist;
  const tanF1 = sinF1 / Math.sqrt(1 - sinF1 * sinF1);
  const tanF2 = sinF2 / Math.sqrt(1 - sinF2 * sinF2);
  const t0 = -dot(M, d);
  if (t0 <= 0) return null; // the Moon is not between the Sun and the Earth
  const P0 = add(M, scale(d, t0));
  const penumbra = (K_PENUMBRA * EARTH.a) / Math.sqrt(1 - sinF1 * sinF1) + t0 * tanF1;
  const gamma = len(P0) / EARTH.a;
  if (gamma > 1 + penumbra / EARTH.a) return null;
  const centre = projectVector(view, scale(P0, 1 / EARTH.a));
  // The axis and the ellipsoid: stretch z so that the Earth is a sphere of radius a.
  const q = 1 / (1 - EARTH.f);
  const Mq = [M[0], M[1], M[2] * q];
  const dq = [d[0], d[1], d[2] * q];
  const A = dot(dq, dq);
  const B = 2 * dot(Mq, dq);
  const C = dot(Mq, Mq) - EARTH.a * EARTH.a;
  const disc = B * B - 4 * A * C;
  const umbraAt = (t) => (K_UMBRA * EARTH.a) / Math.sqrt(1 - sinF2 * sinF2) - t * tanF2; // > 0 umbra, < 0 antumbra
  let kind = 'partial';
  let ground = null;
  let umbra = umbraAt(t0);
  const p0 = turnZ(P0, -theta);
  let greatest = { lat: atan2d(p0[2], Math.hypot(p0[0], p0[1])), lon: norm180(atan2d(p0[1], p0[0])) };
  if (disc >= 0) {
    const t = (-B - Math.sqrt(disc)) / (2 * A);
    const X = add(M, scale(d, t));
    umbra = umbraAt(t);
    kind = umbra > 0 ? 'total' : 'annular';
    const g = turnZ(X, -theta);
    const lat = atan2d(g[2], (1 - EARTH.f) ** 2 * Math.hypot(g[0], g[1]));
    ground = { lat, lon: norm180(atan2d(g[1], g[0])), ...projectVector(view, scale(X, 1 / EARTH.a)) };
    greatest = { lat: ground.lat, lon: ground.lon };
  }
  return {
    kind,
    gamma,
    x: centre.x,
    y: centre.y,
    penumbra: penumbra / EARTH.a,
    umbra: Math.abs(umbra) / EARTH.a, // the umbra's or the antumbra's radius on the ground (or at the plane, partial)
    ground,
    greatest,
  };
}

/* ---- the Earth's day and night on the view --------------------------------- */

/**
 * The night side of the disc (points on the view, radius 1): `outline`, the
 * visible half of the terminator and then the limb round the far side, and
 * `terminator`, that half alone. Both empty at an exact Full Earth; at New
 * Earth the outline is the whole limb.
 */
export function night(scene, steps = 48) {
  const outline = nightOutline(scene, steps);
  const flat = Math.hypot(scene.sunOnDisc.x, scene.sunOnDisc.y) >= 1e-9;
  return { outline, terminator: flat ? outline.slice(0, steps + 1) : [] };
}

function nightOutline(scene, steps) {
  const s = scene.sunOnDisc; // the Sun's direction on the view (x, y, z)
  const flat = Math.hypot(s.x, s.y);
  const limb = (from, to) => {
    const out = [];
    for (let k = 0; k <= steps; k += 1) {
      const a = from + ((to - from) * k) / steps;
      out.push({ x: Math.cos(a), y: Math.sin(a) });
    }
    return out;
  };
  if (flat < 1e-9) return s.z > 0 ? [] : limb(0, 2 * Math.PI);
  // b: in the view's plane, square to the Sun's direction; a: square to both, on the near side.
  const b = { x: -s.y / flat, y: s.x / flat, z: 0 };
  let a = { x: b.y * s.z - 0 * s.y, y: 0 * s.x - b.x * s.z, z: b.x * s.y - b.y * s.x };
  if (a.z < 0) a = { x: -a.x, y: -a.y, z: -a.z };
  const out = [];
  for (let k = 0; k <= steps; k += 1) {
    const th = -Math.PI / 2 + (Math.PI * k) / steps;
    out.push({ x: a.x * Math.cos(th) + b.x * Math.sin(th), y: a.y * Math.cos(th) + b.y * Math.sin(th) });
  }
  // From +b back to −b round the side away from the Sun.
  const from = Math.atan2(b.y, b.x);
  const away = Math.atan2(-s.y, -s.x);
  const turn = norm360(((away - from) / RAD)) < 180 ? Math.PI : -Math.PI;
  return out.concat(limb(from, from + turn).slice(1));
}

/**
 * A ring of the Earth (a line of longitude-latitude points, closed or not) on
 * the view, cut where it goes behind the Earth: a list of visible runs.
 */
export function visibleRuns(scene, points, { closed = false, step = 2 } = {}) {
  const dense = densify(points, closed, step);
  const runs = [];
  let run = [];
  for (const [lon, lat] of dense) {
    const p = project(scene, lon, lat);
    if (p.z > 0) run.push(p);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  if (closed && runs.length > 1 && project(scene, ...dense[0]).z > 0 && project(scene, ...dense.at(-1)).z > 0) {
    runs[0] = runs.pop().concat(runs[0]); // the ring was cut at its start, not behind
  }
  return runs;
}

/**
 * A land outline on the view, its hidden part laid on the limb (an
 * orthographic map's usual cut: the filled shape then follows the limb).
 * Null when no point of it is on the near side.
 */
export function landOutline(scene, points, step = 2) {
  const dense = densify(points, true, step);
  let seen = false;
  const out = dense.map(([lon, lat]) => {
    const p = project(scene, lon, lat);
    if (p.z > 0) {
      seen = true;
      return p;
    }
    const r = Math.hypot(p.x, p.y) || 1;
    return { x: p.x / r, y: p.y / r, z: 0 };
  });
  return seen ? out : null;
}

/** Points along the great circles between neighbours, no more than `step` degrees apart. */
function densify(points, closed, step) {
  const out = [];
  const n = points.length;
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i += 1) {
    const p = points[i];
    const q = points[(i + 1) % n];
    const u = vec(p[0], p[1]);
    const w = vec(q[0], q[1]);
    const angle = Math.acos(Math.max(-1, Math.min(1, dot(u, w)))) / RAD;
    const k = Math.max(1, Math.ceil(angle / step));
    for (let j = 0; j < k; j += 1) {
      const t = j / k;
      const g = unit(add(scale(u, 1 - t), scale(w, t)));
      out.push([atan2d(g[1], g[0]), asind(g[2])]);
    }
  }
  if (!closed) out.push(points[n - 1]);
  return out;
}

/** A circle of latitude as a list of points (for the equator, the tropics and the polar circles). */
export function parallel(lat, step = 3) {
  const out = [];
  for (let lon = -180; lon < 180; lon += step) out.push([lon, lat]);
  return out;
}

/* ---- the libration box ----------------------------------------------------- */

/** The range the Earth moves round in a site's sky: the extremes of l and b over 18.6 years round `unix`. */
export function librationRange(unix, site, { years = 18.61, stepDays = 0.25 } = {}) {
  const span = years * TROPICAL_YEAR * 86400;
  let lMin = Infinity;
  let lMax = -Infinity;
  let bMin = Infinity;
  let bMax = -Infinity;
  for (let t = unix - span / 2; t <= unix + span / 2; t += stepDays * 86400) {
    const { l, b } = skyAt(t, site);
    lMin = Math.min(lMin, l);
    lMax = Math.max(lMax, l);
    bMin = Math.min(bMin, b);
    bMax = Math.max(bMax, b);
  }
  return { lMin, lMax, bMin, bMax };
}

/* ---- the fixed frame: where the Earth is, in cells it fits in ----------------------- */

/**
 * THE FRAME (2026-12-15). Over the whole life of Saros 141 (1613-2857) the
 * optical libration, the Earth's direction seen from the Moon's centre in
 * the Moon's own frame, stays within l -8.117 ... +8.131 and b -6.847 ...
 * +6.847 degrees, and the Earth is at most 2.051 degrees across (2.061 seen
 * from the surface under it), at perigee. A square of +-8.25 degrees cut
 * into 8 x 8 cells of 2.0625 degrees holds every place it goes, and each cell
 * holds the whole Earth. Cells are read as on the chart (lunar north up, the
 * Moon's east on the left): column 0 ... 7 from east to west, row 0 ... 7
 * from north to south, and the cell's number is 8 row + column, two octal
 * digits. The frame is the Moon's, not a site's: an observatory sees the
 * Earth up to 0.26 degrees aside (its parallax), which matters only at the
 * horizon.
 */
export const FRAME_HALF = 8.25;
export const FRAME_CELLS = 8;
export const FRAME_CELL = (2 * FRAME_HALF) / FRAME_CELLS;

/** The cell of the frame a libration (l, b) is in: column, row, number (0 ... 63, octal "rc") and the place inside it (0 ... 1, from its top left). */
export function cellOf(l, b) {
  const x = (FRAME_HALF - l) / FRAME_CELL;
  const y = (FRAME_HALF - b) / FRAME_CELL;
  const col = Math.min(FRAME_CELLS - 1, Math.max(0, Math.floor(x)));
  const row = Math.min(FRAME_CELLS - 1, Math.max(0, Math.floor(y)));
  return { col, row, number: row * FRAME_CELLS + col, text: `${row}${col}`, u: x - col, v: y - row };
}

/** The optical libration at `unix` (the Earth's place in the frame), degrees. */
export function librationAt(unix) {
  return libration(moon(julian(unix).T));
}

/** The libration from `from` to `to`, both ends included, at most `stepHours` apart: [{ t, l, b }]. */
export function librationTrail(from, to, stepHours = 1) {
  const n = Math.max(1, Math.ceil((to - from) / (stepHours * 3600)));
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = from + ((to - from) * k) / n;
    return { t, ...librationAt(t) };
  });
}

/** The Earth's path on the libration chart from `from` to `to`, both ends included, at most `stepHours` apart. */
export function skyTrail(from, to, site, stepHours = 3) {
  const n = Math.max(1, Math.ceil((to - from) / (stepHours * 3600)));
  return Array.from({ length: n + 1 }, (_, k) => {
    const t = from + ((to - from) * k) / n;
    return { t, ...skyAt(t, site) };
  });
}

/**
 * The site's horizon on the libration chart, as runs of (l, b) inside the box
 * widened by `margin` degrees: the great circle square to the site's zenith.
 * The chart's directions are seen from the site, so the Earth's centre is up
 * exactly when it is on the zenith's side of this line (`aboveHorizon`).
 */
export function horizonOnChart(site, box, { margin = 2, step = 0.05 } = {}) {
  const { east, north } = siteFrame(site);
  const inside = ({ l, b }) => l >= box.lMin - margin && l <= box.lMax + margin && b >= box.bMin - margin && b <= box.bMax + margin;
  const runs = [];
  let run = [];
  for (let th = 0; th <= 360; th += step) {
    const h = add(scale(east, cos(th)), scale(north, sin(th)));
    const p = { l: atan2d(h[1], h[0]), b: asind(h[2]) };
    if (inside(p)) run.push(p);
    else if (run.length) {
      runs.push(run);
      run = [];
    }
  }
  if (run.length) runs.push(run);
  return runs.filter((r) => r.length > 1);
}

/** Whether the direction (l, b) of the libration chart is above a site's horizon. */
export function aboveHorizon(site, l, b) {
  return dot(vec(l, b), siteFrame(site).up) > 0;
}

/* ---- the octal year --------------------------------------------------------- */

/** The catalogue position (SPEC 2.2) of `unix`, in Saros since the first eclipse, or null outside the catalogue. */
export function positionOf(unix, instants) {
  const n = instants.length - 1;
  if (!(unix >= instants[0] && unix <= instants[n])) return null;
  let lo = 0;
  let hi = n - 1;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (instants[mid] <= unix) lo = mid;
    else hi = mid - 1;
  }
  return lo + (unix - instants[lo]) / (instants[lo + 1] - instants[lo]);
}

/** The moment at a catalogue position, or null. */
export function timeOfPosition(position, instants) {
  const n = instants.length - 1;
  if (!(position >= 0 && position <= n)) return null;
  const k = Math.min(n - 1, Math.floor(position));
  return instants[k] + (position - k) * (instants[k + 1] - instants[k]);
}

/**
 * The octal year at `unix`, counted from the series' first eclipse: its
 * number (0 for the first), phase 0 … 1, the octant (0 … 7) and the reading
 * as octal digits, most significant first.
 */
export function octalOf(unix, instants, digits = OCTAL_DIGITS) {
  const position = positionOf(unix, instants);
  if (position === null) return null;
  const years = position * OCTAL_PER_SAROS;
  const year = Math.floor(years);
  const phase = years - year;
  const step = Math.floor(phase * 8 ** digits);
  const reading = Array.from({ length: digits }, (_, j) => Math.floor(step / 8 ** (digits - 1 - j)) % 8);
  return { year, phase, octant: reading[0], reading, text: reading.join('') };
}

/** The moment of octal year `years` (a number: year + phase), or null outside the catalogue. */
export function timeOfOctal(years, instants) {
  return timeOfPosition(years / OCTAL_PER_SAROS, instants);
}

/* ---- Deltas, Nuclides, Helions ----------------------------------------------------- */

/** The level-L cycle is 4/P(L) Saros (SPEC 3): a Delta (level 3, P 125) 210.7 days, a Nuclide (level 4, P 1625) 16.21 days. */
export const DELTAS_PER_SAROS = 125 / 4;
export const NUCLIDES_PER_SAROS = 1625 / 4;
export const NUCLIDES_PER_DELTA = 13;
/** Helions in a Nuclide: 7 ζ of 11 η (SPEC 15). */
export const HELIONS_PER_NUCLIDE = 77;
export const HELIONS_PER_ZETA = 11;

/**
 * The cycle of `perSaros` cycles a Saros running at `unix`, counted as the
 * core counts them, from the series' first eclipse: its index (0 for the
 * first), the moments it starts and ends (cut at the catalogue's last
 * eclipse: `clipped`) and the phase 0 … 1 through it; null outside the
 * catalogue.
 */
export function cycleOf(unix, instants, perSaros) {
  const position = positionOf(unix, instants);
  if (position === null) return null;
  const count = position * perSaros;
  const index = Math.floor(count);
  const end = timeOfPosition((index + 1) / perSaros, instants);
  return { index, start: timeOfPosition(index / perSaros, instants), end: end ?? instants.at(-1), clipped: end === null, phase: count - index };
}

/** The Delta running at `unix` (see `cycleOf`). */
export function deltaOf(unix, instants) {
  return cycleOf(unix, instants, DELTAS_PER_SAROS);
}

/**
 * The Nuclide running at `unix` (see `cycleOf`), with its ordinal in its
 * Delta (ε#1 … ε#13, SPEC 15.3), its Delta's index and the number of the
 * Helion running (1η … 77η).
 */
export function nuclideOf(unix, instants) {
  const c = cycleOf(unix, instants, NUCLIDES_PER_SAROS);
  if (!c) return null;
  return {
    ...c,
    ordinal: (c.index % NUCLIDES_PER_DELTA) + 1,
    delta: Math.floor(c.index / NUCLIDES_PER_DELTA),
    helion: Math.min(HELIONS_PER_NUCLIDE, Math.floor(c.phase * HELIONS_PER_NUCLIDE) + 1),
  };
}

/**
 * Where the Helions of Nuclide `index` start: 78 moments from its start to
 * its end, each with its number (1 … 77, SPEC 15.3; the end is the next
 * Nuclide's 1η) and whether it starts a ζ (every 11th). Stops at the
 * catalogue's last eclipse.
 */
export function nuclideHelions(index, instants) {
  const perSaros = NUCLIDES_PER_SAROS * HELIONS_PER_NUCLIDE;
  const out = [];
  for (let h = 0; h <= HELIONS_PER_NUCLIDE; h += 1) {
    const t = timeOfPosition((index * HELIONS_PER_NUCLIDE + h) / perSaros, instants);
    if (t === null) break;
    const number = (h % HELIONS_PER_NUCLIDE) + 1;
    out.push({ t, number, zeta: (number - 1) % HELIONS_PER_ZETA === 0 });
  }
  return out;
}

/** The quarters of the glyph's wave (SPEC 6.2 names): where they start in the octal year. */
export const QUARTERS = Object.freeze([
  Object.freeze({ phase: 0, name: 'start', value: '0' }),
  Object.freeze({ phase: 0.25, name: 'peak', value: '2' }),
  Object.freeze({ phase: 0.5, name: 'node', value: '0•' }),
  Object.freeze({ phase: 0.75, name: 'valley', value: '−2' }),
]);

/* ---- searching ---------------------------------------------------------------- */

/** The Sun's ecliptic longitude at `unix`, degrees. */
export const sunLongitudeAt = (unix) => sun(julian(unix).T).lon;

/** The first moment at or after `unix` when the Sun reaches ecliptic longitude `target` (0 March equinox, 90 June solstice …). */
export function nextSolarLongitude(unix, target) {
  let t = unix + (norm360(target - sunLongitudeAt(unix)) / 360) * TROPICAL_YEAR * 86400;
  for (let k = 0; k < 6; k += 1) t += (norm180(target - sunLongitudeAt(t)) / 360) * TROPICAL_YEAR * 86400;
  return t;
}

/** The Moon's elongation from the Sun (0 at new Moon, which is Full Earth), degrees. */
export function elongationAt(unix) {
  const { T } = julian(unix);
  return norm360(moon(T).lon - sun(T).lon);
}

/**
 * The next (dir +1) or previous (dir −1) moment, strictly after or before
 * `unix`, when the elongation is `target`: 0 for Full Earth (new Moon), 180
 * for New Earth (full Moon).
 */
export function nextElongation(unix, target, dir = 1) {
  const rate = 360 / (SYNODIC_MONTH * 86400);
  const e = elongationAt(unix);
  const gap = dir > 0 ? norm360(target - e) : -norm360(e - target);
  let t = unix + (Math.abs(gap) < 1e-3 ? dir * 360 : gap) / rate;
  for (let k = 0; k < 8; k += 1) t += norm180(target - elongationAt(t)) / rate;
  return t;
}
