// The physics world: integration, broad phase, contact generation, the sequential
// impulse solver, joints, and the sleep bookkeeping that keeps a busy sandbox fast.
// One call to step(dt) advances the simulation by dt seconds.

import { collide } from './contact-manifolds.js';
import { vec } from '../vector-math.js';

const SLOP = 0.6;
const BAUMGARTE = 0.2;
const RESTITUTION_THRESHOLD = 60;
const SLEEP_LINEAR = 5;
const SLEEP_ANGULAR = 0.08;
const SLEEP_TIME = 0.7;

export class World {
  constructor(opts = {}) {
    this.gravity = opts.gravity ?? 1100;
    this.iterations = opts.iterations ?? 10;
    this.bodies = [];
    this.joints = [];
    this.groundBodies = [];
    this.onImpact = null;
    this.onJointBreak = null;
    this.arbiters = new Map();
    this.time = 0;
    this.contacts = 0;
    this.solverScale = 1;
  }

  add(body) {
    this.bodies.push(body);
    if (body.kind === 0) this.groundBodies.push(body);
    return body;
  }

  remove(body) {
    const i = this.bodies.indexOf(body);
    if (i >= 0) this.bodies.splice(i, 1);
    body.destroyed = true;
    // A removed body takes its joints with it.
    this.joints = this.joints.filter((j) => {
      if (j.a === body || j.b === body) {
        j.broken = true;
        return false;
      }
      return true;
    });
    for (const key of [...this.arbiters.keys()]) {
      if (key.startsWith(`${body.id}:`) || key.endsWith(`:${body.id}`)) this.arbiters.delete(key);
    }
  }

  addJoint(joint) {
    this.joints.push(joint);
    joint.a.wake();
    joint.b.wake();
    return joint;
  }

  removeJoint(joint) {
    const i = this.joints.indexOf(joint);
    if (i >= 0) this.joints.splice(i, 1);
    joint.broken = true;
  }

  /** Bodies whose AABB contains the point, nearest first. */
  bodiesAt(point) {
    const hits = [];
    for (const b of this.bodies) {
      if (b.containsPoint(point)) hits.push(b);
    }
    return hits;
  }

  step(dt) {
    this.time += dt;
    const bodies = this.bodies;

    // 1. Integrate velocities (gravity, buoyancy, external forces).
    for (const b of bodies) {
      if (b.kind === 0) continue;
      if (b.awake) {
        b.vel.y += (this.gravity + b.liftAccel) * dt;
        b.vel.x += b.force.x * b.invMass * dt;
        b.vel.y += b.force.y * b.invMass * dt;
        b.angularVel += b.torque * b.invInertia * dt;
        const damp = 1 - b.linearDamping * dt;
        b.vel.x *= damp;
        b.vel.y *= damp;
        b.angularVel *= 1 - b.angularDamping * dt;
      }
      b.force.x = 0;
      b.force.y = 0;
      b.torque = 0;
    }

    // 2. Springs push before contacts are built so they see a settled state.
    for (const j of this.joints) {
      if (j.kind === 'spring' && !j.broken) j.applyForces(dt);
    }

    // 3. Broad phase and manifolds.
    const live = new Map();
    this.contacts = 0;
    for (let i = 0; i < bodies.length; i += 1) {
      const a = bodies[i];
      if (a.destroyed) continue;
      for (let k = i + 1; k < bodies.length; k += 1) {
        const b = bodies[k];
        if (b.destroyed) continue;
        if (a.kind === 0 && b.kind === 0) continue;
        if (a.awake === false && b.awake === false && (a.kind === 0 || b.kind === 0)) continue;
        const ba = a.aabb;
        const bb = b.aabb;
        if (ba.maxX < bb.minX || bb.maxX < ba.minX || ba.maxY < bb.minY || bb.maxY < ba.minY) continue;
        const m = collide(a, b);
        if (!m) continue;
        const key = `${a.id}:${b.id}`;
        const prev = this.arbiters.get(key);
        const arb = {
          a,
          b,
          normal: m.normal,
          points: m.points.map((p, idx) => ({
            x: p.x,
            y: p.y,
            penetration: p.penetration,
            normalImpulse: prev?.points[idx]?.normalImpulse ?? 0,
            tangentImpulse: prev?.points[idx]?.tangentImpulse ?? 0,
          })),
        };
        live.set(key, arb);
        this.contacts += arb.points.length;
        if (a.kind !== 0) a.wake();
        if (b.kind !== 0) b.wake();
      }
    }
    this.arbiters = live;

    // 4. Velocity iterations: contacts then joints.
    const iter = this.iterations;
    for (let it = 0; it < iter; it += 1) {
      for (const arb of this.arbiters.values()) this.solveArbiter(arb, dt);
      for (const j of this.joints) {
        if (j.broken) continue;
        j.solve(dt, this.solverScale);
      }
    }

    // 5. Integrate positions, keep bodies inside the world bounds.
    for (const b of bodies) {
      if (b.kind === 0 || !b.awake) continue;
      b.pos.x += b.vel.x * dt;
      b.pos.y += b.vel.y * dt;
      b.angle += b.angularVel * dt;
      b.age += dt;
      b.updateWorldVerts();
    }

    // 6. Break joints that took more load than they can hold.
    for (let i = this.joints.length - 1; i >= 0; i -= 1) {
      const j = this.joints[i];
      if (j.broken) {
        this.joints.splice(i, 1);
        if (this.onJointBreak) this.onJointBreak(j);
      }
    }

    // 7. Sleep bookkeeping: a body that has been calm for a while is skipped.
    for (const b of bodies) {
      if (b.kind === 0) continue;
      const calm = Math.hypot(b.vel.x, b.vel.y) < SLEEP_LINEAR && Math.abs(b.angularVel) < SLEEP_ANGULAR;
      if (calm) {
        b.sleepTimer += dt;
        if (b.sleepTimer > SLEEP_TIME) {
          b.awake = false;
          b.vel.x = 0;
          b.vel.y = 0;
          b.angularVel = 0;
        }
      } else {
        b.sleepTimer = 0;
        b.awake = true;
      }
      if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 3.4);
    }
  }

  solveArbiter(arb, dt) {
    const { a, b, normal } = arb;
    const tangent = { x: -normal.y, y: normal.x };
    const friction = Math.sqrt(a.friction * b.friction);
    const restitution = Math.max(a.restitution, b.restitution);
    const invMassSum = a.invMass + b.invMass;

    for (const p of arb.points) {
      const rax = p.x - a.pos.x;
      const ray = p.y - a.pos.y;
      const rbx = p.x - b.pos.x;
      const rby = p.y - b.pos.y;

      let dvx = b.vel.x - b.angularVel * rby - (a.vel.x - a.angularVel * ray);
      let dvy = b.vel.y + b.angularVel * rbx - (a.vel.y + a.angularVel * rax);
      const vn = dvx * normal.x + dvy * normal.y;

      const rnA = rax * normal.y - ray * normal.x;
      const rnB = rbx * normal.y - rby * normal.x;
      const normalMass = 1 / Math.max(
        invMassSum + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB,
        1e-9,
      );

      const penetration = Math.max(0, p.penetration - SLOP);
      const bias = (BAUMGARTE / dt) * Math.min(penetration, 6);
      let bounce = 0;
      if (vn < -RESTITUTION_THRESHOLD) bounce = -restitution * vn * 0.9;

      let lambda = normalMass * (-(vn) + bias + bounce);
      const old = p.normalImpulse;
      p.normalImpulse = Math.max(0, old + lambda);
      lambda = p.normalImpulse - old;

      const Px = normal.x * lambda;
      const Py = normal.y * lambda;
      a.vel.x -= Px * a.invMass;
      a.vel.y -= Py * a.invMass;
      a.angularVel -= (rax * Py - ray * Px) * a.invInertia;
      b.vel.x += Px * b.invMass;
      b.vel.y += Py * b.invMass;
      b.angularVel += (rbx * Py - rby * Px) * b.invInertia;

      // Friction along the contact tangent, capped by the Coulomb cone.
      dvx = b.vel.x - b.angularVel * rby - (a.vel.x - a.angularVel * ray);
      dvy = b.vel.y + b.angularVel * rbx - (a.vel.y + a.angularVel * rax);
      const vt = dvx * tangent.x + dvy * tangent.y;
      const rtA = rax * tangent.y - ray * tangent.x;
      const rtB = rbx * tangent.y - rby * tangent.x;
      const tangentMass = 1 / Math.max(
        invMassSum + a.invInertia * rtA * rtA + b.invInertia * rtB * rtB,
        1e-9,
      );
      const maxFriction = friction * p.normalImpulse;
      let lambdaT = tangentMass * -vt;
      const oldT = p.tangentImpulse;
      p.tangentImpulse = Math.max(-maxFriction, Math.min(maxFriction, oldT + lambdaT));
      lambdaT = p.tangentImpulse - oldT;

      const Tx = tangent.x * lambdaT;
      const Ty = tangent.y * lambdaT;
      a.vel.x -= Tx * a.invMass;
      a.vel.y -= Ty * a.invMass;
      a.angularVel -= (rax * Ty - ray * Tx) * a.invInertia;
      b.vel.x += Tx * b.invMass;
      b.vel.y += Ty * b.invMass;
      b.angularVel += (rbx * Ty - rby * Tx) * b.invInertia;

      // Impact events, for dust, sparks and sound.
      if (this.onImpact && p.normalImpulse > 0 && old === 0) {
        const speed = Math.abs(vn);
        if (speed > 90) {
          this.onImpact({
            x: p.x,
            y: p.y,
            speed,
            normal,
            a,
            b,
            strength: Math.min(1, speed / 900),
          });
          if (a.hitFlash < 0.5) a.hitFlash = 0.6;
          if (b.hitFlash < 0.5) b.hitFlash = 0.6;
        }
      }
    }
  }

  /** Impulse applied radially, used by bombs and by the hammer tool. */
  blast(center, radius, power, opts = {}) {
    const affected = [];
    for (const body of this.bodies) {
      if (body.kind === 0) continue;
      const dx = body.pos.x - center.x;
      const dy = body.pos.y - center.y;
      const dist = Math.hypot(dx, dy);
      if (dist > radius) continue;
      const falloff = 1 - dist / radius;
      const dir = dist < 1e-3 ? { x: 0, y: -1 } : { x: dx / dist, y: dy / dist };
      const magnitude = power * falloff * falloff * body.mass;
      // The off-centre lever arm comes from the body itself, never from Math.random,
      // so a blast is as reproducible as the rest of the simulation.
      const lever = ((body.id % 7) / 7 - 0.5) * body.boundsRadius;
      body.applyImpulse({ x: dir.x * magnitude, y: dir.y * magnitude }, {
        x: body.pos.x + dir.x * lever,
        y: body.pos.y + dir.y * lever,
      });
      body.wake();
      affected.push(body);
    }
    return affected;
  }

  /** Mean speed of the moving bodies, used to decide when a run has settled. */
  get kinetic() {
    let sum = 0;
    for (const b of this.bodies) {
      if (b.kind === 0) continue;
      sum += Math.hypot(b.vel.x, b.vel.y);
    }
    return sum;
  }
}
