// A rigid body: a convex polygon or a circle with mass, inertia and a transform.
// Shapes are built from local vertices (polygons are counter-clockwise) and each
// polygon keeps its edge normals so the collision code never recomputes them.

import { rotateCS, dot, cross, vec } from '../vector-math.js';

export const STATIC = 0;
export const DYNAMIC = 1;

let nextId = 1;

/** Build a rectangle centred on the origin with half extents (hx, hy). */
export function boxVerts(hx, hy) {
  return [
    { x: -hx, y: -hy },
    { x: hx, y: -hy },
    { x: hx, y: hy },
    { x: -hx, y: hy },
  ];
}

/** Build a regular n-sided polygon of the given radius. */
export function ngonVerts(radius, sides) {
  const out = [];
  for (let i = 0; i < sides; i += 1) {
    const a = (i / sides) * Math.PI * 2;
    out.push({ x: Math.cos(a) * radius, y: Math.sin(a) * radius });
  }
  return out;
}

export class Body {
  /**
   * @param {object} spec
   *  shape: 'poly' | 'circle', verts (poly), radius (circle),
   *  x, y, angle, density, friction, restitution,
   *  kind: 'dynamic' | 'static', material: name used by the renderer,
   *  tag: gameplay role ('part', 'terrain', 'crate', 'tower', ...)
   */
  constructor(spec) {
    this.id = nextId++;
    this.shape = spec.shape ?? 'poly';
    this.kind = spec.kind === 'static' ? STATIC : DYNAMIC;
    this.material = spec.material ?? 'wood';
    this.tag = spec.tag ?? 'part';
    this.partType = spec.partType ?? null;

    this.pos = vec(spec.x ?? 0, spec.y ?? 0);
    this.angle = spec.angle ?? 0;
    this.vel = vec(0, 0);
    this.angularVel = 0;

    this.force = vec(0, 0);
    this.torque = 0;
    // Extra vertical acceleration in units/s^2, used for buoyant parts (balloons).
    this.liftAccel = spec.liftAccel ?? 0;
    this.linearDamping = spec.linearDamping ?? 0.04;
    this.angularDamping = spec.angularDamping ?? 0.08;

    this.friction = spec.friction ?? 0.7;
    this.restitution = spec.restitution ?? 0.08;

    this.verts = null;
    this.normals = null;
    this.radius = 0;

    if (this.shape === 'circle') {
      this.radius = spec.radius ?? 12;
      // A small inertia factor keeps circles from spinning forever on a flat floor.
      this.inertiaFactor = 0.5;
    } else {
      this.verts = spec.verts ?? boxVerts(20, 10);
      this.buildNormals();
    }

    this.worldVerts = this.shape === 'poly' ? this.verts.map(() => vec()) : null;
    this.computeMass(spec.density ?? 1);
    this.area = this.computeArea();
    this.updateWorldVerts();

    this.sleepTimer = 0;
    this.awake = true;
    this.hitFlash = 0;
    this.destroyed = false;
    this.age = 0;
  }

  buildNormals() {
    const n = this.verts.length;
    this.normals = [];
    for (let i = 0; i < n; i += 1) {
      const a = this.verts[i];
      const b = this.verts[(i + 1) % n];
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const len = Math.hypot(ex, ey) || 1;
      // Counter-clockwise winding means the outward normal is (ey, -ex).
      this.normals.push({ x: ey / len, y: -ex / len });
    }
  }

  computeArea() {
    if (this.shape === 'circle') return Math.PI * this.radius * this.radius;
    let area = 0;
    const v = this.verts;
    for (let i = 0; i < v.length; i += 1) {
      const a = v[i];
      const b = v[(i + 1) % v.length];
      area += a.x * b.y - b.x * a.y;
    }
    return Math.abs(area) * 0.5;
  }

  computeMass(density) {
    this.density = density;
    if (this.kind === STATIC) {
      this.mass = 0;
      this.invMass = 0;
      this.inertia = 0;
      this.invInertia = 0;
      return;
    }
    const area = this.computeArea();
    this.mass = Math.max(area * density * 0.0012, 0.02);
    this.invMass = 1 / this.mass;
    if (this.shape === 'circle') {
      this.inertia = this.mass * this.radius * this.radius * 0.5;
    } else {
      let num = 0;
      let den = 0;
      const v = this.verts;
      for (let i = 0; i < v.length; i += 1) {
        const a = v[i];
        const b = v[(i + 1) % v.length];
        const cr = Math.abs(cross(a, b));
        num += cr * (dot(a, a) + dot(a, b) + dot(b, b));
        den += cr;
      }
      this.inertia = this.mass * (num / Math.max(den, 1e-6)) / 6;
    }
    this.invInertia = this.inertia > 0 ? 1 / this.inertia : 0;
  }

  /** Refresh the cached world-space vertices and the AABB from the transform. */
  updateWorldVerts() {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    if (this.shape === 'circle') {
      this.aabb = {
        minX: this.pos.x - this.radius,
        minY: this.pos.y - this.radius,
        maxX: this.pos.x + this.radius,
        maxY: this.pos.y + this.radius,
      };
      return;
    }
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < this.verts.length; i += 1) {
      const w = rotateCS(this.verts[i], c, s);
      const wv = this.worldVerts[i];
      wv.x = w.x + this.pos.x;
      wv.y = w.y + this.pos.y;
      if (wv.x < minX) minX = wv.x;
      if (wv.y < minY) minY = wv.y;
      if (wv.x > maxX) maxX = wv.x;
      if (wv.y > maxY) maxY = wv.y;
    }
    this.aabb = { minX, minY, maxX, maxY };
  }

  /** World-space normal of local edge i. */
  worldNormal(i) {
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    return rotateCS(this.normals[i], c, s);
  }

  /** Furthest world point of this shape along direction d. */
  support(d) {
    if (this.shape === 'circle') {
      const len = Math.hypot(d.x, d.y) || 1;
      return {
        x: this.pos.x + (d.x / len) * this.radius,
        y: this.pos.y + (d.y / len) * this.radius,
      };
    }
    const c = Math.cos(this.angle);
    const s = Math.sin(this.angle);
    let best = -Infinity;
    let bp = this.worldVerts[0];
    for (let i = 0; i < this.verts.length; i += 1) {
      const w = rotateCS(this.verts[i], c, s);
      const p = dot(w, d);
      if (p > best) {
        best = p;
        bp = this.worldVerts[i];
      }
    }
    return bp;
  }

  /** Velocity of the world point p on this body. */
  velocityAt(p) {
    return {
      x: this.vel.x - this.angularVel * (p.y - this.pos.y),
      y: this.vel.y + this.angularVel * (p.x - this.pos.x),
    };
  }

  applyImpulse(impulse, point) {
    if (this.kind === STATIC) return;
    this.vel.x += impulse.x * this.invMass;
    this.vel.y += impulse.y * this.invMass;
    if (point) {
      const rx = point.x - this.pos.x;
      const ry = point.y - this.pos.y;
      this.angularVel += (rx * impulse.y - ry * impulse.x) * this.invInertia;
    }
    this.wake();
  }

  applyForce(f) {
    if (this.kind === STATIC) return;
    this.force.x += f.x;
    this.force.y += f.y;
  }

  addTorque(t) {
    if (this.kind === STATIC) return;
    this.torque += t;
  }

  wake() {
    this.awake = true;
    this.sleepTimer = 0;
  }

  /** Distance from the body's centre to its furthest vertex, used for effects. */
  get boundsRadius() {
    if (this.shape === 'circle') return this.radius;
    let r = 0;
    for (const v of this.verts) r = Math.max(r, Math.hypot(v.x, v.y));
    return r;
  }

  containsPoint(p) {
    if (this.shape === 'circle') {
      return Math.hypot(p.x - this.pos.x, p.y - this.pos.y) <= this.radius;
    }
    const c = Math.cos(-this.angle);
    const s = Math.sin(-this.angle);
    const lp = rotateCS({ x: p.x - this.pos.x, y: p.y - this.pos.y }, c, s);
    for (let i = 0; i < this.verts.length; i += 1) {
      const a = this.verts[i];
      const b = this.verts[(i + 1) % this.verts.length];
      const ex = b.x - a.x;
      const ey = b.y - a.y;
      const nx = ey;
      const ny = -ex;
      if ((lp.x - a.x) * nx + (lp.y - a.y) * ny > 0) return false;
    }
    return true;
  }
}
