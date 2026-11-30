# Ember Hollow

An original 2D survival game for make.fun's **best-survival-game-20261130-2200**
("Make the best survival game") bounty. Everything is drawn in code on a canvas —
no image or audio assets, no libraries, no network requests, just static files.

You are a small hooded wanderer in a strange little hollow. By day you gather
wood, stone, berries and fiber. By night the gloomlings come out. Eat before
your hunger empties, build a campfire before dark, and see how many days you
can last.

## Play it

```
node serve.ts          # then open http://localhost:8080
```

Or serve `game/` with any static file server and open `game/index.html` in a
desktop browser. There is no build step.

## How to play

- **Move:** WASD or arrow keys
- **Gather / fight:** click a tree, rock, bush or gloomling, or press `E` / `Space`
  next to one
- **Eat a berry:** `Q` (restores hunger; berries come from berry bushes, and
  sometimes from trees)
- **Build:** `1` campfire (3 wood + 2 stone), `2` wood wall (2 wood),
  `3` torch post (1 wood + 1 fiber). The build is placed near your mouse, or
  just in front of you if the mouse is far away.
- **Pause:** `P` or `Esc` · **Start / restart:** `Enter`, `Space`, or click

Health falls when you starve or a gloomling bites you. It slowly returns while
you are well fed, and faster beside a campfire. Campfire and torch light make
gloomlings wary; walls block them (and you). Each dawn you reach counts as
another day survived, and your best run is remembered between visits.

## How it is laid out

```
main.ts                  hand-in program: copies game/ + screenshots/ to the
                         output directory and writes dossier.json with the
                         vendored make.fun library
serve.ts                 tiny static server for local play (Node standard
                         library only)
vendor/makefun-game.ts   the make.fun kit's dossier library, unchanged
shots.json               the screenshot scenes and their ?shot= queries
game/index.html          the page a browser opens
game/src/config.js       tuning shared by simulation and renderer
game/src/random.js       seeded random source (same seed, same hollow)
game/src/world.js        the fixed-step simulation (no DOM)
game/src/render.js       all art: canvas shapes, day/night, HUD
game/src/input.js        keyboard and mouse
game/src/sound.js        synthesized WebAudio effects (no audio files)
game/src/shots.js        deterministic screenshot scenes (?shot=day|build|night|title|over)
game/src/main.js         boot, screens and the game loop
screenshots/             4 screenshots of the running game
```

`?seed=N` fixes the hollow's layout. `?shot=day&seed=7` (and the other names in
`shots.json`) stages that scene through the real simulation and sets
`window.__shotReady` when the frame is painted, which is how the screenshots
in `screenshots/` were taken.

## Handing it in

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

This copies `game/` and `screenshots/` into `out/` and writes `out/dossier.json`
with `buildDossier` from `vendor/makefun-game.ts`, under the bounty's caps
(at most 4 screenshots, each at most 256 KiB, and the game-file limits).

## Originality

The name, world, character, creatures, art and sounds are all original to this
entry and generated in code. Nothing is taken from any commercial game.
