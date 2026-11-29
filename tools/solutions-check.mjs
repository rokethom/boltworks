// Reachability checks for the challenges the screenshots do not show being won:
// catches the drop, topples the freight into its bay, hauls the crate. Prints the result each
// compared build reaches under the real simulation. Usage: node tools/solutions-check.mjs
import { Game } from '../game/src/workshop-game.js';

const canvas = { width: 1280, height: 720, getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }) };
const dt = 1 / 60;

function run(level, build, seconds = 20, script = null) {
  const g = new Game(canvas, { muted: true });
  g.loadLevel(level);
  build(g);
  g.startRun();
  const events = [...(script ?? [])].sort((a, b) => a.at - b.at);
  for (let i = 0; i < seconds * 60; i += 1) {
    const t = i / 60;
    while (events.length && events[0].at <= t) {
      const ev = events.shift();
      if (ev.do === 'shove') g.shoveAt(ev.x, ev.y);
      if (ev.do === 'explode') {
        const bombs = g.world.bodies.filter((b) => b.material === 'bomb');
        if (bombs[ev.index ?? 0]) g.explode(bombs[ev.index ?? 0]);
      }
    }
    g.step(dt);
    g.evaluate();
    if (g.result) break;
  }
  return g;
}

const anchor = (a, b) => ({ x: (a.pos.x + b.pos.x) / 2, y: (a.pos.y + b.pos.y) / 2 });

// Catch: three block courses each side carry a plank and a foam pad under the drop.
{
  const g = run('catch', (g) => {
    for (const x of [-100, 100]) {
      g.place('block', x, 637);
      g.place('block', x, 591);
      g.place('block', x, 545);
    }
    const plank = g.place('plank', 0, 514);
    g.place('pad', 0, 495);
    const blocks = g.world.bodies.filter((b) => b.partType === 'block');
    for (const b of blocks) {
      if (Math.abs(b.pos.x) === 100 && Math.abs(b.pos.y - 545) < 1) g.linkBodies('weld', b, plank, anchor(b, plank));
    }
  }, 8);
  console.log('catch cradle:', g.result?.status, g.result?.reason, 'cargo y', g.cargo.pos.y.toFixed(0), 'used', g.partsUsed);
}

// Launch: one charge under the pillar throws the crate into the drop bay.
{
  const g = run('launch', (g) => {
    g.place('bomb', -130, 560);
  }, 20, [
    { at: 0.2, do: 'explode', index: 0 },
  ]);
  console.log('launch charge:', g.result?.status, g.result?.reason, 'cargo', g.cargo.pos.x.toFixed(0), g.cargo.pos.y.toFixed(0), 'used', g.partsUsed);
}

// Haul: a plank cart under the crate, four wheels, four motors (budget 13).
{
  const g = run('haul', (g) => {
    const cart = g.place('plank', -260, 618);
    const wheels = [];
    for (const [wx, wy] of [[-300, 642], [-220, 642], [-300, 618], [-220, 618]]) {
      wheels.push(g.place('wheel', wx, wy));
    }
    for (const w of wheels) g.linkBodies('bolt', w, cart, { x: w.pos.x, y: w.pos.y });
    for (const w of wheels) g.linkBodies('motor', w, cart, { x: w.pos.x, y: w.pos.y });
  }, 22);
  console.log('haul cart:', g.result?.status, g.result?.reason, 'cargo', g.cargo.pos.x.toFixed(0), g.cargo.pos.y.toFixed(0), 'used', g.partsUsed);
}
