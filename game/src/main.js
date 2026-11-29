// Boot: build the game on the page's canvas, wire the mouse and keyboard, run the
// fixed-step loop, and handle the ?shot=<scene> mode the screenshots are taken in.

import { Game } from './workshop-game.js';
import { runShot } from './shot-runner.js';
import { TOOL_ORDER, PARTS, LINKERS } from './part-catalogue.js';
import { LEVELS } from './level-definitions.js';

const canvas = document.getElementById('game');
const boot = document.getElementById('boot');

// Anything thrown before the first frame lands here instead of a silent blank page.
const errors = [];
window.__errs = errors;
window.addEventListener('error', (e) => errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => errors.push(String(e.reason)));

const params = new URLSearchParams(location.search);
const shot = params.get('shot');

const game = new Game(canvas, { muted: params.has('mute') || Boolean(shot) });
window.__game = game;

if (boot) boot.style.display = 'none';

/** Canvas pixels per CSS pixel, so a click maps to the same world point in any window. */
function pointerToCanvas(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

let lastPointer = { x: canvas.width / 2, y: canvas.height / 2 };

canvas.addEventListener('pointermove', (event) => {
  const p = pointerToCanvas(event);
  lastPointer = p;
  if (shot) return;
  game.updatePointer(p.x, p.y);
});

canvas.addEventListener('pointerdown', (event) => {
  if (shot) return;
  game.audio.unlock();
  const p = pointerToCanvas(event);
  if (event.button === 2) {
    game.updatePointer(p.x, p.y);
    game.scrapAt();
    return;
  }
  game.handleClick(p.x, p.y);
});

canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (shot) return;
  const p = pointerToCanvas(event);
  game.updatePointer(p.x, p.y);
  game.scrapAt();
});

canvas.addEventListener('wheel', (event) => {
  if (shot) return;
  event.preventDefault();
  game.rotateGhost(event.deltaY > 0 ? Math.PI / 12 : -Math.PI / 12);
}, { passive: false });

window.addEventListener('keydown', (event) => {
  if (shot) return;
  const key = event.key;
  if (key === ' ') {
    event.preventDefault();
    if (game.mode === 'build') game.startRun();
    else game.backToBuild();
    return;
  }
  if (key === 'r' || key === 'R') {
    game.rotateGhost();
    return;
  }
  if (key === 'n' || key === 'N') {
    const i = LEVELS.findIndex((l) => l.id === game.level.id);
    game.loadLevel(LEVELS[(i + 1) % LEVELS.length].id);
    game.updatePointer(lastPointer.x, lastPointer.y);
    return;
  }
  if (key === 'm' || key === 'M') {
    game.audio.enabled = !game.audio.enabled;
    game.soundOn = game.audio.enabled;
    return;
  }
  // Number and letter keys pick a tool by the hotkey printed on its cell.
  const slot = TOOL_ORDER.find((id) => (PARTS[id] ?? LINKERS[id]).hotkey === key.toLowerCase());
  if (slot) {
    game.tool = slot;
    game.pending = null;
    game.refreshGhost();
  }
});

let raf = 0;
let last = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  game.update(dt);
  game.render(elapsed);
  raf = requestAnimationFrame(frame);
}

if (shot) {
  const info = runShot(game, shot);
  window.__shot = info;
  game.render(0.6);
} else {
  game.updatePointer(lastPointer.x, lastPointer.y);
  raf = requestAnimationFrame(frame);
}

window.addEventListener('beforeunload', () => cancelAnimationFrame(raf));
