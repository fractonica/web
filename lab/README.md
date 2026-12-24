# web/lab

Prototypes to look at and change before a design goes into the app. Nothing
here is part of the site: `public/` is the site, and the app's rules (no
Fractonica arithmetic in JavaScript, no colour outside the token table) are
held there by its tests. A prototype may count and draw for itself; it borrows
the app's token table so that it looks like the app.

To open one, serve the repository's folder (not `public/`) and go to its page:

```
node tools/serve.mjs --port 8142 --root .
# http://127.0.0.1:8142/lab/nuclide-phase/
```

## nuclide-phase

The Nuclide phase diagram (2026-12-07): a figure of 13 stops that shows
13, 7, 11 and 9 × 4 at once. `model.js` is the counting and the geometry, with
the design written out at its top; `main.js` draws it and has the controls;
`../test/lab-nuclide-phase.test.js` holds the model (the counts go round as
designed, the regions of a fan make up the figure, and the 36 bins of every
region have equal areas, on every face).

The page runs a demo count (play, scrub, step) or, with Live, the real clock
from the core. The address keeps the view: `?c=994&play=0&face=round`.

It has two faces (the Face control, `face` in the address):

- `flower` (the default; the owner's fifth to seventh rounds, the seventh
  accepted on 2026-12-07: "lets keep it this way"): a flower whose
  every line is an arc of a circle. The rim is a circle and its 13 points are
  the 13 stops, the anchor one of them. A rib runs from the anchor to every
  other point, on the circle that crosses the rim at right angles, so the 12
  ribs leave the anchor as one stem; a petal stands on every step of the rim
  but the two beside the anchor, again on the circle square to it. Two
  neighbouring ribs have a cell between them, with its petal: the 11 regions.
  Beside the anchor the first and the last rib are the flower's outline (no
  rim is drawn there), so the flower is notched on either side of the anchor
  and the anchor is the tip between the notches. The light's front inside the
  rim is a circle that touches the rim at the anchor, growing until it is the
  rim; in the petal it is a circle through the petal's two ends, swelling to
  the petal's outline.
- `round`: the circle of the second round. The regions run out to the rim, a
  region fills from the anchor outward (`style=across`: ray to ray).

On both faces a region fills from the anchor outward and clears from its far
end (the petal) back to the anchor; the regions are taken in the same order
either way.

The 13 stops are numbered with upright two-stroke balanced quinary glyphs,
0 to 12, bare (the owner, 2026-12-08; `numbers=0` hides them), in place of
the figures they had.

The phase glyph (the owner, 2026-12-07) stands beside the reading: a
two-stroke balanced quinary glyph with the derivative (`../quinary-glyphs`,
48 states) showing the phase of the period picked in the reading (click a row:
ε 13, ζ 7, η 11, θ 9 or ι 4; `period` in the address, 13 by default). The
phase is how far the count has got through the round of that period it is in
(for ζ, through the Nuclide), remapped to the 48 states: a quarter of the way
is 12, half way 0 falling, three quarters −12.

The iOS app has this page as its sixth screen, NUCLIDE (2026-12-08, the
owner's choice): the flower face with its numerals, the reading and the
phase glyph, at the moment the app shows rather than a counted demo
(`ios/App/Screens/Nuclide/`; the 13 stops, the anchor's rule and the glyphs
are shims there until the core has the planned sequence).

`seams=0` takes away the dark lines over the light (the ribs between whole
regions and, on the flower, the rim under a lit petal).

Tried and dropped: the ellipse that turned with the tick (third round); the
tridecagram with chevron bins (fourth round); a flower with a rim of 11
points, as first sketched (the 13 stops were then a ring apart from it);
petals on the two steps beside the anchor, each a whole small circle with the
rib under it that no region owned; no ribs to the anchor's neighbours at all,
the first and last region reaching the anchor along the bare rim (sixth
round); clearing a region from the anchor outward.

Still open (the owner's to decide):

- whether a new Nuclide starts empty or filling and clearing alternate without end;
- the factor sequence 5 5 5 13 7 11 9 4 is not in the SPEC or the core yet, so
  Live takes the tick from the Nuclide's global index mod 13.

## quinary-glyphs

Balanced quinary phase glyphs (2026-12-07): the owner's next step from the
balanced ternary glyphs of SPEC 4 and 9, first only to see how they look.
`model.js` has the counting and the outlines, with the design at its top;
`main.js` draws the sheet; `../test/lab-quinary-glyphs.test.js` holds the model.

- The count is SPEC 4.1 with base 5: M = (5^d − 1) / 2 and 4M states, so 8
  for one stroke (0 1 2 1• 0• −1• −2 −1, the first sketch), 48 = (5² − 1) · 2
  for two and 248 = (5³ − 1) · 2 for three. The dot marks the falling half;
  the turns (±12, ±62) are bare.
- A glyph is one stem (5 units, the owner's default) with a digit at each end, the least
  significant at the top (as SPEC 9.1). 0 is a bar that crosses the stem a
  little (0.75) in from its end, so the end stands out beyond it and shows
  which way up the glyph is (the owner's fourth round: a cross, +, as in the
  first sketch, not the T it was; `cross` sets how far in, 0 for the T). It
  reaches half as far as an arc each way, so it is as wide as one arc (±1;
  the owner's second round). 1 a
  convex half circle (bulging away from the glyph: up at the top, down at the
  bottom), 2 a concave one (bulging into it), every arc 2 across and leaving
  the stem along it. Positive arcs are on the left, negative on the right (the
  owner's words); `plus=right` is the mirror, which is how the first sketch
  draws them (1 = r, −1 = 7).
- Read from the second sketch (rough examples, out of order): the bottom end is
  the top end turned upside down. Its two dotted glyphs with both arcs on one
  side (a y and its mirror) could not be ±12 if a cup were always 2, and a
  turn is never dotted.

- Three strokes (the owner: "same construction rules") put the third digit
  half way down a longer stem, 7 units (the owner's; `stem3`). The middle has
  no outside, so it turns like an end (`middle`): like the top end by default
  (the owner's third round was drawn that way); `middle=bottom` turns it like
  the bottom end, so the upper half reads as the two-stroke glyph of the two
  low digits. It is never drawn in. No two strokes come closer than half a
  unit, merged or not.
- Merging (the owner's third round; three strokes only, the owner's choice;
  `merge=0` turns it off): where two neighbouring arcs on one side face each other, the upper
  bulging down onto the lower, which bulges up (an "x" against the stem),
  they become one stroke: a quarter circle (half an arc) as wide as an arc,
  radius 2, leaving the stem at the lower arc's place along it and coming out
  level at the edge (the owner's drawing of 62). With the middle turning like
  the top end that is a top 2 over a middle 1 of one sign, or a middle 2 over
  a bottom 2 of one sign: the 20 shapes the owner circled, at most one pair a
  glyph. Where the top arc is the one merged away the stem keeps its full
  length and its top end is bare (the owner's choice).
- Periods (the owner's plan, on second thought, 2026-12-07): of
  the factor sequence 5 5 5 13 7 11 9 4, the largest period (the first 5) is
  one one-stroke digit without the derivative (5 shapes); the next, 5 × 5, a
  two-stroke glyph without the derivative (25 shapes); the rest (13, 7, 11,
  9, 4) the petal diagram (the Nuclide flower) with a two-stroke glyph with
  the derivative (48 states) showing the phase of the period picked, built
  on the Nuclide page. The first two are not drawn anywhere yet: the counts
  above a Delta are not in the core's sequence yet. This replaces the plan of the round before, in
  which the 125 three-stroke shapes stood for 5 × 5 × 5; the three-stroke
  sheet stays here to look at.
- Heights (`height`): `equal`, the default (the owner tried it and chose it),
  makes every glyph as tall as a zero to zero one: a convex arc is drawn in
  until its crown is where a zero's stem ends, so the stem is a radius or two
  shorter where an end is convex (5, 4 or 3; three strokes 7, 6 or 5).
  `natural`, kept to compare, has the same stem in every glyph, so a convex
  end stands out and glyphs differ in height.

The page shows the 8-state cycle, the 48 states a quarter of the cycle a row,
the 25 shapes (top digit across, bottom digit down), the 248 states of three
strokes, their 125 shapes in value order, and the cycles at reading size.
The address keeps the choices: `?plus=right&low=bottom&height=natural&middle=bottom&merge=0&stem=5&stem3=7&cross=0&ink=0.3&numbers=0`.

Settled by the owner (2026-12-07, from the page's controls), and the
defaults: positive arcs on the left, the least significant digit at the top,
all heights equal, the middle turning like the top end, facing arcs merged,
stem 5 (three strokes 7), ink 0.3; then 0 as a cross a little in from the
end, and merging in three-stroke glyphs only (a top 2 over a bottom 2 of one
sign faces the same way in two strokes; it stays as it is). The switches stay
only to compare.

Still open: where the one-stroke digit (the first 5) and the two-stroke glyph
(5 × 5) go, once the counts above a Delta exist.

## moon-view

The Earth seen from an observatory on the Moon (2026-12-14): the owner's idea
for showing the seasons of the octal year (8^15 = 2^45 cycles of the υ rung,
depth 20, counted from the series' first eclipse, the owner's option A).
From a fixed place on the near side the Earth hangs almost still in the sky.
Its axis, its day and night, and the Sun overhead give away the season: the
light reaches over the north pole in June and the south pole in December, and
at an equinox the line of day and night runs through both poles. At every
solar eclipse the observatory sees a Full Earth with the Moon's own shadow on
it: the umbra's dark dot (total), the antumbra's ring (annular), or only the
penumbra's soft disc (partial). `model.js` is the astronomy, with the design
at its top; `land.js` is a symbolic low-polygon map; `main.js` draws them as
SVG; `../test/lab-moon-view.test.js` holds the model.

- The Earth: an orthographic disc as the site sees it, lunar north up and the
  Moon's east on the left (as on a sky chart). Yellow: the line of day and
  night, the tropics (dashed) and the Sun overhead; green dashed: the polar
  circles; the axis runs through the disc, its pole marked where it faces the
  Moon.
- The mirror pair (the owner, 2026-12-14): the disc cut along a vertical
  line, the left half beside its mirror image on top and the right half
  beside its mirror image below, a symbolic fingerprint of the time of day.
  The line is the view's own vertical (lunar north; the owner's choice: the
  pair reads as two eyes opening and closing with the Earth's phase). The
  switch "Mirror along" can make it the Earth's axis turned upright instead,
  which is the meridian facing the Moon.
- The anchor (the owner, 2026-12-14): one point of the Earth, red on every
  disc (the Earth, the mirror pair, the small Earth in the sky), solid while
  it faces the Moon and a ring (drawn through the globe) while it is on the
  far side, so the Earth's turning shows. By default it is the greatest
  point of the series' next eclipse (the one at the moment included, so at
  an eclipse it sits in the shadow; for a partial eclipse, the ground under
  the shadow axis's nearest approach); "a place" takes a latitude and
  longitude, typed or clicked on the Earth. The series' next eclipse is the
  owner's choice (in the system's terms an Alpha event: four of them make
  an Alpha).
- The frame (the owner, 2026-12-15): over centuries the libration fills a
  near square, l from −8.117° to +8.131° and b ±6.847° (1613–2857, searched
  at 3 hours and refined to the minute), and the Earth is never wider than
  2.061° seen from the Moon's surface. So the sky is a FIXED frame of ±8.25°
  in 8 × 8 cells of 2.0625°, each wider than the Earth: the cell under the
  Earth's centre is lit, its row and column (0 1 … 7 from the north-east
  corner) are two octal digits (SPEC 19.1), and the reading names it. Its
  path is drawn for the Nuclide
  running now (the core's level-4 cycle, 16.21 days, about 0.6 of a month of
  libration, so the path never crosses itself), not around the moment: it
  stays fixed through the Nuclide and the Earth moves along it, so each
  Nuclide draws one shape that can be compared and sorted. A dot marks where
  it starts, a tick each of its 77 Helions (longer at each ζ of 11), and an
  arrow in the middle of each ζ points the way the Earth goes. The strip
  under the chart gives the Nuclide (ε# in its Delta, its index, the Helion
  running), its seven ζ, its dates and the phase through it.
- (The Delta diagram, the anchor's path across the disc through a Delta, was
  tried on 2026-12-14 and removed on 2026-12-15: the owner found it changed
  too little.)
- The octal year: the reading's four digits as one-stroke quinary glyphs
  (8 states: 0 1 2 1• 0• −1• −2 −1, one octal digit each), the eight
  octants with the year's solstices and equinoxes on them, and the dates of
  the quarters (start, peak, node, valley).
- Sites: Sinus Medii (default; the Earth near the zenith), Tranquility Base,
  Mare Smythii (east limb: the Earth rises and sets with the libration) and
  Shackleton's rim (the south pole).
- Time: play at an hour to an octant a second, step an hour, a day, an octant
  or an octal year, jump to the next or last Full Earth (new Moon), octal
  quarter or eclipse of the series, or pick one of its 70 eclipses.

The core now carries this model (2026-12-15, SPEC 18 and 19): the Octant
(`frc_octant_at`: the 15 octal digits and the slip against the tropical
year), the astronomy in float C without libm (`frc_moon_view`, within 3e-5°
of `model.js`, which `core/tools/oracle/generate-moon.mjs` reads for its
vectors), the land mask generated from `land.js` (`core/tools/land`), and the
three pictures as rasters of inks for any screen (`frc_raster_earth`,
`frc_raster_mirror`, `frc_raster_frame`; in the binding `frc.rasterEarth`
…). The lab itself still draws with its own model, as SVG.

The catalogue (Saros 141) is the core's; the octal reading is the catalogue
position times P(19)/2^47 (the test checks it against the core's exact
position). The Sun (Meeus ch. 25) and the Moon (Meeus ch. 47) are within
about 10″ and 3″ of JPL's DE440 from 1613 to 2647 (35″ and 10″ at worst),
so the shadow lands within 50 km of DE440's at every Saros 141 eclipse that
DE440 covers. The address keeps the view:
`?t=1263539193&site=medii&play=0&speed=86400&land=1&grid=1&trail=1&mirror=view&anchor=eclipse` (or `anchor=<lat>,<lon>`).

Still open (the owner's to decide): what the observatory and the octal
reading should become on a clock face; whether lunar north or the site's
zenith should be up for a site near the limb; the Earth-Moon "seasons" the owner means to define from the Nuclides' shapes.
