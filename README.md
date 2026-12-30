# Space Adventure 3398 (Web)

Browser port of [Space-Invaders](https://github.com/briceashburn/Space-Invaders), built with plain HTML5 canvas and JavaScript. No build step.

## Play

Hosted on GitHub Pages: https://briceashburn.github.io/Space-Invaders-Web/

## Run locally

```sh
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Project layout

- `js/engine.js`: pure game logic (no DOM), covered by tests
- `js/render.js`: canvas drawing
- `js/storage.js`: high scores and settings in `localStorage`
- `js/audio.js`: synthesized sound and vibration
- `js/main.js`: DOM wiring, input and the game loop
- `sw.js`, `manifest.webmanifest`: offline/installable app support

## Tests

```sh
npm test
```

Uses the built-in Node test runner (Node 20+); there are no dependencies.

When you change cached files, bump `?v=` in `index.html` and `CACHE` in `sw.js`.

## Controls

- Move: Left/Right arrows or A/D; on touch screens, drag. Phones in portrait get a taller playfield.
- Fire: hold Space; on touch screens, press and hold.
- P pauses and resumes.

## Features

- Easy / Normal / Hard difficulty and a sound toggle (synthesized effects and vibration on phones).
- Installable as an app: on iPhone use Share → Add to Home Screen; on Android use Install app. Works offline once loaded.

High scores and settings are stored in the browser's `localStorage`, so they are per device.
