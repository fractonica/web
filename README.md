# Fractonica Web

The Fractonica clock in the browser: the C core compiled to WebAssembly, a JavaScript binding, and the clock as a static site.

![The NOW screen on a desktop in EARTH mode: a ring of nested, alternating arcs around two phase glyphs, the full reading ε#5 34η 29ι 21λ 3ν with its Gregorian date, countdowns to the next Helion and θ thresholds, the solar sync and drift, and a list of the next thresholds](docs/hero.jpg)

*An earlier desktop build at test vector A (2026-10-08T12:00:00Z) in EARTH mode. The screenshot uses SPEC 2.x. The current clock follows SPEC 3.1.0.*

## What it is

Fractonica is an eclipse-anchored harmonic clock. Its anchor is the solar Saros series 141.
It counts time in nested cycles, from the Alpha (about 72 years) down through the Helion to the Blink,
and draws them as nested alternating arcs with phase glyphs.
This repository is the web client, live at [fractonica.com](https://fractonica.com).
The app never computes the clock itself: it asks the core, compiled to one WebAssembly module, and draws what it is told.
PURE shows only Fractonica units. EARTH adds Gregorian and SI readings, marked ⊕.

## The Fractonica repositories

| Repository | What it contains |
|---|---|
| [core](https://github.com/fractonica/core) | C99 clock library and the [clock specification](https://github.com/fractonica/core/blob/main/docs/SPEC.md) |
| **[web](https://github.com/fractonica/web)** (this repo) | Browser clock, WebAssembly module and JavaScript bindings for [fractonica.com](https://fractonica.com) |
| [ios](https://github.com/fractonica/ios) | SwiftUI clock and journal for iPhone, iPad and Mac, plus Fractonica Device for iOS |
| [android](https://github.com/fractonica/android) | Fractonica and Fractonica Device for Android, built with Kotlin and Compose |
| [devices](https://github.com/fractonica/devices) | Hub, dashboard, CLI, SDK, node runtime, ESP32 firmware and the [standalone clock](https://github.com/fractonica/devices/tree/main/clock) |

## Quick start

You need Node 22 or later. Nothing has to be built first: the WebAssembly module is kept in the repository.

```sh
git clone https://github.com/fractonica/web.git
cd web
make serve          # http://127.0.0.1:8141/ (leave running)
```

Open [the clock at test vector A](http://127.0.0.1:8141/?t=1791460800) for a repeatable view.

## Screens and storage

- **NOW**, **LADDER**, **LENS** and **WAVE** show the current moment, the 63 levels, one level in detail and a timeline you can scrub.
- **SEQUENCE**, **GLYPHS** and **MATH** explore the 77 Helion names, quinary glyphs and wave arithmetic.
- **CALENDAR** groups the Helions of a Nuclide into Tetrads. **DIARY** previews and exports a printable PDF for a Delta.
- The screen saver and standby controls sit beside the mode switch. Standby capture needs a visible page, camera permission and HTTPS or localhost. Stories stay in that browser’s IndexedDB. Save a copy before clearing site data.

The site uses plain ES modules and includes a service worker and installable manifest. Serve `public/` from
a static host. The JavaScript binding and TypeScript declarations are in [public/lib/](public/lib/).

## Tests and reproducible builds

Run `make test` from `web/`. Browser tests use Chrome and Firefox. The native comparison needs a
C compiler and the core sources. Check the test summary for skips.

The shipped module uses [core d3d93e3](https://github.com/fractonica/core/commit/d3d93e3025c046065488eba87d367a24323f628b)
with [the updated notation table](https://github.com/fractonica/core/blob/06b757d85146e4c6ffbaaf48eaa950007ebfe626/src/frc_notation.c).
The core now returns `YHWH` for `77η`. The web build retains the smaller coastline to fit its 96 KiB budget.
Use a dedicated verification checkout and Clang with the wasm32 target and `wasm-ld` to reproduce it.

```sh
git clone https://github.com/fractonica/core.git ../core-web-verify
git -C ../core-web-verify switch --detach d3d93e3
git -C ../core-web-verify restore --source=06b757d85146e4c6ffbaaf48eaa950007ebfe626 -- src/frc_notation.c
make CORE=../core-web-verify check
```

`make check` compares the binary byte for byte and runs the tests. To intentionally update the
shipped module, use `make wasm` with the desired core checkout at `../core` or pass `CORE=/path/to/core`.

## Documentation

- [docs/GUIDE.md](docs/GUIDE.md): the full guide. Hosting, the app and its deep links, the binding, the module, the tests, the layout and the rules.
- [AGENTS.md](AGENTS.md): the guide for coding agents and engineers working in this repository.
- [SPEC.md](https://github.com/fractonica/core/blob/main/docs/SPEC.md): the clock's specification, in the core repository.

## Licence

Licensed under the [Apache License 2.0](LICENSE).
