// Frame picker: runs a scene and prints where the cargo is at each tenth of a second,
// so a screenshot is taken at the moment the thing it shows is actually in frame.
import { Game } from '../game/src/workshop-game.js';
import { applyScene } from '../game/src/shot-runner.js';
import { SCENES } from '../game/src/screenshot-scenarios.js';
import { STEP } from '../game/src/tuning-and-materials.js';

const canvas = { width: 1280, height: 720, getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }) };

for (const name of process.argv.slice(2)) {
  const scene = SCENES[name];
  const game = new Game(canvas, { muted: true });
  applyScene(game, scene);
  game.startRun();
  const events = [...(scene.script ?? [])].sort((a, b) => a.at - b.at);
  const rows = [];
  const total = Math.round(6 / (1 / 60));
  for (let i = 0; i < total; i += 1) {
    const t = (i * 1) / 60;
    while (events.length > 0 && events[0].at <= t) {
      const ev = events.shift();
      if (ev.do === 'shove') game.shoveAt(ev.x, ev.y);
    }
    game.step(1 / 60);
    if (i % 6 === 0) {
      const c = game.cargo;
      const blocks = game.tower.filter((b) => b.pos.y > 470).length;
      rows.push(`t=${t.toFixed(1)} cargo=${c ? `${c.pos.x.toFixed(0)},${c.pos.y.toFixed(0)}` : '-'} v=${c ? Math.hypot(c.vel.x, c.vel.y).toFixed(0) : '-'} blocks=${blocks} kinetic=${game.world.kinetic.toFixed(0)}`);
    }
    if (game.result) break;
  }
  console.log(`--- ${name}`);
  console.log(rows.join('\n'));
}
