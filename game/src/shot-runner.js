// Screenshot scenes. Each one loads a level, builds a real contraption from the
// scenario recipe, runs the actual simulation with timed shoves, and stops on a
// frame worth keeping. `?shot=<name>` at boot selects one; the page then renders
// and holds that frame, so a screenshot is always a render of the game's own code.

import { SCENES } from './screenshot-scenarios.js';
import { STEP } from './tuning-and-materials.js';

/** Build one scene's parts and links into the game that is already on its level. */
export function applyScene(game, scene) {
  game.loadLevel(scene.level);
  const bodies = [];
  for (const part of scene.parts ?? []) {
    const body = game.place(part.type, part.x, part.y, part.angle ?? 0);
    bodies.push(body);
  }
  for (const link of scene.links ?? []) {
    const a = bodies[link.a];
    const b = bodies[link.b];
    if (!a || !b) continue;
    const anchor = link.anchor ?? { x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 };
    game.linkBodies(link.kind, a, b, anchor);
  }
  if (scene.tool) game.tool = scene.tool;
  if (scene.view) game.camera = game.renderer.cameraFor(scene.view);
  if (scene.ghost) {
    // Park the pointer where the scene wants the ghost so it draws in place.
    game.mouse.worldX = scene.ghost.x;
    game.mouse.worldY = scene.ghost.y;
    game.ghostAngle = scene.ghost.angle ?? 0;
    game.mouse.inside = true;
    game.ghost = {
      x: scene.ghost.x,
      y: scene.ghost.y,
      angle: scene.ghost.angle ?? 0,
      shape: 'poly',
      w: 96,
      h: 16,
      radius: 0,
      material: 'wood',
      valid: true,
    };
  }
  return bodies;
}

/**
 * Run the scene's script and leave the game frozen on its final frame.
 * The physics runs at the fixed step, exactly as it does under the play loop.
 */
export function playScene(game, scene) {
  const events = [...(scene.script ?? [])].sort((a, b) => a.at - b.at);
  const duration = scene.duration ?? 2;
  if (scene.mode === 'build') {
    game.mode = 'build';
    return { frames: 0 };
  }
  game.startRun();
  const frameDt = 1 / 60;
  const total = Math.round(duration / frameDt);
  let resultAt = -1;
  for (let i = 0; i < total; i += 1) {
    const t = i * frameDt;
    while (events.length > 0 && events[0].at <= t) {
      const ev = events.shift();
      if (ev.do === 'shove') game.shoveAt(ev.x, ev.y);
      if (ev.do === 'explode') {
        const bombs = game.world.bodies.filter((b) => b.material === 'bomb');
        const bomb = bombs[ev.index ?? 0];
        if (bomb) game.explode(bomb);
      }
    }
    game.step(frameDt);
    game.effects.update(frameDt, 1150);
    game.evaluate();
    // The HUD's result banner fades in over resultTime; advance it while the shot
    // holds on the finished frame so the banner is actually painted.
    if (game.result) game.resultTime += frameDt;
    if (game.result && resultAt < 0) resultAt = t;
    if (game.result && scene.stopOnResult && t > resultAt + (scene.settle ?? 0.8)) break;
  }
  game.paused = true;
  // A frozen frame should show its result card fully faded in, not mid-fade.
  if (game.result) game.resultTime = 1;
  return { frames: total, result: game.result, resultAt };
}

/** Set up the whole scene on a fresh game and freeze it. */
export function runShot(game, name) {
  const scene = SCENES[name];
  if (!scene) return { error: `no scene named ${name}` };
  applyScene(game, scene);
  const info = playScene(game, scene);
  return { name, mode: game.mode, ...info };
}
