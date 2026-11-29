// The workshop at dusk: sky gradient, parallax hills, truss girders and lamps that
// frame the play area, and the grid the builder snaps to. Drawn in screen space so it
// never scales with the world camera; only the parallax offset follows the camera.

import { COLORS } from '../config.js';
import { makeRng } from '../rng.js';

const rng = makeRng(90210);

// Pre-computed hill ridge points so the backdrop does not shimmer between frames.
const RIDGE_FAR = Array.from({ length: 64 }, (_, i) => 0.5 + 0.5 * Math.sin(i * 0.37) * Math.cos(i * 0.11));
const RIDGE_NEAR = Array.from({ length: 64 }, (_, i) => 0.5 + 0.5 * Math.sin(i * 0.21 + 1.7) * Math.cos(i * 0.07 + 0.4));
const STARS = Array.from({ length: 70 }, () => ({ x: rng(), y: rng() * 0.55, r: 0.4 + rng() * 1.1, a: 0.25 + rng() * 0.5 }));

function hillLayer(ctx, w, h, baseY, amplitude, ridge, color, offset) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, h);
  const steps = 64;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const idx = (i + Math.floor(offset)) % ridge.length;
    const x = t * w;
    const y = baseY - ridge[idx] * amplitude - Math.sin((t + offset * 0.01) * 6.1) * amplitude * 0.08;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
}

/** Sky, stars, hills and the truss frame: everything behind the physics. */
export function drawBackdrop(ctx, width, height, camera, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.45, COLORS.skyMid);
  sky.addColorStop(0.82, COLORS.skyLow);
  sky.addColorStop(1, '#3d4257');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Stars fade out toward the horizon haze.
  for (const s of STARS) {
    const twinkle = 0.65 + 0.35 * Math.sin(time * 1.6 + s.x * 20);
    ctx.globalAlpha = s.a * twinkle * (1 - s.y * 1.2);
    ctx.fillStyle = '#dfe9ff';
    ctx.beginPath();
    ctx.arc(s.x * width, s.y * height, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // A low sun behind the ridge line.
  const sunX = width * 0.76;
  const sunY = height * 0.38;
  const glow = ctx.createRadialGradient(sunX, sunY, 8, sunX, sunY, height * 0.5);
  glow.addColorStop(0, 'rgba(255, 190, 120, 0.42)');
  glow.addColorStop(0.35, 'rgba(255, 140, 90, 0.16)');
  glow.addColorStop(1, 'rgba(255, 120, 80, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const shift = camera ? camera.x * 0.06 : 0;
  hillLayer(ctx, width, height, height * 0.72, height * 0.22, RIDGE_FAR, COLORS.hillFar, shift);
  hillLayer(ctx, width, height, height * 0.86, height * 0.18, RIDGE_NEAR, COLORS.hillNear, shift * 2.4);

  // Haze that lifts the horizon off the ground.
  const haze = ctx.createLinearGradient(0, height * 0.62, 0, height);
  haze.addColorStop(0, 'rgba(120, 132, 158, 0)');
  haze.addColorStop(1, 'rgba(120, 132, 158, 0.22)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, height * 0.62, width, height * 0.38);
}

/** Steel truss across the top of the frame with hanging work lamps. */
export function drawTrussFrame(ctx, width, height, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(24, 28, 38, 0.9)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(width, 26);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(58, 66, 84, 0.9)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = 0; x < width; x += 96) {
    ctx.moveTo(x, 12);
    ctx.lineTo(x + 48, 40);
    ctx.lineTo(x + 96, 12);
  }
  ctx.stroke();

  // Lamps: a cone of warm light under each one.
  for (const lx of [width * 0.2, width * 0.5, width * 0.8]) {
    const sway = Math.sin(time * 0.8 + lx * 0.01) * 3;
    ctx.strokeStyle = 'rgba(20, 24, 32, 0.7)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(lx, 30);
    ctx.lineTo(lx + sway, 84);
    ctx.stroke();

    const cone = ctx.createLinearGradient(lx, 84, lx, 300);
    cone.addColorStop(0, 'rgba(255, 210, 140, 0.20)');
    cone.addColorStop(1, 'rgba(255, 200, 120, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx + sway - 12, 90);
    ctx.lineTo(lx + sway + 12, 90);
    ctx.lineTo(lx + sway + 90, 320);
    ctx.lineTo(lx + sway - 90, 320);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2b303c';
    ctx.beginPath();
    ctx.moveTo(lx + sway - 16, 86);
    ctx.lineTo(lx + sway + 16, 86);
    ctx.lineTo(lx + sway + 10, 100);
    ctx.lineTo(lx + sway - 10, 100);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 226, 170, 0.95)';
    ctx.beginPath();
    ctx.ellipse(lx + sway, 100, 12, 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The snap grid, visible only while building. */
export function drawGrid(ctx, camera, width, height, cell = 48) {
  const scale = width / camera.w;
  ctx.save();
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 1;
  const left = camera.x - camera.w / 2;
  const top = camera.y - height / (2 * scale);
  const startX = Math.floor(left / cell) * cell;
  const startY = Math.floor(top / cell) * cell;
  const cols = Math.ceil(camera.w / cell) + 2;
  const rows = Math.ceil((height / scale) / cell) + 2;
  for (let i = 0; i < cols; i += 1) {
    const x = (startX + i * cell - left) * scale;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height);
    ctx.stroke();
  }
  for (let j = 0; j < rows; j += 1) {
    const y = (startY + j * cell - top) * scale;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(width, y);
    ctx.stroke();
  }
  ctx.restore();
}

/** A soft vignette so the eye stays on the build. */
export function drawVignette(ctx, width, height) {
  const g = ctx.createRadialGradient(width / 2, height / 2, height * 0.35, width / 2, height / 2, height * 0.95);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(4, 6, 10, 0.55)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}
