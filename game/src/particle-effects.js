// Particles and screen-level effects. Everything here is cosmetic: dust when parts
// hit hard, shards when a joint snaps, blast rings for charges, confetti when a
// challenge is cleared, and a light camera shake that ties them together.

import { makeRng, rand } from './seeded-random.js';

const rng = makeRng(1337);

export class Effects {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.flashes = [];
    this.shake = 0;
    this.shakeTime = 0;
  }

  clear() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.flashes.length = 0;
    this.shake = 0;
    this.shakeTime = 0;
  }

  /** Dust and chips where two parts met. Strength 0..1 from the impact speed. */
  impact(x, y, strength, normal) {
    const count = Math.round(2 + strength * 10);
    for (let i = 0; i < count; i += 1) {
      const spread = 0.9;
      const a = Math.atan2(-normal.y, -normal.x) + rand(rng, -spread, spread);
      const speed = rand(rng, 30, 180) * (0.4 + strength);
      this.particles.push({
        kind: 'dust',
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - rand(rng, 0, 40),
        life: rand(rng, 0.35, 0.9),
        maxLife: 0.9,
        size: rand(rng, 2.5, 7) * (0.7 + strength),
        color: '#cdbfa8',
      });
    }
  }

  /** Shards of a broken joint or a shattered charge. */
  shards(x, y, count, color = '#b9a480') {
    for (let i = 0; i < count; i += 1) {
      const a = rand(rng, 0, Math.PI * 2);
      const speed = rand(rng, 90, 360);
      this.particles.push({
        kind: 'shard',
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 60,
        life: rand(rng, 0.5, 1.1),
        maxLife: 1.1,
        size: rand(rng, 2, 5),
        spin: rand(rng, -12, 12),
        angle: rand(rng, 0, Math.PI),
        color,
      });
    }
  }

  blast(x, y, radius) {
    this.rings.push({ x, y, r: 12, maxR: radius, life: 0.55, maxLife: 0.55 });
    for (let i = 0; i < 26; i += 1) {
      const a = rand(rng, 0, Math.PI * 2);
      const speed = rand(rng, 140, 520);
      this.particles.push({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: rand(rng, 0.2, 0.6),
        maxLife: 0.6,
        size: rand(rng, 1.5, 3.6),
        color: i % 3 === 0 ? '#fff0b0' : '#ff9a3d',
      });
    }
    for (let i = 0; i < 16; i += 1) {
      const a = rand(rng, 0, Math.PI * 2);
      const speed = rand(rng, 40, 160);
      this.particles.push({
        kind: 'dust',
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed - 30,
        life: rand(rng, 0.6, 1.4),
        maxLife: 1.4,
        size: rand(rng, 8, 20),
        color: '#6b6259',
      });
    }
    this.flashes.push({ x, y, life: 0.18, maxLife: 0.18, radius });
    this.shake = Math.max(this.shake, 16);
    this.shakeTime = 0.5;
  }

  confetti(x, y, count = 90) {
    const colors = ['#ffb454', '#7ee08a', '#8fd0ff', '#ff8f8f', '#f5e6c8'];
    for (let i = 0; i < count; i += 1) {
      const a = rand(rng, -Math.PI * 0.9, -Math.PI * 0.1);
      const speed = rand(rng, 220, 560);
      this.particles.push({
        kind: 'confetti',
        x,
        y,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: rand(rng, 1.6, 2.8),
        maxLife: 2.8,
        size: rand(rng, 3, 7),
        spin: rand(rng, -10, 10),
        angle: rand(rng, 0, Math.PI),
        color: colors[Math.floor(rand(rng, 0, colors.length)) % colors.length],
      });
    }
  }

  update(dt, gravity = 900) {
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const p = this.particles[i];
      p.life -= dt;
      if (p.life <= 0) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.kind === 'confetti') {
        p.vy += gravity * 0.22 * dt;
        p.vx *= 1 - 1.1 * dt;
      } else if (p.kind === 'dust') {
        p.vy += gravity * 0.08 * dt;
        p.vx *= 1 - 2.2 * dt;
        p.vy *= 1 - 1.4 * dt;
      } else {
        p.vy += gravity * dt;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.spin) p.angle += p.spin * dt;
    }
    for (let i = this.rings.length - 1; i >= 0; i -= 1) {
      const r = this.rings[i];
      r.life -= dt;
      r.r += (r.maxR - r.r) * Math.min(1, dt * 9);
      if (r.life <= 0) this.rings.splice(i, 1);
    }
    for (let i = this.flashes.length - 1; i >= 0; i -= 1) {
      const f = this.flashes[i];
      f.life -= dt;
      if (f.life <= 0) this.flashes.splice(i, 1);
    }
    if (this.shakeTime > 0) {
      this.shakeTime -= dt;
      this.shake *= 0.88;
    } else {
      this.shake = 0;
    }
  }

  draw(ctx) {
    // Blast rings first so sparks read on top of them.
    for (const r of this.rings) {
      const t = 1 - r.life / r.maxLife;
      ctx.strokeStyle = `rgba(255, 186, 108, ${0.75 * (1 - t)})`;
      ctx.lineWidth = 6 * (1 - t) + 1;
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
      ctx.stroke();
    }
    for (const f of this.flashes) {
      const t = 1 - f.life / f.maxLife;
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius * (0.5 + t));
      g.addColorStop(0, `rgba(255, 236, 190, ${0.85 * (1 - t)})`);
      g.addColorStop(1, 'rgba(255, 160, 60, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.radius * (0.5 + t), 0, Math.PI * 2);
      ctx.fill();
    }
    for (const p of this.particles) {
      const fade = Math.max(0, Math.min(1, p.life / (p.maxLife * 0.6)));
      ctx.globalAlpha = fade;
      if (p.kind === 'shard' || p.kind === 'confetti') {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.angle);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
        ctx.restore();
      } else if (p.kind === 'spark') {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.7, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = p.color;
        ctx.globalAlpha = fade * 0.5;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }
}
