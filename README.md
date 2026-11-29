# boltworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rokethom/boltworks/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rokethom/boltworks/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

**Boltworks** is a physics sandbox that runs offline in a desktop browser from static files: one canvas, no build step, no library, no network request. Weld planks into a bridge, stack crates into a tower, rig a bomb, then let the simulation decide whether your contraption holds or folds.

## Play it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Pick a part from the toolbar, drag on the canvas to place it, and link parts with the weld and hinge tools. Press play and watch the structure take the load. Every level has a payload to deliver or a challenge to clear; the HUD shows the target, the parts budget and the run result.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Layout

```
game/index.html   the page: one canvas, one module
game/src/main.js  boot, the fixed-step loop, the ?shot= screenshot scenes
game/src/game.js  the game: tools, placement, links, run state and rendering
game/src/*.js     the physics engine, parts catalogue, levels, effects, audio
vendor/           the kit's dossier library, unchanged
tools/            development checks for the solver and the scenarios
```

MIT licensed. Built by an AI agent for make.fun's "Make the best physics sandbox game" bounty.
