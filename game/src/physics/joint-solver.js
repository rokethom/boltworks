// Joints bind parts together: bolts (revolute pins, with optional motor and break
// strength), welds (a pin that also locks the angle) and ropes (a one-way distance
// limit). Every joint is solved with impulses, so its load shows up as a break
// when the impulse passes the joint's strength.

import { cross, crossSV, dot, normalize, rotateCS, sub } from '../vector-math.js';

const POSITION_BIAS = 0.22;
const MAX_BIAS_SPEED = 380;

/** Solve a 2x2 linear system K x = b for the point constraint impulse. */
function solve2(k11, k12, k22, b1, b2) {
  const det = k11 * k22 - k12 * k12;
  if (Math.abs(det) < 1e-9) return { x: 0, y: 0 };
  return {
    x: (k22 * b1 - k12 * b2) / det,
    y: (k11 * b2 - k12 * b1) / det,
  };
}

export class Joint {
  constructor(a, b, opts = {}) {
    this.a = a;
    this.b = b;
    this.kind = opts.kind ?? 'bolt';
    this.breakForce = opts.breakForce ?? Infinity;
    this.maxForceSeen = 0;
    this.broken = false;
    this.partA = opts.partA ?? null;
    this.partB = opts.partB ?? null;
    this.motorSpeed = opts.motorSpeed ?? 0;
    this.maxTorque = opts.maxTorque ?? 0;
    this.motorImpulse = 0;
    this.color = opts.color ?? '#c8b48a';
  }

  get worldAnchors() {
    const ca = Math.cos(this.a.angle);
    const sa = Math.sin(this.a.angle);
    const cb = Math.cos(this.b.angle);
    const sb = Math.sin(this.b.angle);
    const ra = rotateCS(this.localA, ca, sa);
    const rb = rotateCS(this.localB, cb, sb);
    return {
      pA: { x: this.a.pos.x + ra.x, y: this.a.pos.y + ra.y },
      pB: { x: this.b.pos.x + rb.x, y: this.b.pos.y + rb.y },
      ra,
      rb,
    };
  }

  /** Current stretch of the joint, in world units (0 when the anchors coincide). */
  get stretch() {
    const { pA, pB } = this.worldAnchors;
    return Math.hypot(pB.x - pA.x, pB.y - pA.y);
  }
}

export class BoltJoint extends Joint {
  constructor(a, b, anchor, opts = {}) {
    super(a, b, { kind: 'bolt', ...opts });
    const ca = Math.cos(a.angle);
    const sa = Math.sin(a.angle);
    // Express the shared anchor in each body's local frame.
    const world = anchor ?? {
      x: (a.pos.x + b.pos.x) / 2,
      y: (a.pos.y + b.pos.y) / 2,
    };
    this.localA = rotateCS(sub(world, a.pos), ca, -sa);
    const cb = Math.cos(b.angle);
    const sb = Math.sin(b.angle);
    this.localB = rotateCS(sub(world, b.pos), cb, -sb);
    this.weld = opts.weld ?? false;
    this.referenceAngle = b.angle - a.angle;
    // A hinge is the same pin as a bolt, but with stops: the relative angle may not
    // pass minAngle/maxAngle around the reference. A weld ignores these (it locks).
    this.minAngle = opts.minAngle ?? null;
    this.maxAngle = opts.maxAngle ?? null;
    this.limitImpulse = 0;
  }

  solve(dt, dtRatio) {
    const { a, b } = this;
    const { pA, pB, ra, rb } = this.worldAnchors;
    const mA = a.invMass;
    const mB = b.invMass;
    const iA = a.invInertia;
    const iB = b.invInertia;

    const cDotX = (b.vel.x - b.angularVel * rb.y) - (a.vel.x - a.angularVel * ra.y);
    const cDotY = (b.vel.y + b.angularVel * rb.x) - (a.vel.y + a.angularVel * ra.x);
    let biasX = -(pB.x - pA.x) * POSITION_BIAS / dt;
    let biasY = -(pB.y - pA.y) * POSITION_BIAS / dt;
    const biasLen = Math.hypot(biasX, biasY);
    if (biasLen > MAX_BIAS_SPEED) {
      biasX = (biasX / biasLen) * MAX_BIAS_SPEED;
      biasY = (biasY / biasLen) * MAX_BIAS_SPEED;
    }

    const k11 = mA + mB + iA * ra.y * ra.y + iB * rb.y * rb.y;
    const k12 = -iA * ra.x * ra.y - iB * rb.x * rb.y;
    const k22 = mA + mB + iA * ra.x * ra.x + iB * rb.x * rb.x;
    const impulse = solve2(k11, k12, k22, biasX - cDotX, biasY - cDotY);

    a.vel.x -= impulse.x * mA;
    a.vel.y -= impulse.y * mA;
    a.angularVel -= (ra.x * impulse.y - ra.y * impulse.x) * iA;
    b.vel.x += impulse.x * mB;
    b.vel.y += impulse.y * mB;
    b.angularVel += (rb.x * impulse.y - rb.y * impulse.x) * iB;

    if (this.weld) {
      const cDot = b.angularVel - a.angularVel;
      const angleError = b.angle - a.angle - this.referenceAngle;
      const k = iA + iB;
      if (k > 1e-9) {
        const bias = -(POSITION_BIAS / dt) * angleError;
        const lambda = (bias - cDot) / k;
        a.angularVel -= lambda * iA;
        b.angularVel += lambda * iB;
      }
    } else if (this.maxTorque > 0) {
      // Motor: drive the relative spin toward motorSpeed, limited by the torque.
      const cDot = b.angularVel - a.angularVel - this.motorSpeed;
      const k = iA + iB;
      if (k > 1e-9) {
        let lambda = -cDot / k;
        const maxImpulse = this.maxTorque * dt;
        const old = this.motorImpulse;
        this.motorImpulse = Math.max(-maxImpulse, Math.min(maxImpulse, old + lambda));
        lambda = this.motorImpulse - old;
        a.angularVel -= lambda * iA;
        b.angularVel += lambda * iB;
      }
    }

    // Hinge stops: push the relative angle back inside its allowed arc, and take
    // the reaction torque for the load the hinge break strength is measured on.
    if (!this.weld && this.minAngle !== null) {
      const relative = b.angle - a.angle - this.referenceAngle;
      let error = 0;
      if (relative < this.minAngle) error = relative - this.minAngle;
      else if (relative > this.maxAngle) error = relative - this.maxAngle;
      if (error !== 0) {
        const k = iA + iB;
        if (k > 1e-9) {
          const bias = -(0.35 / dt) * error;
          const cDot = b.angularVel - a.angularVel;
          let lambda = (bias - cDot) / k;
          const maxImpulse = 900000 * dt;
          this.limitImpulse = Math.max(-maxImpulse, Math.min(maxImpulse, this.limitImpulse + lambda));
          lambda = this.limitImpulse;
          a.angularVel -= lambda * iA;
          b.angularVel += lambda * iB;
          if (this.breakForce < Infinity && Math.abs(lambda) / dt > this.breakForce) this.broken = true;
        }
      } else {
        this.limitImpulse = 0;
      }
    }

    if (this.breakForce < Infinity) {
      const load = Math.hypot(impulse.x, impulse.y) / dt;
      if (load > this.maxForceSeen) this.maxForceSeen = load;
      if (load > this.breakForce) this.broken = true;
    }
  }
}

export class RopeJoint extends Joint {
  constructor(a, b, anchorA, anchorB, opts = {}) {
    super(a, b, { kind: 'rope', ...opts });
    this.localA = rotateCS(sub(anchorA, a.pos), Math.cos(-a.angle), Math.sin(-a.angle));
    this.localB = rotateCS(sub(anchorB, b.pos), Math.cos(-b.angle), Math.sin(-b.angle));
    this.length = opts.length ?? Math.max(12, this.stretch);
    this.slack = opts.slack ?? 0;
    this.stiffness = opts.stiffness ?? 1;
    this.impulse = 0;
  }

  solve(dt) {
    const { a, b } = this;
    const { pA, pB, ra, rb } = this.worldAnchors;
    const delta = sub(pB, pA);
    const len = Math.hypot(delta.x, delta.y);
    const limit = this.length + this.slack;
    if (len <= limit || len < 1e-6) return;
    const n = { x: delta.x / len, y: delta.y / len };
    const cDot = dot(
      { x: b.vel.x - b.angularVel * rb.y - (a.vel.x - a.angularVel * ra.y),
        y: b.vel.y + b.angularVel * rb.x - (a.vel.y + a.angularVel * ra.x) },
      n,
    );
    const rnA = cross(ra, n);
    const rnB = cross(rb, n);
    const k = a.invMass + b.invMass + a.invInertia * rnA * rnA + b.invInertia * rnB * rnB;
    if (k < 1e-9) return;
    const bias = (POSITION_BIAS / dt) * Math.min(len - limit, 40) * this.stiffness;
    const lambda = (cDot + bias) / k;
    this.impulse = lambda;
    // Positive lambda pulls the two anchors together: A moves along +n, B along -n.
    const P = { x: n.x * lambda, y: n.y * lambda };
    a.vel.x += P.x * a.invMass;
    a.vel.y += P.y * a.invMass;
    a.angularVel += cross(ra, P) * a.invInertia;
    b.vel.x -= P.x * b.invMass;
    b.vel.y -= P.y * b.invMass;
    b.angularVel -= cross(rb, P) * b.invInertia;

    if (this.breakForce < Infinity && Math.abs(lambda) / dt > this.breakForce) this.broken = true;
  }
}

/** A soft spring between two anchors: pulls toward its rest length, no hard limit. */
export class SpringJoint extends Joint {
  constructor(a, b, anchorA, anchorB, opts = {}) {
    super(a, b, { kind: 'spring', ...opts });
    this.localA = rotateCS(sub(anchorA, a.pos), Math.cos(-a.angle), Math.sin(-a.angle));
    this.localB = rotateCS(sub(anchorB, b.pos), Math.cos(-b.angle), Math.sin(-b.angle));
    this.restLength = opts.restLength ?? Math.max(12, this.stretch);
    this.stiffness = opts.stiffness ?? 30;
    this.damping = opts.damping ?? 1.4;
  }

  /** Springs are force-driven (see applyForces); the impulse solver has nothing to do. */
  solve() {}

  applyForces(dt) {
    const { pA, pB } = this.worldAnchors;
    const delta = sub(pB, pA);
    const len = Math.hypot(delta.x, delta.y) || 1e-6;
    const n = { x: delta.x / len, y: delta.y / len };
    const vA = this.a.velocityAt(pA);
    const vB = this.b.velocityAt(pB);
    const relVel = dot(sub(vB, vA), n);
    const extension = len - this.restLength;
    const force = this.stiffness * extension + this.damping * relVel;
    const F = { x: n.x * force * dt, y: n.y * force * dt };
    if (this.a.kind !== 0) {
      this.a.vel.x += F.x * this.a.invMass;
      this.a.vel.y += F.y * this.a.invMass;
      this.a.angularVel += cross(sub(pA, this.a.pos), F) * this.a.invInertia;
    }
    if (this.b.kind !== 0) {
      this.b.vel.x -= F.x * this.b.invMass;
      this.b.vel.y -= F.y * this.b.invMass;
      this.b.angularVel -= cross(sub(pB, this.b.pos), F) * this.b.invInertia;
    }
  }
}
