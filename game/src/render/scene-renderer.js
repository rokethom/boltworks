// Draws the simulation: goal zones, terrain, every body with its material, the
// joints between them, the ghost of the part being placed, and the effect layer.
// The camera is a world-space rectangle fitted into the canvas.

import { COLORS } from '../tuning-and-materials.js';
import { paintPolygon, paintWheel, paintBalloon, paintBomb, paintBall } from './part-painters.js';
import { drawBackdrop, drawTrussFrame, drawGrid, drawVignette } from './workshop-backdrop.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = canvas.width;
    this.height = canvas.height;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  /** Camera that fits `view.w` world units across the canvas, centred on view.x/y. */
  cameraFor(view) {
    const scale = this.width / view.w;
    const halfH = this.height / (2 * scale);
    return { x: view.x, y: view.y, w: view.w, h: halfH * 2, scale };
  }

  toScreen(camera, p) {
    return {
      x: (p.x - camera.x) * camera.scale + this.width / 2,
      y: (p.y - camera.y) * camera.scale + this.height / 2,
    };
  }

  toWorld(camera, p) {
    return {
      x: (p.x - this.width / 2) / camera.scale + camera.x,
      y: (p.y - this.height / 2) / camera.scale + camera.y,
    };
  }

  applyCamera(ctx, camera) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.translate(
      this.width / 2 + this.shakeX,
      this.height / 2 + this.shakeY,
    );
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);
  }

  drawBackdropOnly(camera, time) {
    drawBackdrop(this.ctx, this.width, this.height, camera, time);
  }

  drawScene(game, time) {
    const ctx = this.ctx;
    const camera = game.camera;
    this.shakeX = (Math.random() - 0.5) * game.effects.shake;
    this.shakeY = (Math.random() - 0.5) * game.effects.shake;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawBackdrop(ctx, this.width, this.height, camera, time);

    this.applyCamera(ctx, camera);

    if (game.mode === 'build') drawGrid(ctx, camera, this.width, this.height, game.gridSize);
    this.drawGoals(ctx, game, time);
    this.drawTerrain(ctx, game);
    this.drawShadows(ctx, game);
    this.drawBodies(ctx, game);
    this.drawJoints(ctx, game);
    this.drawGhost(ctx, game, time);
    game.effects.draw(ctx);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    drawTrussFrame(ctx, this.width, this.height, time);
    drawVignette(ctx, this.width, this.height);
  }

  drawGoals(ctx, game, time) {
    const level = game.level;
    for (const area of level.goalAreas ?? []) {
      const x = area.x - area.w / 2;
      const y = area.y - area.h;
      const pulse = 0.55 + 0.45 * Math.sin(time * 2.4);
      ctx.save();
      ctx.fillStyle = `rgba(126, 224, 138, ${0.10 + 0.05 * pulse})`;
      ctx.fillRect(x, y, area.w, area.h);
      ctx.strokeStyle = `rgba(154, 240, 160, ${0.55 + 0.35 * pulse})`;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([12, 8]);
      ctx.strokeRect(x, y, area.w, area.h);
      ctx.setLineDash([]);

      // A pennant on the left post marks the landing spot from a distance.
      const poleX = x + 6;
      ctx.strokeStyle = '#cfd8c8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(poleX, area.y + 4);
      ctx.lineTo(poleX, area.y - 62);
      ctx.stroke();
      ctx.fillStyle = '#7ee08a';
      ctx.beginPath();
      ctx.moveTo(poleX, area.y - 62);
      ctx.lineTo(poleX + 34 + Math.sin(time * 3) * 3, area.y - 52);
      ctx.lineTo(poleX, area.y - 42);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(200, 245, 205, 0.85)';
      ctx.font = 'bold 15px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(area.label ?? 'GOAL', area.x, area.y - 76);
      ctx.restore();
    }

    if (level.goalLine) {
      const line = level.goalLine;
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 93, 93, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.moveTo(line.from, line.y);
      ctx.lineTo(line.to, line.y);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255, 140, 140, 0.95)';
      ctx.font = 'bold 14px "Inter", system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(line.label ?? '', line.from, line.y - 10);
      ctx.restore();
    }
  }

  drawTerrain(ctx, game) {
    for (const body of game.world.bodies) {
      if (body.tag !== 'terrain' || body.destroyed) continue;
      const w = body.verts[1].x - body.verts[0].x;
      const h = body.verts[2].y - body.verts[1].y;
      ctx.save();
      ctx.translate(body.pos.x, body.pos.y);
      ctx.rotate(body.angle);
      paintPolygon(ctx, body, w, h);
      // A worked stone lip along the top face.
      ctx.fillStyle = 'rgba(196, 204, 214, 0.22)';
      ctx.fillRect(-w / 2, -h / 2, w, 5);
      ctx.restore();
    }
  }

  drawShadows(ctx, game) {
    ctx.save();
    ctx.fillStyle = 'rgba(6, 9, 14, 0.34)';
    for (const body of game.world.bodies) {
      if (body.destroyed || body.tag === 'terrain') continue;
      ctx.save();
      ctx.translate(body.pos.x + 9, body.pos.y + 13);
      ctx.rotate(body.angle);
      if (body.shape === 'circle') {
        ctx.beginPath();
        ctx.ellipse(0, 0, body.radius * 0.94, body.radius * 0.72, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const w = body.verts[1].x - body.verts[0].x;
        const h = body.verts[2].y - body.verts[1].y;
        ctx.fillRect(-w / 2, -h / 2, w, h);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  drawBodies(ctx, game) {
    for (const body of game.world.bodies) {
      if (body.destroyed || body.tag === 'terrain') continue;
      ctx.save();
      ctx.translate(body.pos.x, body.pos.y);
      ctx.rotate(body.angle);
      if (body.shape === 'circle') {
        if (body.material === 'rubber') paintWheel(ctx, body, body.radius);
        else if (body.material === 'balloon') paintBalloon(ctx, body, body.radius);
        else if (body.material === 'bomb') paintBomb(ctx, body, body.radius);
        else if (body.partType === 'ball' || body.material === 'steel') paintBall(ctx, body, body.radius);
        else {
          ctx.fillStyle = '#8a94a4';
          ctx.beginPath();
          ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const w = body.verts[1].x - body.verts[0].x;
        const h = body.verts[2].y - body.verts[1].y;
        paintPolygon(ctx, body, w, h);
      }
      if (body.hitFlash > 0.02) {
        ctx.globalAlpha = Math.min(0.55, body.hitFlash);
        ctx.fillStyle = '#fff4d8';
        if (body.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, body.radius, 0, Math.PI * 2);
          ctx.fill();
        } else {
          const w = body.verts[1].x - body.verts[0].x;
          const h = body.verts[2].y - body.verts[1].y;
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    // A small marker on the cargo so the player never loses track of it.
    if (game.cargo && !game.cargo.destroyed) {
      const c = game.cargo;
      ctx.save();
      ctx.translate(c.pos.x, c.pos.y);
      ctx.strokeStyle = 'rgba(255, 214, 140, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, 46 + Math.sin(game.time * 3) * 3, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  drawJoints(ctx, game) {
    for (const joint of game.world.joints) {
      if (joint.broken) continue;
      const { pA, pB } = joint.worldAnchors;
      if (joint.kind === 'rope') {
        // A sagging rope with a faint second strand.
        const sag = Math.min(46, Math.abs(pB.x - pA.x) * 0.18) + 6;
        const midX = (pA.x + pB.x) / 2;
        const midY = (pA.y + pB.y) / 2 + sag;
        ctx.strokeStyle = 'rgba(214, 186, 132, 0.92)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(pA.x, pA.y);
        ctx.quadraticCurveTo(midX, midY, pB.x, pB.y);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(120, 96, 58, 0.75)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pA.x + 1.5, pA.y);
        ctx.quadraticCurveTo(midX + 1.5, midY, pB.x + 1.5, pB.y);
        ctx.stroke();
        continue;
      }
      const x = (pA.x + pB.x) / 2;
      const y = (pA.y + pB.y) / 2;
      if (joint.kind === 'spring') {
        ctx.strokeStyle = '#9fb0c4';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        for (let i = 0; i <= 10; i += 1) {
          const t = i / 10;
          const px = pA.x + (pB.x - pA.x) * t;
          const py = pA.y + (pB.y - pA.y) * t + (i % 2 === 0 ? -4 : 4);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        continue;
      }
      if (joint.kind === 'hinge') {
        // A hinge draws its allowed arc: the part can fold inside these spokes.
        ctx.save();
        ctx.translate(x, y);
        ctx.strokeStyle = 'rgba(255, 180, 84, 0.9)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 22, -joint.maxAngle + joint.a.angle, joint.maxAngle + joint.a.angle);
        ctx.stroke();
        ctx.fillStyle = '#e8c88a';
        ctx.strokeStyle = '#3a3830';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(0, 0, 6, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        continue;
      }
      // Bolt or weld: a plate with a rivet, sized to the parts it holds.
      const r = joint.weld ? 9 : 7;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(game.time * (joint.maxTorque > 0 ? 6 : 0));
      ctx.fillStyle = joint.weld ? '#c8b98d' : '#b9c4d1';
      ctx.strokeStyle = '#2a3038';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#40484f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, 0);
      ctx.lineTo(r * 0.55, 0);
      ctx.moveTo(0, -r * 0.55);
      ctx.lineTo(0, r * 0.55);
      ctx.stroke();
      if (joint.maxTorque > 0) {
        ctx.strokeStyle = '#ffb454';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, r + 3, 0.4, 2.6);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawGhost(ctx, game, time) {
    if (game.mode !== 'build' || !game.ghost) return;
    const g = game.ghost;
    ctx.save();
    ctx.globalAlpha = g.valid ? 0.72 : 0.35;
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    if (g.shape === 'circle') {
      const body = { material: g.material, id: 0 };
      if (g.material === 'rubber') paintWheel(ctx, body, g.radius);
      else if (g.material === 'balloon') paintBalloon(ctx, body, g.radius);
      else if (g.material === 'bomb') paintBomb(ctx, body, g.radius);
    } else {
      paintPolygon(ctx, { material: g.material, id: 3 }, g.w, g.h);
    }
    ctx.setLineDash([7, 5]);
    ctx.strokeStyle = g.valid ? 'rgba(174, 240, 170, 0.9)' : 'rgba(255, 120, 120, 0.9)';
    ctx.lineWidth = 2;
    if (g.shape === 'circle') {
      ctx.beginPath();
      ctx.arc(0, 0, g.radius + 4, 0, Math.PI * 2);
      ctx.stroke();
    } else {
      ctx.strokeRect(-g.w / 2 - 4, -g.h / 2 - 4, g.w + 8, g.h + 8);
    }
    ctx.restore();
  }

  drawBanner(ctx, text, sub, color, t) {
    ctx.save();
    const y = this.height * 0.26;
    ctx.globalAlpha = Math.min(1, t * 3);
    ctx.fillStyle = 'rgba(10, 14, 20, 0.72)';
    const w = Math.min(760, 300 + text.length * 26);
    ctx.fillRect(this.width / 2 - w / 2, y - 56, w, 112);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.strokeRect(this.width / 2 - w / 2, y - 56, w, 112);
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = 'bold 46px "Inter", system-ui, sans-serif';
    ctx.fillText(text, this.width / 2, y + 8);
    if (sub) {
      ctx.fillStyle = 'rgba(240, 236, 226, 0.85)';
      ctx.font = '18px "Inter", system-ui, sans-serif';
      ctx.fillText(sub, this.width / 2, y + 40);
    }
    ctx.restore();
  }
}
