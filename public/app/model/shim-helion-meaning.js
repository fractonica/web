/**
 * shim-helion-meaning.js - TEMPORARY SHIM: what the Helions' names mean, and the name their circle closes on.
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │ THIS FILE IS A SHIM. The names are the core's (frc_format_helion_name,  │
 * │ SPEC 15.7, Adam .. Jesus). Not yet in the core:                         │
 * │   helionMeaning  what a name means in Hebrew ("gift" for Jesse, 34).    │
 * │                  Requested:                                             │
 * │     int frc_format_helion_meaning(uint8_t number, char *buf, size_t size);│
 * │   CLOSING_NAME   the name the circle of names closes on, shown in place │
 * │   CLOSING_MEANING of the last (77, Jesus): "YHWH", "he who is" (the     │
 * │                  owner's choice, 2026-12-04). Requested:                │
 * │     int frc_format_helion_closing(char *buf, size_t size);              │
 * │     int frc_format_helion_closing_meaning(char *buf, size_t size);      │
 * │ When they exist, delete this file and call them.                        │
 * └──────────────────────────────────────────────────────────────────────────┘
 *
 * The list is copied letter for letter from the iOS app's
 * `ShimCoreGaps.helionMeanings` (and the e-paper clock's fui_shim.c): keep
 * the three equal. The usual glosses of the names of Luke 3.23-38; a few
 * (Admin, Arphaxad, Menna, Melea, Maath, Esli) are of uncertain origin and
 * carry the traditional gloss. Pure-safe: no Earth unit in any of them.
 */

/** The meanings, in the order of the core's names (Adam .. Jesus), lower case (shown in engraved caps). */
const MEANINGS = Object.freeze([
  'man, of the ground', 'appointed', 'mortal man', 'possession', 'praise of God', // Adam .. Mahalaleel
  'descent', 'dedicated', 'man of the spear', 'powerful', 'rest', // Jared .. Noah
  'name, renown', 'healer', 'possession', 'sprout', 'from beyond', // Shem .. Eber
  'division', 'friend', 'branch', 'breathing hard', 'wanderer', // Peleg .. Terah
  'father of many', 'he laughs', 'he holds the heel', 'praise', 'breach', // Abraham .. Perez
  'enclosed', 'exalted', 'red', 'my kinsman is noble', 'enchanter', // Hezron .. Nahshon
  'garment', 'in him is strength', 'servant', 'gift', 'beloved', // Sala .. David
  'he gave', 'gift of YHWH', 'numbered', 'fullness', 'God raises up', // Nathan .. Eliakim
  'YHWH is gracious', 'he will add', 'praise', 'he has heard', 'joined', // Jonam .. Levi I
  'gift', 'YHWH is exalted', 'my God is help', 'YHWH is salvation', 'watchful', // Matthat I .. Er
  'God of measure', 'diviner', 'my witness', 'my king', 'my lamp', // Elmadam .. Neri
  'I asked of God', 'seed of Babylon', 'head, prince', 'YHWH has been gracious', 'praised', // Shealtiel .. Joda
  'he will add', 'heard', 'gift of YHWH', 'small', 'brightness', // Josech .. Naggai
  'reserved by YHWH', 'comfort', 'carried', 'gift of YHWH', 'he will add', // Esli .. Joseph II
  'he answers', 'my king', 'joined', 'gift', 'ascent', // Jannai .. Heli
  'he will add', 'YHWH saves', // Joseph III, Jesus
]);

/** The name shown in place of the last of the core's names (the owner's choice), and what it means. */
export const CLOSING_NAME = 'YHWH';
export const CLOSING_MEANING = 'he who is';

/** What the name of Helion `number` (1..77) means; null outside the list. */
export function helionMeaning(number) {
  return Number.isInteger(number) && number >= 1 && number <= MEANINGS.length ? MEANINGS[number - 1] : null;
}

/** The core's name of Helion `number`, or null where the core has none (FRC_ERR_ARG). */
function coreName(frc, number) {
  if (!Number.isInteger(number) || number < 1 || number > 255) return null;
  try {
    return frc.formatHelionName(number);
  } catch {
    return null;
  }
}

/** Whether Helion `number` is the last of the core's names (77, Jesus): the one shown as CLOSING_NAME. */
export function isClosing(frc, number) {
  return coreName(frc, number) !== null && coreName(frc, number + 1) === null;
}

/** The name Helion `number` is shown by: the core's, or CLOSING_NAME for the last; null outside the core's names. */
export function shownName(frc, number) {
  return isClosing(frc, number) ? CLOSING_NAME : coreName(frc, number);
}

/** What the shown name means: "gift" for Jesse, "he who is" for YHWH; null outside the list. */
export function shownMeaning(frc, number) {
  return isClosing(frc, number) ? CLOSING_MEANING : helionMeaning(number);
}
