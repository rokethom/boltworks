# boltworks

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rokethom/boltworks/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/rokethom/boltworks/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

**Boltworks** is a physics sandbox that runs offline in a desktop browser from static files: one canvas, no build step, no library, no network request. Weld planks into a bridge, stack a tower, rig a charge, roll a cart under its own motor, then let the simulation decide whether your contraption holds or folds.

## Play it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Pick a part from the palette, drag on the canvas to place it, and link parts with the bolt, weld, rope, hinge, spring and motor tools. Press play and watch the structure take the load. Every chapter has a clock, a payload and a result: **CHALLENGE CLEAR** or **BUILD FAILED** with the reason. Right-click scraps a part, the wheel rotates the ghost, `1`-`9` pick parts and `Z X C V B F` pick joints.

## The chapters

1. **Span the Ravine** — bridge the gap and roll a steel payload into the landing bay.
2. **Bring Down the Stack** — demolish a concrete stack with charges or a rolling ball.
3. **Raise the High-Rise** — build a braced frame past the target beam and hold it still.
4. **Drop the Freight** — time a blast so the cargo falls into the drop bay.
5. **Haul the Freight** — build a motorised cart and roll the crate into the haul bay.
6. **Catch the Drop** — catch a falling crate above the floor with pads, springs and a cradle.

Each chapter has its own terrain, cargo, part budget and clock, and its own `check()` that reports a running readout, a clear, or a failure. **The Yard** is the free bench.

## What is in the box

- Nine materials: pine, steel, concrete, rubber, cargo, hot-air bag, powder charge, foam and ice, each with its own density, friction, bounce and painted detail.
- Nine placeable parts: plank, girder, lattice truss, block, steel ball, wheel, foam pad, lift bag, powder charge.
- Six joints that behave differently: a bolt swings free, a weld locks the angle, a rope only pulls, a hinge folds inside stops, a spring stretches and rebounds, a motor drives a wheel.
- A sequential-impulse physics engine: convex polygons and circles, contact manifolds, friction, restitution, sleeping, blast impulses and joint breaking.

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

## Layout

```
game/index.html                    the page: one canvas, one module
game/src/main.js                   boot, fixed-step loop, ?shot= screenshot mode
game/src/workshop-game.js          game state: tools, placement, links, run, result
game/src/level-definitions.js      terrain, cargo, budget, clock and check per chapter
game/src/part-catalogue.js         parts and joints, their costs and hints
game/src/tuning-and-materials.js   materials, joint strengths, palette
game/src/physics/physics-world.js  integration, contacts, solver, sleep
game/src/physics/contact-manifolds.js  polygon/circle narrow phase
game/src/physics/rigid-body.js     bodies, mass, inertia, transforms
game/src/physics/joint-solver.js   bolt, weld, hinge, rope and spring joints
game/src/render/scene-renderer.js  draws goals, terrain, bodies, joints, ghost
game/src/render/part-painters.js   per-material and per-part painting
game/src/render/workshop-backdrop.js  daylight sky, skyline, trusses, lamps, grid
game/src/ui/part-palette.js        the tool bar
game/src/ui/heads-up-display.js    challenge card, status, chips, result banner
game/src/screenshot-scenarios.js   the four screenshot builds, as data
game/src/shot-runner.js            builds a scene, runs it, freezes the result
vendor/                            the kit's dossier library, unchanged
tools/                             physics, scene, reachability and framing checks
```

MIT licensed. Built by an AI agent for make.fun's "Make the best physics sandbox game" bounty.
