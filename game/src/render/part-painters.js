// Material painting: every body is filled with its own material, then detailed with
// grain, rivets, treads or stencils so wood reads as wood and steel reads as steel.
// The detail is derived from the body's id, so it is stable from frame to frame.

import { MATERIALS } from '../tuning-and-materials.js';
import { makeRng } from '../seeded-random.js';

/** Fill a path with the material's base palette plus a soft vertical light gradient. */
function baseFill(ctx, material, w, h) {
  const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
  g.addColorStop(0, material.fill);
  g.addColorStop(0.55, material.fill);
  g.addColorStop(1, material.fillDark);
  ctx.fillStyle = g;
  ctx.fill();
}

function woodGrain(ctx, rng, w, h) {
  ctx.strokeStyle = MATERIALS.wood.grain;
  ctx.lineWidth = 1;
  const lines = Math.max(2, Math.round(h / 6));
  for (let i = 0; i < lines; i += 1) {
    const y = -h / 2 + (h / (lines + 1)) * (i + 1) + (rng() - 0.5) * 2;
    ctx.beginPath();
    ctx.moveTo(-w / 2, y);
    const wobble = (rng() - 0.5) * h * 0.18;
    ctx.bezierCurveTo(-w / 6, y + wobble, w / 6, y - wobble, w / 2, y);
    ctx.stroke();
  }
  // Knots and nail heads at the ends of the plank.
  ctx.fillStyle = 'rgba(40, 24, 10, 0.5)';
  ctx.beginPath();
  ctx.ellipse(w * 0.28, h * 0.12, 2.4, 1.4, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(230, 230, 235, 0.55)';
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(sx * (w / 2 - 5), sy * (h / 2 - 4), 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function steelDetail(ctx, rng, w, h) {
  ctx.strokeStyle = MATERIALS.steel.grain;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, -h * 0.22);
  ctx.lineTo(w / 2 - 2, -h * 0.22);
  ctx.stroke();
  // Rivet line down the middle of the beam.
  ctx.fillStyle = '#cfd8e3';
  const count = Math.max(2, Math.round(w / 26));
  for (let i = 0; i < count; i += 1) {
    const x = -w / 2 + (w / (count + 1)) * (i + 1);
    ctx.beginPath();
    ctx.arc(x, 0, 1.9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(30, 36, 44, 0.55)';
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, h * 0.3);
  ctx.lineTo(w / 2 - 2, h * 0.3);
  ctx.stroke();
}

function stoneSpeckle(ctx, rng, w, h) {
  ctx.fillStyle = MATERIALS.stone.grain;
  const dots = Math.round((w * h) / 260);
  for (let i = 0; i < dots; i += 1) {
    const x = (rng() - 0.5) * w;
    const y = (rng() - 0.5) * h;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  ctx.strokeStyle = 'rgba(20, 20, 18, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, h * 0.24);
  ctx.lineTo(w / 2 - 3, h * 0.24 + (rng() - 0.5) * 2);
  ctx.stroke();
}

function cargoDetail(ctx, rng, w, h) {
  ctx.strokeStyle = 'rgba(60, 38, 6, 0.75)';
  ctx.lineWidth = 2;
  const inset = 4;
  ctx.strokeRect(-w / 2 + inset, -h / 2 + inset, w - inset * 2, h - inset * 2);
  ctx.beginPath();
  ctx.moveTo(-w / 2 + inset, -h / 2 + inset);
  ctx.lineTo(w / 2 - inset, h / 2 - inset);
  ctx.moveTo(w / 2 - inset, -h / 2 + inset);
  ctx.lineTo(-w / 2 + inset, h / 2 - inset);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 246, 214, 0.75)';
  ctx.font = 'bold 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CARGO', 0, 0);
}

/** A lattice truss: top and bottom chords joined by a zigzag web of diagonals. */
function trussDetail(ctx, w, h) {
  const half = h / 2;
  ctx.strokeStyle = 'rgba(40, 50, 62, 0.85)';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, -half + 3);
  ctx.lineTo(w / 2 - 3, -half + 3);
  ctx.moveTo(-w / 2 + 3, half - 3);
  ctx.lineTo(w / 2 - 3, half - 3);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(225, 236, 246, 0.55)';
  ctx.lineWidth = 1.4;
  const bays = Math.max(3, Math.round(w / 30));
  ctx.beginPath();
  for (let i = 0; i < bays; i += 1) {
    const x0 = -w / 2 + (w / bays) * i;
    const x1 = -w / 2 + (w / bays) * (i + 1);
    ctx.moveTo(x0, -half + 3);
    ctx.lineTo(x1, half - 3);
    ctx.moveTo(x1, -half + 3);
    ctx.lineTo(x0, half - 3);
  }
  ctx.stroke();
  ctx.fillStyle = '#e6edf4';
  for (let i = 0; i <= bays; i += 1) {
    const x = -w / 2 + (w / bays) * i;
    ctx.beginPath();
    ctx.arc(x, -half + 3, 1.8, 0, Math.PI * 2);
    ctx.arc(x, half - 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** A foam pad: quilted blocks with a bright stitched rim. */
function foamDetail(ctx, w, h) {
  ctx.strokeStyle = 'rgba(79, 111, 99, 0.6)';
  ctx.lineWidth = 1;
  const cells = Math.max(2, Math.round(w / 20));
  for (let i = 1; i < cells; i += 1) {
    const x = -w / 2 + (w / cells) * i;
    ctx.beginPath();
    ctx.moveTo(x, -h / 2 + 2);
    ctx.lineTo(x, h / 2 - 2);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([3, 3]);
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 3, 0);
  ctx.lineTo(w / 2 - 3, 0);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** An ice block: bright pane with fracture lines and a cold sheen. */
function iceDetail(ctx, rng, w, h) {
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
  ctx.lineWidth = 1.1;
  for (let i = 0; i < 4; i += 1) {
    const x0 = (rng() - 0.5) * w;
    const y0 = (rng() - 0.5) * h;
    ctx.beginPath();
    ctx.moveTo(x0, y0);
    ctx.lineTo(x0 + (rng() - 0.5) * w * 0.7, y0 + (rng() - 0.5) * h * 0.8);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, -h / 2 + 2);
  ctx.lineTo(-w / 2 + w * 0.38, -h / 2 + 2);
  ctx.lineTo(-w / 2 + 2, -h / 2 + h * 0.55);
  ctx.closePath();
  ctx.fill();
}

/** Paint one polygon body: base fill, material detail and a lit edge. */
export function paintPolygon(ctx, body, w, h) {
  const material = MATERIALS[body.material] ?? MATERIALS.wood;
  const rng = makeRng(body.id * 7919 + 13);
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  baseFill(ctx, material, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-w / 2, -h / 2, w, h);
  ctx.clip();
  if (body.material === 'wood') woodGrain(ctx, rng, w, h);
  else if (body.partType === 'truss') trussDetail(ctx, w, h);
  else if (body.material === 'steel') steelDetail(ctx, rng, w, h);
  else if (body.material === 'stone') stoneSpeckle(ctx, rng, w, h);
  else if (body.material === 'cargo') cargoDetail(ctx, rng, w, h);
  else if (body.material === 'foam') foamDetail(ctx, w, h);
  else if (body.material === 'ice') iceDetail(ctx, rng, w, h);
  ctx.restore();

  ctx.strokeStyle = material.edge;
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Top light so the part has a lit face when it is upright.
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-w / 2 + 2, -h / 2 + 1.5);
  ctx.lineTo(w / 2 - 2, -h / 2 + 1.5);
  ctx.stroke();
}

/** Paint a wheel: tyre wall, tread blocks, hub and spokes. */
export function paintWheel(ctx, body, radius) {
  const material = MATERIALS[body.material] ?? MATERIALS.rubber;
  const g = ctx.createRadialGradient(-radius * 0.3, -radius * 0.35, radius * 0.1, 0, 0, radius);
  g.addColorStop(0, material.fill);
  g.addColorStop(1, material.fillDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = material.edge;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(160, 175, 195, 0.30)';
  ctx.lineWidth = 2;
  const treads = 12;
  for (let i = 0; i < treads; i += 1) {
    const a = (i / treads) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * radius * 0.78, Math.sin(a) * radius * 0.78);
    ctx.lineTo(Math.cos(a) * radius * 0.95, Math.sin(a) * radius * 0.95);
    ctx.stroke();
  }

  ctx.fillStyle = '#b9c4d1';
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#4b5563';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * radius * 0.3, Math.sin(a) * radius * 0.3);
    ctx.lineTo(Math.cos(a) * radius * 0.62, Math.sin(a) * radius * 0.62);
  }
  ctx.stroke();
}

/** Paint a steel ball: forged sphere with a bright rim and a cast seam. */
export function paintBall(ctx, body, radius) {
  const material = MATERIALS[body.material] ?? MATERIALS.steel;
  const g = ctx.createRadialGradient(-radius * 0.34, -radius * 0.38, radius * 0.08, 0, 0, radius);
  g.addColorStop(0, '#eef3f8');
  g.addColorStop(0.45, material.fill);
  g.addColorStop(1, material.fillDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = material.edge;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(40, 50, 62, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, radius * 0.86, radius * 0.28, 0.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.75)';
  ctx.beginPath();
  ctx.arc(-radius * 0.34, -radius * 0.4, radius * 0.16, 0, Math.PI * 2);
  ctx.fill();
}

/** Paint the balloon bag: a stitched envelope with panel seams and highlight. */
export function paintBalloon(ctx, body, radius) {
  const material = MATERIALS.balloon;
  const g = ctx.createRadialGradient(-radius * 0.35, -radius * 0.4, radius * 0.15, 0, 0, radius);
  g.addColorStop(0, '#e8756c');
  g.addColorStop(0.7, material.fill);
  g.addColorStop(1, material.fillDark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(70, 20, 18, 0.55)';
  ctx.lineWidth = 1.2;
  for (let i = -2; i <= 2; i += 1) {
    const x = (i / 2.6) * radius;
    ctx.beginPath();
    ctx.ellipse(0, 0, Math.abs(x) + 1, radius * 0.98, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.strokeStyle = material.edge;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.stroke();
}

/** Paint a bomb: dark iron ball with a lit fuse and a warning band. */
export function paintBomb(ctx, body, radius) {
  const g = ctx.createRadialGradient(-radius * 0.3, -radius * 0.3, 1, 0, 0, radius);
  g.addColorStop(0, '#4a5158');
  g.addColorStop(1, '#16191d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b0d10';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Warning band in hazard yellow.
  ctx.strokeStyle = '#f2c14e';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 0.62, -0.5, Math.PI - 0.1);
  ctx.stroke();
  // Fuse.
  ctx.strokeStyle = '#8a6a3a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(radius * 0.2, -radius * 0.85);
  ctx.quadraticCurveTo(radius * 0.7, -radius * 1.4, radius * 0.95, -radius * 0.9);
  ctx.stroke();
  ctx.fillStyle = '#ffb454';
  ctx.beginPath();
  ctx.arc(radius * 0.95, -radius * 0.9, 2.2, 0, Math.PI * 2);
  ctx.fill();
}
