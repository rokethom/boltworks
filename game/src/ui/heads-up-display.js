// Heads-up display: the challenge card with its goal, budget and clock; the run
// status with its buttons; the chapter chips along the top; the hint line and the
// result banner. Buttons report their rectangles so the game's click handler can
// route a press.

import { COLORS } from '../tuning-and-materials.js';
import { LEVELS } from '../level-definitions.js';

const PAD = 18;
const CARD_W = 338;
const CARD_H = 176;
const STATUS_W = 296;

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
    const bw = 84;
    const bh = 32;
    const x = width - PAD - STATUS_W + 16;
    const y = PAD + 56 + 78;
    return [
      { id: 'run', label: 'RUN', x, y, w: bw, h: bh },
      { id: 'reset', label: 'RESET', x: x + bw + 8, y, w: bw, h: bh },
      { id: 'next', label: 'NEXT', x: x + (bw + 8) * 2, y, w: bw, h: bh },
    ];
  }

  hitTest(x, y, width, height) {
    for (const b of this.layoutButtons(width)) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
    }
    for (const c of this.chipRects(width)) {
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return `level:${c.id}`;
    }
    return null;
  }

  chipRects(width) {
    const w = 74;
    const gap = 5;
    const total = LEVELS.length * w + (LEVELS.length - 1) * gap;
    const x0 = (width - total) / 2;
    return LEVELS.map((level, i) => ({
      id: level.id,
      label: level.chip ?? level.name,
      x: x0 + i * (w + gap),
      y: 14,
      w,
      h: 26,
    }));
  }

  draw(ctx, width, height, game) {
    this.drawChallengeCard(ctx, game);
    this.drawStatus(ctx, width, game);
    this.drawChips(ctx, width, game);
    this.drawHints(ctx, width, height, game);
    this.drawResultBanner(ctx, width, game);
  }

  drawChallengeCard(ctx, game) {
    const level = game.level;
    const x = PAD;
    const y = PAD + 38;
    panel(ctx, x, y, CARD_W, CARD_H);
    ctx.save();
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.accent;
    ctx.font = 'bold 11px "Inter", system-ui, sans-serif';
    ctx.fillText(level.subtitle.toUpperCase(), x + 16, y + 26);

    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 24px "Inter", system-ui, sans-serif';
    ctx.fillText(level.name, x + 16, y + 56, CARD_W - 32);

    ctx.fillStyle = 'rgba(232, 227, 214, 0.88)';
    ctx.font = '13px "Inter", system-ui, sans-serif';
    wrapText(ctx, level.goal, x + 16, y + 80, CARD_W - 32, 17);

    // Budget pips: spent parts as solid squares, free ones as outlines.
    const budgetY = y + CARD_H - 24;
    ctx.fillStyle = 'rgba(210, 204, 192, 0.62)';
    ctx.font = 'bold 10px "Inter", system-ui, sans-serif';
    ctx.fillText('PARTS', x + 16, budgetY - 8);
    const maxPips = Math.min(level.free ? 12 : level.budget, 12);
    for (let i = 0; i < maxPips; i += 1) {
      const used = i < game.partsUsed;
      ctx.fillStyle = used ? COLORS.accent : 'rgba(255, 255, 255, 0.15)';
      ctx.beginPath();
      ctx.roundRect(x + 16 + i * 13, budgetY, 8, 10, 2);
      ctx.fill();
    }
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 13px "Inter", system-ui, sans-serif';
    const left = level.free ? '∞' : `${Math.max(0, level.budget - game.partsUsed)}`;
    ctx.fillText(`${left} left`, x + 16 + maxPips * 13 + 8, budgetY + 10);

    // The clock, right-aligned on the budget row.
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(210, 204, 192, 0.62)';
    ctx.font = 'bold 10px "Inter", system-ui, sans-serif';
    const clock = level.timeLimit
      ? (game.mode === 'play'
        ? `CLOCK ${Math.max(0, level.timeLimit - game.time).toFixed(1)}s`
        : `CLOCK ${level.timeLimit}s`)
      : 'FREE BUILD';
    ctx.fillText(clock, x + CARD_W - 16, budgetY + 10);
    ctx.restore();
  }

  drawStatus(ctx, width, game) {
    const w = STATUS_W;
    const x = width - PAD - w;
    const y = PAD + 38;
    panel(ctx, x, y, w, 122);

    ctx.save();
    ctx.textAlign = 'left';
    const mode = game.mode === 'build' ? 'BUILDING' : game.result ? 'FINISHED' : 'SIMULATING';
    ctx.fillStyle = game.mode === 'build' ? COLORS.accent : game.result ? COLORS.good : '#8fd0ff';
    ctx.font = 'bold 11px "Inter", system-ui, sans-serif';
    ctx.fillText(mode, x + 16, y + 24);

    ctx.fillStyle = 'rgba(220, 214, 202, 0.6)';
    ctx.font = '11px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`t ${game.time.toFixed(1)}s · ${game.hitsLeft} shoves`, x + w - 16, y + 24);

    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.ink;
    ctx.font = 'bold 16px "Inter", system-ui, sans-serif';
    const readout = game.result?.reason ?? game.status?.readout ?? '';
    ctx.fillText(readout, x + 16, y + 52);

    // Progress bar toward the challenge's own measure.
    const barX = x + 16;
    const barY = y + 64;
    const barW = w - 32;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 9, 4);
    ctx.fill();
    const pct = Math.max(0, Math.min(1, game.result ? 1 : (game.status?.progress ?? 0)));
    if (pct > 0) {
      const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
      grad.addColorStop(0, COLORS.accent);
      grad.addColorStop(1, game.result?.status === 'cleared' ? COLORS.good : COLORS.accentHot);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(barX, barY, Math.max(6, barW * pct), 9, 4);
      ctx.fill();
    }

    for (const b of this.layoutButtons(width)) {
      const primary = b.id === 'run' && game.mode === 'build';
      ctx.fillStyle = primary ? COLORS.accent : 'rgba(255, 255, 255, 0.10)';
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = primary ? '#1b1f27' : COLORS.ink;
      ctx.font = 'bold 12px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.id === 'run' ? (game.mode === 'build' ? '▶ RUN' : '❚❚ BUILD') : b.label, b.x + b.w / 2, b.y + 21);
    }
    ctx.restore();
  }

  drawChips(ctx, width, game) {
    ctx.save();
    for (const chip of this.chipRects(width)) {
      const active = chip.id === game.level.id;
      ctx.fillStyle = active ? 'rgba(255, 180, 84, 0.94)' : 'rgba(16, 24, 34, 0.72)';
      ctx.beginPath();
      ctx.roundRect(chip.x, chip.y, chip.w, chip.h, 7);
      ctx.fill();
      ctx.strokeStyle = active ? 'rgba(255, 232, 190, 0.95)' : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = active ? '#1b1f27' : 'rgba(232, 226, 214, 0.82)';
      ctx.font = 'bold 10px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(chip.label, chip.x + chip.w / 2, chip.y + 17);
    }
    ctx.restore();
  }

  drawHints(ctx, width, height, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(44, 56, 70, 0.72)';
    ctx.font = '11px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'left';
    const tips = game.mode === 'build'
      ? 'CLICK place · wheel/R rotate · right-click scrap · 1-9 parts · Z X C V B F links · SPACE run'
      : 'CLICK shove a part (3 per run) · SPACE back to build · N next chapter';
    ctx.fillText(tips, PAD + 2, height - 110);
    ctx.restore();
  }

  drawResultBanner(ctx, width, game) {
    if (!game.result) return;
    const cleared = game.result.status === 'cleared';
    const t = Math.min(1, Math.max(0, game.resultTime) * 3);
    ctx.save();
    ctx.globalAlpha = t;
    const w = 430;
    const h = 96;
    const x = (width - w) / 2;
    const y = PAD + 38;
    ctx.fillStyle = 'rgba(12, 18, 26, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 16);
    ctx.fill();
    ctx.strokeStyle = cleared ? 'rgba(110, 224, 138, 0.95)' : 'rgba(255, 110, 110, 0.92)';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = cleared ? COLORS.good : COLORS.danger;
    ctx.font = 'bold 34px "Inter", system-ui, sans-serif';
    ctx.fillText(cleared ? 'CHALLENGE CLEAR' : 'BUILD FAILED', width / 2, y + 42);
    ctx.fillStyle = 'rgba(240, 235, 224, 0.92)';
    ctx.font = '14px "Inter", system-ui, sans-serif';
    ctx.fillText(game.result.reason ?? '', width / 2, y + 65);
    ctx.fillStyle = 'rgba(255, 180, 84, 0.95)';
    ctx.font = 'bold 11px "Inter", system-ui, sans-serif';
    ctx.fillText(cleared ? 'SPACE run again · NEXT for the next chapter' : 'SPACE back to the bench and rebuild', width / 2, y + 84);
    ctx.restore();
  }
}
