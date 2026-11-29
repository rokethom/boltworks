// The part palette along the bottom of the screen: one cell per tool with an icon,
// its cost in budget pips, and its hotkey. Also owns the hit test the game uses to
// tell a click on the bar from a click in the world.

import { COLORS } from '../tuning-and-materials.js';
import { PARTS, LINKERS, TOOL_ORDER } from '../part-catalogue.js';
import { MATERIALS } from '../tuning-and-materials.js';

const CELL_W = 78;
const CELL_H = 76;
const GAP = 6;
const BAR_BOTTOM_MARGIN = 12;

/** Small vector drawings for each tool, in a 44x44 box centred on (cx, cy). */
function drawIcon(ctx, id, cx, cy, active) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.76, 0.76);
  const stroke = active ? '#20242c' : '#e8e2d4';
  const mat = (name) => MATERIALS[name] ?? MATERIALS.wood;
  switch (id) {
    case 'plank': {
      ctx.rotate(-0.18);
      ctx.fillStyle = mat('wood').fill;
      ctx.strokeStyle = mat('wood').edge;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-19, -6, 38, 12);
      ctx.strokeRect(-19, -6, 38, 12);
      ctx.strokeStyle = mat('wood').grain;
      ctx.beginPath();
      ctx.moveTo(-18, -1);
      ctx.lineTo(18, 1);
      ctx.stroke();
      break;
    }
    case 'beam': {
      ctx.fillStyle = mat('steel').fill;
      ctx.strokeStyle = mat('steel').edge;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-21, -5, 42, 10);
      ctx.strokeRect(-21, -5, 42, 10);
      ctx.fillStyle = '#dfe8f2';
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.arc(i * 8, 0, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'truss': {
      ctx.fillStyle = 'rgba(174, 187, 201, 0.35)';
      ctx.fillRect(-21, -7, 42, 14);
      ctx.strokeStyle = mat('steel').edge;
      ctx.lineWidth = 1.6;
      ctx.strokeRect(-21, -7, 42, 14);
      ctx.strokeStyle = '#e6edf4';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 4; i += 1) {
        const x0 = -21 + i * 10.5;
        const x1 = x0 + 10.5;
        ctx.moveTo(x0, -6);
        ctx.lineTo(x1, 6);
        ctx.moveTo(x1, -6);
        ctx.lineTo(x0, 6);
      }
      ctx.stroke();
      break;
    }
    case 'block': {
      ctx.fillStyle = mat('stone').fill;
      ctx.strokeStyle = mat('stone').edge;
      ctx.lineWidth = 1.4;
      ctx.fillRect(-12, -12, 24, 24);
      ctx.strokeRect(-12, -12, 24, 24);
      ctx.fillStyle = mat('stone').grain;
      for (let i = 0; i < 8; i += 1) ctx.fillRect(-10 + (i * 7) % 20, -9 + (i * 5) % 18, 1.6, 1.6);
      break;
    }
    case 'ball': {
      const g = ctx.createRadialGradient(-5, -6, 2, 0, 0, 16);
      g.addColorStop(0, '#eef3f8');
      g.addColorStop(0.45, '#aebbc9');
      g.addColorStop(1, '#6b7787');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#3d454f';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.strokeStyle = 'rgba(40, 50, 62, 0.5)';
      ctx.beginPath();
      ctx.ellipse(0, 0, 12, 4, 0.2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.beginPath();
      ctx.arc(-5, -6, 2.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wheel': {
      ctx.fillStyle = mat('rubber').fill;
      ctx.beginPath();
      ctx.arc(0, 0, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = mat('rubber').edge;
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.strokeStyle = '#b9c4d1';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        const a = (i / 5) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * 10, Math.sin(a) * 10);
        ctx.stroke();
      }
      ctx.fillStyle = '#cfd8e3';
      ctx.beginPath();
      ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pad': {
      ctx.fillStyle = mat('foam').fill;
      ctx.strokeStyle = mat('foam').edge;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(-19, -8, 38, 16, 5);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.8)';
      ctx.lineWidth = 1;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(-16, 0);
      ctx.lineTo(16, 0);
      ctx.stroke();
      ctx.setLineDash([]);
      break;
    }
    case 'balloon': {
      const g = ctx.createRadialGradient(-4, -6, 2, 0, 0, 16);
      g.addColorStop(0, '#f08a7f');
      g.addColorStop(1, '#a8403a');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -3, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c2420';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.strokeStyle = stroke;
      ctx.beginPath();
      ctx.moveTo(-3, 10);
      ctx.lineTo(0, 17);
      ctx.lineTo(3, 10);
      ctx.stroke();
      break;
    }
    case 'bomb': {
      ctx.fillStyle = '#2a2e34';
      ctx.beginPath();
      ctx.arc(0, 2, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#0e1116';
      ctx.lineWidth = 1.3;
      ctx.stroke();
      ctx.strokeStyle = '#f2c14e';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(0, 2, 7, -0.4, Math.PI - 0.2);
      ctx.stroke();
      ctx.strokeStyle = '#8a6a3a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(3, -8);
      ctx.quadraticCurveTo(9, -14, 12, -8);
      ctx.stroke();
      break;
    }
    case 'bolt': {
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-14, 10);
      ctx.lineTo(10, -8);
      ctx.stroke();
      ctx.fillStyle = '#b9c4d1';
      ctx.beginPath();
      ctx.arc(0, 0, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2a3038';
      ctx.lineWidth = 1.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.lineTo(4, 0);
      ctx.stroke();
      break;
    }
    case 'weld': {
      ctx.fillStyle = '#c8b98d';
      ctx.strokeStyle = '#3a3830';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-15, -10, 12, 20);
      ctx.strokeRect(-15, -10, 12, 20);
      ctx.fillRect(3, -10, 12, 20);
      ctx.strokeRect(3, -10, 12, 20);
      ctx.strokeStyle = '#ffd88a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-3, -12);
      ctx.lineTo(-3, 12);
      ctx.stroke();
      break;
    }
    case 'rope': {
      ctx.strokeStyle = '#d6ba84';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-16, -12);
      ctx.quadraticCurveTo(0, 16, 16, -12);
      ctx.stroke();
      ctx.strokeStyle = '#8a6f42';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-16, -10);
      ctx.quadraticCurveTo(0, 18, 16, -10);
      ctx.stroke();
      break;
    }
    case 'hinge': {
      ctx.fillStyle = '#c8b98d';
      ctx.strokeStyle = '#3a3830';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-16, -9, 12, 18);
      ctx.strokeRect(-16, -9, 12, 18);
      ctx.fillRect(8, -9, 12, 18);
      ctx.strokeRect(8, -9, 12, 18);
      ctx.strokeStyle = '#ffb454';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 10, -1.4, 1.4);
      ctx.stroke();
      break;
    }
    case 'spring': {
      ctx.strokeStyle = '#9fb0c4';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 9; i += 1) {
        const x = -18 + i * 4;
        const y = i % 2 === 0 ? -8 : 8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.fillStyle = '#b9c4d1';
      ctx.fillRect(-21, -4, 4, 8);
      ctx.fillRect(17, -4, 4, 8);
      break;
    }
    case 'motor': {
      ctx.fillStyle = '#5e6a7a';
      ctx.strokeStyle = '#2a3038';
      ctx.lineWidth = 1.3;
      ctx.fillRect(-12, -8, 24, 16);
      ctx.strokeRect(-12, -8, 24, 16);
      ctx.fillStyle = '#ffb454';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(12, -5);
      ctx.lineTo(18, -5);
      ctx.moveTo(12, 5);
      ctx.lineTo(18, 5);
      ctx.stroke();
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

export class Toolbar {
  constructor() {
    this.hover = null;
    this.pressed = null;
  }

  cellRect(index, width, height) {
    const total = TOOL_ORDER.length * CELL_W + (TOOL_ORDER.length - 1) * GAP;
    const startX = (width - total) / 2;
    return {
      x: startX + index * (CELL_W + GAP),
      y: height - CELL_H - BAR_BOTTOM_MARGIN,
      w: CELL_W,
      h: CELL_H,
    };
  }

  /** Tool id under a screen point, or null. */
  hitTest(x, y, width, height) {
    for (let i = 0; i < TOOL_ORDER.length; i += 1) {
      const r = this.cellRect(i, width, height);
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return TOOL_ORDER[i];
    }
    return null;
  }

  draw(ctx, width, height, game) {
    const total = TOOL_ORDER.length * CELL_W + (TOOL_ORDER.length - 1) * GAP;
    const startX = (width - total) / 2;
    const barY = height - CELL_H - BAR_BOTTOM_MARGIN;

    // Bar background with a soft top edge so it reads as a panel.
    ctx.save();
    ctx.fillStyle = 'rgba(12, 16, 24, 0.72)';
    ctx.beginPath();
    ctx.roundRect(startX - 14, barY - 12, total + 28, CELL_H + 24, 14);
    ctx.fill();
    ctx.strokeStyle = COLORS.panelEdge;
    ctx.lineWidth = 1;
    ctx.stroke();

    for (let i = 0; i < TOOL_ORDER.length; i += 1) {
      const id = TOOL_ORDER[i];
      const def = PARTS[id] ?? LINKERS[id];
      const r = this.cellRect(i, width, height);
      const active = game.tool === id;
      const affordable = game.canAfford(def.cost);
      const hovered = this.hover === id;

      ctx.fillStyle = active ? COLORS.accent : hovered ? 'rgba(255, 255, 255, 0.10)' : 'rgba(255, 255, 255, 0.045)';
      ctx.beginPath();
      ctx.roundRect(r.x, r.y, r.w, r.h, 10);
      ctx.fill();
      ctx.strokeStyle = active ? 'rgba(255, 214, 150, 0.9)' : 'rgba(255, 255, 255, 0.08)';
      ctx.lineWidth = active ? 2 : 1;
      ctx.stroke();

      ctx.globalAlpha = affordable ? 1 : 0.38;
      drawIcon(ctx, id, r.x + r.w / 2, r.y + 27, active);
      ctx.globalAlpha = 1;

      ctx.textAlign = 'center';
      ctx.fillStyle = active ? '#1b1f27' : '#efe9dc';
      ctx.font = 'bold 9px "Inter", system-ui, sans-serif';
      ctx.fillText(def.name.toUpperCase(), r.x + r.w / 2, r.y + 53, r.w - 6);

      ctx.fillStyle = active ? 'rgba(20, 26, 34, 0.75)' : 'rgba(210, 205, 195, 0.65)';
      ctx.font = '8px "Inter", system-ui, sans-serif';
      ctx.fillText(def.cost > 0 ? `${def.cost} part${def.cost > 1 ? 's' : ''}` : 'free', r.x + r.w / 2, r.y + 66);

      // Hotkey badge.
      ctx.fillStyle = active ? 'rgba(20, 26, 34, 0.85)' : 'rgba(255, 255, 255, 0.16)';
      ctx.beginPath();
      ctx.roundRect(r.x + 5, r.y + 5, 13, 13, 3);
      ctx.fill();
      ctx.fillStyle = active ? '#ffe7bd' : '#cfc9bb';
      ctx.font = 'bold 9px "Inter", system-ui, sans-serif';
      ctx.fillText(def.hotkey.toUpperCase(), r.x + 11.5, r.y + 15);
    }
    ctx.restore();
  }
}
