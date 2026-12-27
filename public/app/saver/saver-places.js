/**
 * saver-places.js - what the screen saver shows and where, one showing after another: pure, no DOM.
 *
 * Nothing is drawn at random: a picture can be made again. The places are the iPhone's (ios App/Standby/
 * SaverModel.swift): seven, against six variants, so that every variant comes to every place in its turn and no
 * pixel is lit all the time.
 */

/**
 * The variants, in their order (the note standby.md S1). The iPhone's fourth is the Nuclide's flower, which this
 * site has no drawing of; the Helion's wave stands in its place.
 */
export const VARIANTS = Object.freeze(['ring', 'reading', 'earths', 'wave', 'sky', 'glyphs']);

/** How many Flavons a variant stands, its fades among them. */
export const SHOWN_FLAVONS = 2n;

/** x, y: where in the room the display leaves it, -1 left or top, 1 right or bottom; scale: of the largest that fits. */
export const PLACES = Object.freeze(
  [
    [0, -0.5, 0.94],
    [0.7, 0.4, 0.8],
    [-0.8, -0.9, 0.86],
    [0.3, 0.9, 0.9],
    [-0.5, 0.2, 0.78],
    [0.9, -0.2, 0.84],
    [-0.2, 0.7, 0.88],
  ].map(([x, y, scale]) => Object.freeze({ x, y, scale })),
);

/** The showing numbered `index` (0, 1, 2 ... without end): which variant, at which place. */
export function showing(index) {
  return { variant: VARIANTS[index % VARIANTS.length], place: PLACES[index % PLACES.length] };
}

/**
 * Where a drawing of `size` (at its largest) stands in `room` at a place: never beyond the room's edges.
 * @param {{ x: number, y: number, width: number, height: number }} room
 * @param {{ width: number, height: number }} size what it takes at scale 1, no larger than the room
 * @param {{ x: number, y: number, scale: number }} place
 */
export function boxAt(room, size, place) {
  const width = Math.min(room.width, size.width * place.scale);
  const height = Math.min(room.height, size.height * place.scale);
  return {
    x: room.x + ((room.width - width) * (place.x + 1)) / 2,
    y: room.y + ((room.height - height) * (place.y + 1)) / 2,
    width,
    height,
  };
}
