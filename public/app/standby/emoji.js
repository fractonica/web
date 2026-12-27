/**
 * emoji.js - a random emoji for a story, as the iPhone gives one to each of its own. Drawn from the blocks every
 * system has had pictures for since 2020, one code point each; the clock faces and the calendars are left out (they
 * show an Earth time or date).
 */
const BLOCKS = Object.freeze([
  Object.freeze([0x1f300, 0x1f5ff]),
  Object.freeze([0x1f600, 0x1f64f]),
  Object.freeze([0x1f680, 0x1f6d2]),
  Object.freeze([0x1f90d, 0x1f9ff]),
]);
const EARTHLY = /[\u{1f550}-\u{1f567}\u{1f4c5}\u{1f4c6}]/u;
const PICTURE = /^\p{Emoji_Presentation}$/u;
const MODIFIER = /\p{Emoji_Modifier}/u;

let all = null;
/** Every emoji a story may get. */
export function emojis() {
  all ??= BLOCKS.flatMap(([from, to]) => Array.from({ length: to - from + 1 }, (_, k) => String.fromCodePoint(from + k))).filter(
    (picture) => PICTURE.test(picture) && !MODIFIER.test(picture) && !EARTHLY.test(picture),
  );
  return all;
}

/** @param {() => number} [random] 0 <= x < 1 */
export function randomEmoji(random = Math.random) {
  const list = emojis();
  return list[Math.floor(random() * list.length)];
}
