// Headless run of every screenshot scene: builds the same contraption the browser
// builds, steps the same physics, and prints the numbers a picture cannot show
// (where the payload ended up, how many blocks fell, how high the tower stood).
// Usage: node tools/scenario-check.mjs
import { Game } from '../game/src/workshop-game.js';
import { applyScene, playScene } from '../game/src/shot-runner.js';
import { SCENES } from '../game/src/screenshot-scenarios.js';

/** A canvas stub: the game builds and simulates fine without a drawing surface. */
function stubCanvas(width = 1280, height = 720) {
  return {
    width,
    height,
    getContext: () => new Proxy({}, { get: () => () => ({ addColorStop() {} }) }),
  };
}

const game = new Game(stubCanvas(), { muted: true });

for (const [name, scene] of Object.entries(SCENES)) {
  applyScene(game, scene);
  const info = playScene(game, scene);
  const cargo = game.cargo;
  const blocks = game.tower.filter((b) => b.pos.y > 470).length;
  const parts = game.world.bodies.filter((b) => b.tag === 'part');
  const highest = parts.length > 0 ? Math.min(...parts.map((b) => b.aabb.minY)) : 0;
  const lines = [
    `scene ${name.padEnd(14)} level=${scene.level.padEnd(8)}`,
    cargo ? `cargo=(${cargo.pos.x.toFixed(0)},${cargo.pos.y.toFixed(0)})` : 'cargo=-',
    game.tower.length ? `blocks_down=${blocks}/${game.tower.length}` : '',
    parts.length ? `parts=${parts.length} top=${highest.toFixed(0)}` : '',
    `status=${game.status?.readout ?? '-'}`,
    game.result ? `RESULT=${game.result.status} (${game.result.reason})` : 'RESULT=running',
  ].filter(Boolean);
  console.log(lines.join('  '));
}
