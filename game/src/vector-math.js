// Small vector helpers shared by the physics core and the renderer.
// Vectors are plain {x, y} objects: allocation is cheap and the engine copies them
// into bodies rather than mutating shared state.

export const vec = (x = 0, y = 0) => ({ x, y });
export const copy = (a) => ({ x: a.x, y: a.y });
export const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a, s) => ({ x: a.x * s, y: a.y * s });
export const dot = (a, b) => a.x * b.x + a.y * b.y;
/** 2D cross product of two vectors: the z of the 3D cross. */
export const cross = (a, b) => a.x * b.y - a.y * b.x;
/** Cross of a vector and a scalar angular velocity: w x r. */
export const crossSV = (w, r) => ({ x: -w * r.y, y: w * r.x });
export const length = (a) => Math.hypot(a.x, a.y);
export const lengthSq = (a) => a.x * a.x + a.y * a.y;

export function normalize(a) {
  const l = Math.hypot(a.x, a.y);
  if (l < 1e-9) return { x: 0, y: 0 };
  return { x: a.x / l, y: a.y / l };
}

export function rotate(v, angle) {
  const c = Math.cos(angle);
  const s = Math.sin(angle);
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

/** Rotate v by the unit rotation (c, s), given as cos and sin. */
export function rotateCS(v, c, s) {
  return { x: v.x * c - v.y * s, y: v.x * s + v.y * c };
}

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const TAU = Math.PI * 2;

/** Shortest signed angle from a to b, in (-PI, PI]. */
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}
