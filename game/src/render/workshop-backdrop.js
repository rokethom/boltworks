// The workshop yard in daylight: bright sky, drifting cloud shapes, a distant
// industrial skyline with cranes and chimneys, two hill layers, the steel truss and
// work lamps that frame the play area, and the grid the builder snaps to. Drawn in
// screen space so it never scales with the world camera; only parallax follows it.

import { COLORS } from '../tuning-and-materials.js';
import { makeRng } from '../seeded-random.js';

const rng = makeRng(90210);

const RIDGE_FAR = Array.from({ length: 64 }, (_, i) => 0.5 + 0.5 * Math.sin(i * 0.37) * Math.cos(i * 0.11));
const RIDGE_NEAR = Array.from({ length: 64 }, (_, i) => 0.5 + 0.5 * Math.sin(i * 0.21 + 1.7) * Math.cos(i * 0.07 + 0.4));

// Cloud puffs: each cloud is a line of overlapping ellipses, pre-seeded so the sky
// does not flicker between frames.
const CLOUDS = Array.from({ length: 6 }, (_, i) => ({
  x: 0.08 + i * 0.16 + rng() * 0.05,
  y: 0.10 + rng() * 0.20,
  scale: 0.7 + rng() * 0.9,
  speed: 0.0015 + rng() * 0.002,
}));

// The skyline behind the yard: warehouses, chimneys and two gantry cranes, laid out
// in sky fractions. Their heights are fractions of the horizon line.
const BUILDINGS = [
  { x: 0.02, w: 0.09, h: 0.10, kind: 'shed' },
  { x: 0.12, w: 0.05, h: 0.17, kind: 'tower' },
  { x: 0.18, w: 0.11, h: 0.08, kind: 'shed' },
  { x: 0.31, w: 0.04, h: 0.22, kind: 'chimney' },
  { x: 0.37, w: 0.13, h: 0.12, kind: 'shed' },
  { x: 0.53, w: 0.06, h: 0.19, kind: 'tower' },
  { x: 0.61, w: 0.10, h: 0.09, kind: 'shed' },
  { x: 0.73, w: 0.04, h: 0.24, kind: 'chimney' },
  { x: 0.79, w: 0.12, h: 0.11, kind: 'shed' },
  { x: 0.93, w: 0.05, h: 0.18, kind: 'tower' },
];
const CRANES = [
  { x: 0.27, h: 0.30, arm: 0.20 },
  { x: 0.69, h: 0.34, arm: -0.24 },
];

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

/** One drifting cloud: a pale body with a brighter top. */
function drawCloud(ctx, w, h, cloud, time) {
  const cx = ((cloud.x + time * cloud.speed) % 1.15 - 0.08) * w;
  const cy = cloud.y * h;
  const s = cloud.scale * (h / 720);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
  for (const [ox, oy, rx, ry] of [
    [-54 * s, 6 * s, 38 * s, 16 * s],
    [-10 * s, -6 * s, 46 * s, 22 * s],
    [40 * s, 4 * s, 34 * s, 15 * s],
    [76 * s, 8 * s, 24 * s, 11 * s],
  ]) {
    ctx.beginPath();
    ctx.ellipse(ox, oy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
  ctx.beginPath();
  ctx.ellipse(-10 * s, 10 * s, 60 * s, 12 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** The distant yard: sheds, chimneys, cranes and a fence line, in cool haze colours. */
function drawSkyline(ctx, w, h) {
  const base = h * 0.80;
  // Sheds and towers.
  for (const b of BUILDINGS) {
    const x = b.x * w;
    const bw = b.w * w;
    const bh = b.h * h;
    ctx.fillStyle = 'rgba(104, 128, 146, 0.55)';
    ctx.fillRect(x, base - bh, bw, bh);
    ctx.fillStyle = 'rgba(150, 172, 186, 0.45)';
    ctx.fillRect(x, base - bh, bw, 3);
    if (b.kind === 'shed') {
      // Saw-tooth roof lights.
      ctx.fillStyle = 'rgba(196, 214, 224, 0.5)';
      const teeth = Math.max(2, Math.round(bw / 34));
      for (let i = 0; i < teeth; i += 1) {
        const tx = x + (bw / teeth) * i;
        ctx.beginPath();
        ctx.moveTo(tx, base - bh);
        ctx.lineTo(tx + bw / teeth * 0.5, base - bh - 12);
        ctx.lineTo(tx + bw / teeth, base - bh);
        ctx.closePath();
        ctx.fill();
      }
    }
    if (b.kind === 'chimney') {
      ctx.fillStyle = 'rgba(120, 140, 156, 0.75)';
      ctx.fillRect(x + bw * 0.25, base - bh - 26, bw * 0.5, 26);
      ctx.fillStyle = 'rgba(236, 242, 246, 0.55)';
      ctx.beginPath();
      ctx.arc(x + bw * 0.5 + 8, base - bh - 38, 10, 0, Math.PI * 2);
      ctx.arc(x + bw * 0.5 + 22, base - bh - 50, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    if (b.kind === 'tower') {
      ctx.fillStyle = 'rgba(140, 162, 178, 0.35)';
      for (let wy = base - bh + 10; wy < base - 10; wy += 16) {
        for (let wx = x + 6; wx < x + bw - 4; wx += 14) ctx.fillRect(wx, wy, 5, 7);
      }
    }
  }

  // Gantry cranes lifting over the sheds.
  for (const c of CRANES) {
    const x = c.x * w;
    const top = base - c.h * h;
    const arm = c.arm * w;
    ctx.strokeStyle = 'rgba(90, 112, 130, 0.8)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, base);
    ctx.lineTo(x, top);
    ctx.lineTo(x + arm, top);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(90, 112, 130, 0.55)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(x - 30, base);
    ctx.lineTo(x, top + 18);
    ctx.lineTo(x + 30, base);
    ctx.moveTo(x + arm, top);
    ctx.lineTo(x + arm, top + 26);
    ctx.stroke();
    ctx.fillStyle = 'rgba(90, 112, 130, 0.7)';
    ctx.fillRect(x + arm - 6, top + 26, 12, 10);
  }

  // A fence line at the base of the distant yard.
  ctx.strokeStyle = 'rgba(86, 106, 122, 0.5)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = 0; x < w; x += 26) {
    ctx.moveTo(x, base);
    ctx.lineTo(x, base - 13);
  }
  ctx.moveTo(0, base - 10);
  ctx.lineTo(w, base - 10);
  ctx.stroke();
}

/** Sky, clouds, sun, skyline, hills and haze: everything behind the physics. */
export function drawBackdrop(ctx, width, height, camera, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, COLORS.skyTop);
  sky.addColorStop(0.45, COLORS.skyMid);
  sky.addColorStop(0.8, COLORS.skyLow);
  sky.addColorStop(1, '#eef1ea');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // A high, soft sun with a wide glow.
  const sunX = width * 0.22;
  const sunY = height * 0.18;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, height * 0.62);
  glow.addColorStop(0, 'rgba(255, 246, 214, 0.95)');
  glow.addColorStop(0.16, 'rgba(255, 236, 186, 0.55)');
  glow.addColorStop(1, 'rgba(255, 226, 160, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = 'rgba(255, 252, 238, 0.95)';
  ctx.beginPath();
  ctx.arc(sunX, sunY, height * 0.045, 0, Math.PI * 2);
  ctx.fill();

  for (const cloud of CLOUDS) drawCloud(ctx, width, height, cloud, time);

  const shift = camera ? camera.x * 0.05 : 0;
  drawSkyline(ctx, width, height);
  hillLayer(ctx, width, height, height * 0.82, height * 0.16, RIDGE_FAR, COLORS.hillFar, shift);
  hillLayer(ctx, width, height, height * 0.9, height * 0.13, RIDGE_NEAR, COLORS.hillNear, shift * 2.4);

  // Haze that lifts the horizon off the ground.
  const haze = ctx.createLinearGradient(0, height * 0.66, 0, height);
  haze.addColorStop(0, 'rgba(214, 228, 234, 0)');
  haze.addColorStop(1, 'rgba(214, 228, 234, 0.38)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, height * 0.66, width, height * 0.34);
}

/** Steel truss across the top of the frame with hanging work lamps. */
export function drawTrussFrame(ctx, width, height, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(38, 46, 58, 0.92)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(0, 26);
  ctx.lineTo(width, 26);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(86, 100, 120, 0.9)';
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

    const cone = ctx.createLinearGradient(lx, 84, lx, 320);
    cone.addColorStop(0, 'rgba(255, 224, 160, 0.18)');
    cone.addColorStop(1, 'rgba(255, 210, 120, 0)');
    ctx.fillStyle = cone;
    ctx.beginPath();
    ctx.moveTo(lx + sway - 12, 90);
    ctx.lineTo(lx + sway + 12, 90);
    ctx.lineTo(lx + sway + 90, 340);
    ctx.lineTo(lx + sway - 90, 340);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#333b48';
    ctx.beginPath();
    ctx.moveTo(lx + sway - 16, 86);
    ctx.lineTo(lx + sway + 16, 86);
    ctx.lineTo(lx + sway + 10, 100);
    ctx.lineTo(lx + sway - 10, 100);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 236, 186, 0.98)';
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
  const g = ctx.createRadialGradient(width / 2, height / 2, height * 0.42, width / 2, height / 2, height * 1.0);
  g.addColorStop(0, 'rgba(0, 0, 0, 0)');
  g.addColorStop(1, 'rgba(12, 20, 30, 0.32)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, width, height);
}
