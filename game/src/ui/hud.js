// Heads-up display: the challenge card, the part budget, the run status with its
// buttons, the chapter chips, the progress bar and the result banner. Buttons report
// their rectangles so the game's click handler can route a press.

import { COLORS } from '../config.js';
import { LEVELS } from '../levels.js';

const PAD = 18;

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(' ');
  let line = '';
  let cursor = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, cursor);
      line = word;
      cursor += lineHeight;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, x, cursor);
  return cursor + lineHeight;
}

function panel(ctx, x, y, w, h, radius = 14) {
  ctx.fillStyle = COLORS.panel;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();
}

export class Hud {
  constructor() {
    this.buttons = [];
  }

  /** Rects of the action buttons for this frame, cached for hit testing. */
  layoutButtons(width) {
    const bw = 92;
    const bh = 34;
    const x = width - PAD - bw * 3 - 12;
    const y = PAD + 74;
    return [
      { id: 'run', label: 'RUN', x, y, w: bw, h: bh },
      { id: 'reset', label: 'RESET', x: x + bw + 6, y, w: bw, h: bh },
      { id: 'next', label: 'NEXT', x: x + (bw + 6) * 2, y, w: bw, h: bh },
    ];
  }

  hitTest(x, y, width, height) {
    for (const b of this.layoutButtons(width)) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    // Chapter chips along the top centre.
    const chips = this.chipRects(width);
    for (const c of chips) {
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return `level:${c.id}`;
    }
    return null;
  }

  chipRects(width) {
    const w = 118;
    const gap = 6;
    const total = LEVELS.length * w + (LEVELS.length - 1) * gap;
    const x0 = (width - total) / 2;
    return LEVELS.map((level, i) => ({
      id: level.id,
      label: level.name,
      x: x0 + i * (w + gap),
      y: 20,
      w,
      h: 26,
    }));
  }

  draw(ctx, width, height, game) {
    this.drawChallengeCard(ctx, game);
    this.drawStatus(ctx, width, game);
    this.drawChips(ctx, width, game);
    this.drawHints(ctx, width, height, game);
    this.drawBanner(ctx, width, height, game);
  }

  drawChallengeCard(ctx, game) {
    const level = game.level;
    const x = PAD;
    const y = PAD;
    const w = 392;
    const h = 168;
    panel(ctx, x, y, w, h);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 11px "Inter", system-ui, sans-serif';
    ctx.fillText(level.subtitle.toUpperCase(), x + 16, y + 26);

    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 26px "Inter", system-ui, sans-serif';
    ctx.fillText(level.name, x + 16, y + 56);

    ctx.fillStyle = 'rgba(226, 220, 208, 0.82)';
    ctx.font = '13px "Inter", system-ui, sans-serif';
    wrapText(ctx, level.goal, x + 16, y + 80, w - 34, 17);

    // Budget pips: spent parts as solid squares, free ones as outlines.
    const budgetY = y + h - 26;
    ctx.fillStyle = 'rgba(200, 195, 185, 0.55)';
    ctx.font = '10px "Inter", system-ui, sans-serif';
    ctx.fillText('PARTS', x + 16, budgetY - 8);
    const maxPips = Math.min(level.budget, 12);
    for (let i = 0; i < maxPips; i += 1) {
      const used = i < game.partsUsed;
      ctx.fillStyle = used ? COLORS.accent : 'rgba(255, 255, 255, 0.13)';
      ctx.beginPath();
      ctx.roundRect(x + 16 + i * 15, budgetY, 10, 10, 2);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 13px "Inter", system-ui, sans-serif';
    ctx.fillText(`${Math.max(0, level.budget - game.partsUsed)}`, x + 16 + maxPips * 15 + 10, budgetY + 10);
    ctx.fillStyle = 'rgba(200, 195, 185, 0.5)';
    ctx.font = '11px "Inter", system-ui, sans-serif';
    ctx.fillText('left', x + 16 + maxPips * 15 + 30, budgetY + 10);
    ctx.restore();
  }

  drawStatus(ctx, width, game) {
    const w = 300;
    const x = width - PAD - w;
    const y = PAD;
    panel(ctx, x, y, w, 122);

    ctx.save();
    ctx.textAlign = 'left';
    const mode = game.mode === 'build' ? 'BUILDING' : game.result ? 'FINISHED' : 'SIMULATING';
    ctx.fillStyle = game.mode === 'build' ? COLORS.accent : game.result ? COLORS.good : '#8fd0ff';
    ctx.font = 'bold 11px "Inter", system-ui, sans-serif';
    ctx.fillText(mode, x + 16, y + 24);

    // Small status dots for gravity/time.
    ctx.fillStyle = 'rgba(210, 205, 195, 0.55)';
    ctx.font = '11px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`t ${game.time.toFixed(1)}s · ${game.hitsLeft} shoves`, x + w - 16, y + 24);

    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 15px "Inter", system-ui, sans-serif';
    const readout = game.result?.reason ?? game.status?.readout ?? '';
    ctx.fillText(readout, x + 16, y + 50);

    // Progress bar toward the challenge's own measure.
    const barX = x + 16;
    const barY = y + 58;
    const barW = w - 32;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.10)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 8, 4);
    ctx.fill();
    const pct = Math.max(0, Math.min(1, game.result ? 1 : (game.status?.progress ?? 0)));
    if (pct > 0) {
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, COLORS.accent);
      grad.addColorStop(1, game.result?.status === 'cleared' ? COLORS.good : COLORS.accentHot);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(6, barW * pct), 8, 4);
      ctx.fill();
    }

    for (const b of this.layoutButtons(width)) {
      const primary = b.id === 'run' && game.mode === 'build';
      ctx.fillStyle = primary ? COLORS.accent : 'rgba(255, 255, 255, 0.09)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = primary ? '#1b1f27' : COLORS.ink;
      ctx.font = 'bold 12px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.id === 'run' ? (game.mode === 'build' ? '▶ RUN' : '❚❚ BUILD') : b.label, b.x + b.w / 2, b.y + 22);
    }
    ctx.restore();
  }

  drawChips(ctx, width, game) {
    ctx.save();
    for (const chip of this.chipRects(width)) {
      const active = chip.id === game.level.id;
      ctx.fillStyle = active ? 'rgba(255, 180, 84, 0.90)' : 'rgba(14, 18, 26, 0.66)';
      ctx.beginPath();
      ctx.roundRect(chip.x, chip.y, chip.w, chip.h, 7);
      ctx.fill();
      ctx.strokeStyle = active ? 'rgba(255, 226, 180, 0.9)' : 'rgba(255, 255, 255, 0.10)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = active ? '#1b1f27' : 'rgba(226, 220, 208, 0.75)';
      ctx.font = 'bold 11px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(chip.label, chip.x + chip.w / 2, chip.y + 17);
    }
    ctx.restore();
  }

  drawHints(ctx, width, height, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(214, 208, 196, 0.55)';
    ctx.font = '11px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    const tips = game.mode === 'build'
      ? 'LEFT CLICK place · R rotate · WHEEL rotate · RIGHT CLICK scrap · SPACE run'
      : 'LEFT CLICK shove a part · SPACE back to build · R restart';
    ctx.fillText(tips, PAD + 2, height - 118);
    ctx.restore();
  }

  drawBanner(ctx, width, height, game) {
    if (!game.result) return;
    const cleared = game.result.status === 'cleared';
    const t = Math.min(1, game.resultTime * 2);
    ctx.save();
    ctx.globalAlpha = t;
    const w = 560;
    const h = 150;
    const x = (width - w) / 2;
    const y = height * 0.24;
    ctx.fillStyle = 'rgba(10, 14, 22, 0.86)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = cleared ? 'rgba(126, 224, 138, 0.85)' : 'rgba(255, 110, 110, 0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = cleared ? COLORS.good : COLORS.danger;
    ctx.font = 'bold 40px "Inter", system-ui, sans-serif';
    ctx.fillText(cleared ? 'CHALLENGE CLEAR' : 'BUILD FAILED', width / 2, y + 62);
    ctx.fillStyle = 'rgba(236, 231, 220, 0.86)';
    ctx.font = '16px "Inter", system-ui, sans-serif';
    ctx.fillText(game.result.reason ?? '', width / 2, y + 92);
    ctx.fillStyle = 'rgba(255, 180, 84, 0.95)';
    ctx.font = 'bold 13px "Inter", system-ui, sans-serif';
    ctx.fillText(cleared ? 'SPACE to run again · NEXT for the next chapter' : 'SPACE to go back and rebuild', width / 2, y + 122);
    ctx.restore();
  }
}
