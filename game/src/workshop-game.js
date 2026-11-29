// The game itself: one simulation, one blueprint and one challenge at a time.
// Build mode places parts and links them; pressing run copies the blueprint back into
// a fresh world and lets gravity take over; the level's check() decides the result.

import { World } from './physics/physics-world.js';
import { BoltJoint, RopeJoint, SpringJoint } from './physics/joint-solver.js';
import { Renderer } from './render/scene-renderer.js';
import { Toolbar } from './ui/part-palette.js';
import { Hud } from './ui/heads-up-display.js';
import { Effects } from './particle-effects.js';
import { Audio } from './sound-effects.js';
import { LEVELS, levelById } from './level-definitions.js';
import { PARTS, LINKERS, TOOL_ORDER, createPart, createCargo, jointStrength } from './part-catalogue.js';
import { COLORS, GRAVITY, MAX_STEPS_PER_FRAME, PHYSICS, STEP } from './tuning-and-materials.js';

const GRID = 24;

export class Game {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    this.renderer = new Renderer(canvas);
    this.toolbar = new Toolbar();
    this.hud = new Hud();
    this.effects = new Effects();
    this.audio = opts.muted ? new Audio() : new Audio();
    if (opts.muted) this.audio.enabled = false;

    this.world = new World({ gravity: GRAVITY, iterations: 10 });
    this.level = LEVELS[0];
    this.blueprint = [];
    this.links = [];
    this.tool = 'plank';
    this.mode = 'build';
    this.pending = null;
    this.result = null;
    this.resultTime = 0;
    this.status = { status: 'running', progress: 0, readout: '' };
    this.partsUsed = 0;
    this.hitsLeft = 3;
    this.time = 0;
    this.holdTimer = 0;
    this.accumulator = 0;
    this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0, inside: false };
    this.ghost = null;
    this.ghostAngle = 0;
    this.gridSize = GRID;
    this.soundOn = !opts.muted;
    this.paused = false;
    this.wireWorld();
    this.loadLevel(opts.level ?? 'ravine');
  }

  wireWorld() {
    this.world.onImpact = (e) => {
      if (!e.b) return;
      this.effects.impact(e.x, e.y, e.strength, e.normal);
      if (this.soundOn) this.audio.impact(e.strength);
    };
    this.world.onJointBreak = (joint) => {
      const { pA, pB } = joint.worldAnchors;
      const x = (pA.x + pB.x) / 2;
      const y = (pA.y + pB.y) / 2;
      this.effects.shards(x, y, 10, joint.kind === 'rope' ? '#d6ba84' : '#b9c4d1');
      if (this.soundOn) this.audio.snap();
    };
  }

  /** Fit the level's camera to the canvas and centre it. */
  fitCamera() {
    this.camera = this.renderer.cameraFor(this.level.view);
  }

  loadLevel(id) {
    this.level = typeof id === 'string' ? levelById(id) : id;
    this.blueprint = [];
    this.links = [];
    this.pending = null;
    this.tool = 'plank';
    this.mode = 'build';
    this.result = null;
    this.resultTime = 0;
    this.partsUsed = 0;
    this.hitsLeft = 3;
    this.holdTimer = 0;
    this.paused = false;
    this.effects.clear();
    this.buildWorld();
    this.fitCamera();
  }

  /** Fresh terrain + cargo from the level definition. */
  buildWorld() {
    this.world = new World({ gravity: GRAVITY, iterations: 10 });
    this.wireWorld();
    const built = this.level.build();
    this.levelState = built;
    for (const body of built.bodies ?? []) this.world.add(body);
    this.cargo = built.cargo ?? null;
    if (this.cargo) this.world.add(this.cargo);
    this.tower = built.tower ?? [];
    this.goalAreas = built.goalAreas ?? [];
  }

  reset() {
    this.effects.clear();
    this.buildWorld();
    this.partsUsed = 0;
    this.hitsLeft = 3;
    this.result = null;
    this.resultTime = 0;
    this.time = 0;
    this.holdTimer = 0;
    // Re-place the blueprint and re-create every link on the fresh bodies.
    const created = [];
    for (const entry of this.blueprint) {
      const body = createPart(entry.type, entry.x, entry.y, entry.angle);
      this.world.add(body);
      created.push(body);
      entry.body = body;
    }
    for (const link of this.links) {
      const a = created[link.a];
      const b = created[link.b];
      if (!a || !b) continue;
      this.makeJoint(link.kind, a, b, { x: link.x, y: link.y });
    }
    this.partsUsed = this.blueprint.reduce((sum, e) => sum + (PARTS[e.type]?.cost ?? 0), 0);
    this.camera = this.renderer.cameraFor(this.level.view);
  }

  /** Build the joint for a link kind at a world anchor. */
  makeJoint(kind, a, b, anchor) {
    const opts = { breakForce: jointStrength(kind === 'motor' ? 'bolt' : kind) };
    if (kind === 'rope') {
      const joint = new RopeJoint(a, b, anchor, { x: anchor.x, y: anchor.y + 4 }, {
        ...opts,
        length: Math.max(24, 26),
      });
      this.world.addJoint(joint);
      return joint;
    }
    if (kind === 'spring') {
      const joint = new SpringJoint(a, b, anchor, {
        x: b.pos.x + (anchor.x - b.pos.x) * 0.5,
        y: b.pos.y + (anchor.y - b.pos.y) * 0.5,
      }, {
        ...opts,
        kind: 'spring',
        restLength: Math.max(26, Math.hypot(b.pos.x - a.pos.x, b.pos.y - a.pos.y)),
        stiffness: PHYSICS.spring.stiffness,
        damping: PHYSICS.spring.damping,
      });
      this.world.addJoint(joint);
      return joint;
    }
    if (kind === 'motor') {
      const joint = new BoltJoint(a, b, anchor, {
        ...opts,
        maxTorque: PHYSICS.motor.torque,
        motorSpeed: PHYSICS.motor.speed,
      });
      this.world.addJoint(joint);
      return joint;
    }
    if (kind === 'hinge') {
      const joint = new BoltJoint(a, b, anchor, {
        ...opts,
        kind: 'hinge',
        minAngle: PHYSICS.hinge.minAngle,
        maxAngle: PHYSICS.hinge.maxAngle,
      });
      this.world.addJoint(joint);
      return joint;
    }
    const joint = new BoltJoint(a, b, anchor, {
      ...opts,
      weld: kind === 'weld',
    });
    this.world.addJoint(joint);
    return joint;
  }

  /** Blueprint index of a body, or -1. */
  indexOf(body) {
    return this.blueprint.findIndex((e) => e.body === body);
  }

  canAfford(cost) {
    return this.level.free || this.partsUsed + cost <= this.level.budget;
  }

  snap(value) {
    return Math.round(value / this.gridSize) * this.gridSize;
  }

  /** Screen point to world point, and refresh the placement ghost. */
  updatePointer(x, y) {
    this.mouse.x = x;
    this.mouse.y = y;
    const world = this.renderer.toWorld(this.camera, { x, y });
    this.mouse.worldX = world.x;
    this.mouse.worldY = world.y;
    this.mouse.inside = true;
    this.refreshGhost();
  }

  refreshGhost() {
    const def = PARTS[this.tool];
    if (this.mode !== 'build' || !def) {
      this.ghost = null;
      return;
    }
    const x = this.snap(this.mouse.worldX);
    const y = this.snap(this.mouse.worldY);
    this.ghost = {
      x,
      y,
      angle: this.ghostAngle,
      shape: def.shape,
      w: def.size.w ?? 0,
      h: def.size.h ?? 0,
      radius: def.size.radius ?? 0,
      material: def.material,
      valid: this.canAfford(def.cost) && !this.overlapsTerrain(x, y),
    };
  }

  /** Keep the build inside the play area: no placing a part inside the terrain. */
  overlapsTerrain(x, y) {
    for (const body of this.world.bodies) {
      if (body.tag !== 'terrain') continue;
      const inside = x > body.aabb.minX - 8 && x < body.aabb.maxX + 8 && y > body.aabb.minY - 8 && y < body.aabb.maxY + 8;
      if (inside) return true;
    }
    return false;
  }

  rotateGhost(step = Math.PI / 12) {
    this.ghostAngle = (this.ghostAngle + step) % (Math.PI * 2);
    if (this.ghost) this.ghost.angle = this.ghostAngle;
  }

  /** Place the selected part, or start/complete a link. */
  clickWorld() {
    if (this.mode === 'play') {
      this.shove();
      return;
    }
    const tool = this.tool;
    const partDef = PARTS[tool];
    if (partDef) {
      if (!this.ghost || !this.ghost.valid) {
        if (this.soundOn) this.audio.click();
        return;
      }
      this.place(tool, this.ghost.x, this.ghost.y, this.ghostAngle);
      this.refreshGhost();
      return;
    }

    // Linkers pick two bodies: the first click, then the second.
    const bodies = this.world.bodiesAt({ x: this.mouse.worldX, y: this.mouse.worldY })
      .filter((b) => b.tag === 'part' || b.tag === 'cargo');
    if (bodies.length === 0) {
      this.pending = null;
      return;
    }
    const hit = bodies[bodies.length - 1];
    if (tool === 'motor' && !hit.isWheel) {
      // The motor wants a wheel first, then the frame it drives.
      this.pending = null;
      return;
    }
    if (!this.pending) {
      this.pending = hit;
      if (this.soundOn) this.audio.bolt();
      return;
    }
    if (this.pending === hit) {
      this.pending = null;
      return;
    }
    if (!this.canAfford(LINKERS[tool].cost)) return;
    // A wheel is bolted at its axle, not at the midpoint between the two centres:
    // otherwise the pin fights the wheel and the cart will not roll.
    const wheel = this.pending.isWheel ? this.pending : hit.isWheel ? hit : null;
    const anchor = wheel && (tool === 'bolt' || tool === 'motor')
      ? { x: wheel.pos.x, y: wheel.pos.y }
      : { x: (this.pending.pos.x + hit.pos.x) / 2, y: (this.pending.pos.y + hit.pos.y) / 2 };
    this.linkBodies(tool, this.pending, hit, anchor);
    this.pending = null;
    if (this.soundOn) this.audio.bolt();
  }

  /** Add a part to the world and the blueprint, spending its cost from the budget. */
  place(type, x, y, angle = 0) {
    const def = PARTS[type];
    if (!def || !this.canAfford(def.cost)) return null;
    const body = createPart(type, x, y, angle);
    this.world.add(body);
    this.blueprint.push({ type, x, y, angle, body });
    this.partsUsed += def.cost;
    if (type === 'balloon') this.ropeBalloonToNearest(body);
    return body;
  }

  /** Connect two placed bodies and remember the link so a rebuild restores it. */
  linkBodies(kind, a, b, anchor) {
    const aIdx = this.indexOf(a);
    const bIdx = this.indexOf(b);
    if (aIdx < 0 || bIdx < 0) return null;
    const cost = LINKERS[kind]?.cost ?? 0;
    if (!this.canAfford(cost)) return null;
    const joint = this.makeJoint(kind, a, b, anchor);
    this.links.push({ kind, a: aIdx, b: bIdx, x: anchor.x, y: anchor.y });
    this.partsUsed += cost;
    return joint;
  }

  /** A lift bag rigs itself to the nearest part below it. */
  ropeBalloonToNearest(balloon) {
    let best = null;
    let bestDist = Infinity;
    for (const body of this.world.bodies) {
      if (body === balloon || body.tag === 'terrain') continue;
      if (body.pos.y < balloon.pos.y) continue;
      const d = Math.hypot(body.pos.x - balloon.pos.x, body.pos.y - balloon.pos.y);
      if (d < bestDist && d < 220) {
        best = body;
        bestDist = d;
      }
    }
    if (!best) return;
    const anchor = { x: balloon.pos.x, y: balloon.pos.y + balloon.radius };
    const joint = new RopeJoint(balloon, best, anchor, { x: best.pos.x, y: best.pos.y }, {
      breakForce: jointStrength('rope'),
      length: Math.max(30, bestDist - balloon.radius - 6),
      stiffness: 0.8,
    });
    this.world.addJoint(joint);
    const aIdx = this.indexOf(balloon);
    const bIdx = this.indexOf(best);
    if (aIdx >= 0 && bIdx >= 0) this.links.push({ kind: 'rope', a: aIdx, b: bIdx, x: anchor.x, y: anchor.y });
  }

  /** Remove the part under the cursor and refund it. */
  scrapAt() {
    if (this.mode !== 'build') return;
    const bodies = this.world.bodiesAt({ x: this.mouse.worldX, y: this.mouse.worldY })
      .filter((b) => b.tag === 'part');
    if (bodies.length === 0) return;
    const target = bodies[bodies.length - 1];
    const idx = this.indexOf(target);
    this.blueprint.splice(idx, 1);
    this.links = this.links
      .filter((l) => l.a !== idx && l.b !== idx)
      .map((l) => ({ ...l, a: l.a > idx ? l.a - 1 : l.a, b: l.b > idx ? l.b - 1 : l.b }));
    this.partsUsed = this.blueprint.reduce((sum, e) => sum + (PARTS[e.type]?.cost ?? 0), 0);
    this.world.remove(target);
    this.effects.shards(target.pos.x, target.pos.y, 8, '#b9a480');
    if (this.soundOn) this.audio.click();
  }

  /** In play mode a click shoves the part under the cursor. */
  shove() {
    this.shoveAt(this.mouse.worldX, this.mouse.worldY);
  }

  /** The shove itself, in world coordinates: one of three nudges per run. */
  shoveAt(wx, wy) {
    if (this.hitsLeft <= 0) return false;
    const bodies = this.world.bodiesAt({ x: wx, y: wy }).filter((b) => b.kind !== 0);
    if (bodies.length === 0) return false;
    const body = bodies[bodies.length - 1];
    // A shove pushes through the part: clicking its left half sends it right.
    const dir = wx <= body.pos.x ? 1 : -1;
    const impulse = {
      x: dir * body.mass * 520,
      y: -body.mass * 30,
    };
    body.applyImpulse(impulse, { x: body.pos.x - dir * 10, y: wy });
    this.hitsLeft -= 1;
    this.effects.impact(wx, wy, 0.5, { x: -dir, y: -0.2 });
    if (this.soundOn) this.audio.impact(0.4);
    return true;
  }

  startRun() {
    this.paused = false;
    this.mode = 'play';
    this.time = 0;
    this.accumulator = 0;
    this.holdTimer = 0;
    this.hitsLeft = 3;
    this.result = null;
    this.resultTime = 0;
    for (const body of this.world.bodies) body.wake();
    for (const body of this.world.bodies) {
      if (body.material === 'bomb') {
        body.armed = true;
        body.fuse = 2.4;
      }
    }
    if (this.soundOn) this.audio.click();
  }

  backToBuild() {
    this.reset();
    this.mode = 'build';
  }

  step(dt) {
    if (this.mode !== 'play' || this.paused) return;
    this.accumulator += dt;
    let steps = 0;
    while (this.accumulator >= STEP && steps < MAX_STEPS_PER_FRAME) {
      this.world.step(STEP);
      this.time += STEP;
      this.accumulator -= STEP;
      steps += 1;
      this.updateBombs(STEP);
    }
    if (steps >= MAX_STEPS_PER_FRAME) this.accumulator = 0;
  }

  updateBombs(dt) {
    for (const body of [...this.world.bodies]) {
      if (body.material !== 'bomb' || !body.armed || body.destroyed) continue;
      body.fuse -= dt;
      const speed = Math.hypot(body.vel.x, body.vel.y);
      if (body.fuse <= 0 || speed > 240) {
        this.explode(body);
      }
    }
  }

  explode(body) {
    this.world.remove(body);
    this.effects.blast(body.pos.x, body.pos.y, PHYSICS.blast.radius);
    this.world.blast(body.pos, PHYSICS.blast.radius, PHYSICS.blast.power);
    if (this.soundOn) this.audio.boom();
  }

  /** Read the level's check and settle the result once it is decided. */
  evaluate() {
    if (this.mode !== 'play' || this.result) return;
    const state = {
      bodies: this.world.bodies,
      cargo: this.cargo,
      tower: this.tower,
      time: this.time,
      holdTimer: this.holdTimer,
    };
    const status = (() => {
      const read = this.levelState.check(state);
      // Every challenge has a clock: a build that never resolves fails when time is up.
      if (read.status === 'running' && this.level.timeLimit && this.time > this.level.timeLimit) {
        return { status: 'failed', reason: this.level.timeOutReason ?? 'The clock ran out', progress: read.progress };
      }
      return read;
    })();
    this.status = status;
    if (status.status === 'running') {
      const calm = this.world.kinetic < 60;
      if ((status.progress ?? 0) >= 0.999 && calm) this.holdTimer += STEP;
      else this.holdTimer = Math.max(0, this.holdTimer - STEP * 2);
      return;
    }
    this.result = status;
    this.resultTime = 0;
    if (this.soundOn) {
      if (status.status === 'cleared') this.audio.win();
      else this.audio.fail();
    }
    if (status.status === 'cleared') {
      const at = this.level.goalAreas?.[0] ?? { x: this.mouse.worldX, y: this.mouse.worldY };
      this.effects.confetti(at.x, at.y - 40);
    }
  }

  update(dt) {
    if (this.result) this.resultTime += dt;
    this.step(dt);
    this.evaluate();
    this.effects.update(dt, GRAVITY);
  }

  render(time) {
    this.renderer.drawScene(this, time);
    const ctx = this.renderer.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    this.toolbar.hover = this.mode === 'build'
      ? this.toolbar.hitTest(this.mouse.x, this.mouse.y, this.renderer.width, this.renderer.height)
      : null;
    this.toolbar.draw(ctx, this.renderer.width, this.renderer.height, this);
    this.hud.draw(ctx, this.renderer.width, this.renderer.height, this);
  }

  /** Route a click: toolbar, hud button, chapter chip, then the world. */
  handleClick(x, y) {
    const width = this.renderer.width;
    const height = this.renderer.height;
    const hitTool = this.toolbar.hitTest(x, y, width, height);
    if (hitTool) {
      this.tool = hitTool;
      this.pending = null;
      this.refreshGhost();
      if (this.soundOn) this.audio.click();
      return 'tool';
    }
    const hitButton = this.hud.hitTest(x, y, width, height);
    if (hitButton) {
      if (hitButton.startsWith('level:')) {
        this.loadLevel(hitButton.slice(6));
      } else if (hitButton === 'run') {
        if (this.mode === 'build') this.startRun();
        else this.backToBuild();
      } else if (hitButton === 'reset') {
        this.backToBuild();
      } else if (hitButton === 'next') {
        const i = LEVELS.findIndex((l) => l.id === this.level.id);
        this.loadLevel(LEVELS[(i + 1) % LEVELS.length].id);
      }
      if (this.soundOn) this.audio.click();
      return 'hud';
    }
    this.updatePointer(x, y);
    this.clickWorld();
    return 'world';
  }
}
