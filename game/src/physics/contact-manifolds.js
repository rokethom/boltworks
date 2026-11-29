// Narrow-phase collision: builds contact manifolds for the three shape pairs the
// game uses (polygon/polygon, polygon/circle, circle/circle). The normal of every
// manifold points from body A to body B, and each point carries its penetration
// depth so the solver can push the pair apart.

import { dot, sub, normalize, length } from '../vector-math.js';

const SEPARATION_TOLERANCE = 0.35;

/** Deepest face of `a` when tested against `b`, as { separation, index }. */
function findMaxSeparation(a, b) {
  let best = -Infinity;
  let bestIndex = 0;
  for (let i = 0; i < a.normals.length; i += 1) {
    const n = a.worldNormal(i);
    const far = b.support({ x: -n.x, y: -n.y });
    const sep = dot(n, sub(far, a.worldVerts[i]));
    if (sep > best) {
      best = sep;
      bestIndex = i;
    }
  }
  return { separation: best, index: bestIndex };
}

/** Face of `b` whose outward normal is most opposed to `normal`. */
function findIncidentFace(b, normal) {
  let best = Infinity;
  let bestIndex = 0;
  for (let i = 0; i < b.normals.length; i += 1) {
    const d = dot(b.worldNormal(i), normal);
    if (d < best) {
      best = d;
      bestIndex = i;
    }
  }
  return bestIndex;
}

/** Clip a two-point segment against the plane dot(normal, p) = offset, keeping the inside half. */
function clipSegment(v1, v2, normal, offset) {
  const out = [];
  const d1 = dot(normal, v1) - offset;
  const d2 = dot(normal, v2) - offset;
  if (d1 <= 0) out.push({ x: v1.x, y: v1.y, d: d1 });
  if (d2 <= 0) out.push({ x: v2.x, y: v2.y, d: d2 });
  if (d1 * d2 < 0) {
    const t = d1 / (d1 - d2);
    out.push({
      x: v1.x + (v2.x - v1.x) * t,
      y: v1.y + (v2.y - v1.y) * t,
      d: 0,
    });
  }
  // At most two points matter; keep the deepest pair, ordered along the segment.
  out.sort((p, q) => p.d - q.d);
  return out.slice(0, 2);
}

function collidePolygons(a, b) {
  const sepA = findMaxSeparation(a, b);
  if (sepA.separation > SEPARATION_TOLERANCE) return null;
  const sepB = findMaxSeparation(b, a);
  if (sepB.separation > SEPARATION_TOLERANCE) return null;

  let ref;
  let inc;
  let refIndex;
  let flip;
  if (sepA.separation > sepB.separation) {
    ref = a;
    inc = b;
    refIndex = sepA.index;
    flip = false;
  } else {
    ref = b;
    inc = a;
    refIndex = sepB.index;
    flip = true;
  }

  const refNormal = ref.worldNormal(refIndex);
  const refV1 = ref.worldVerts[refIndex];
  const refV2 = ref.worldVerts[(refIndex + 1) % ref.worldVerts.length];

  const incIndex = findIncidentFace(inc, refNormal);
  let i1 = inc.worldVerts[incIndex];
  let i2 = inc.worldVerts[(incIndex + 1) % inc.worldVerts.length];

  // Anti-parallel faces can be wound either way; keep the incident edge as a segment.
  const sideNormal = normalize(sub(refV2, refV1));
  let clipped = clipSegment(i1, i2, { x: -sideNormal.x, y: -sideNormal.y }, -dot(sideNormal, refV1));
  if (clipped.length < 2) return null;
  clipped = clipSegment(clipped[0], clipped[1], sideNormal, dot(sideNormal, refV2));
  if (clipped.length < 2) return null;

  const refOffset = dot(refNormal, refV1);
  const points = [];
  for (const p of clipped) {
    const separation = dot(refNormal, p) - refOffset;
    if (separation <= SEPARATION_TOLERANCE) {
      points.push({ x: p.x, y: p.y, penetration: -separation });
    }
  }
  if (points.length === 0) return null;
  if (points.length > 2) points.length = 2;

  return {
    normal: flip ? { x: -refNormal.x, y: -refNormal.y } : refNormal,
    points,
  };
}

function collidePolygonCircle(poly, circle) {
  const center = circle.pos;
  let best = -Infinity;
  let bestIndex = 0;
  for (let i = 0; i < poly.normals.length; i += 1) {
    const n = poly.worldNormal(i);
    const s = dot(n, sub(center, poly.worldVerts[i]));
    if (s > best) {
      best = s;
      bestIndex = i;
    }
  }
  if (best > circle.radius) return null;

  const v1 = poly.worldVerts[bestIndex];
  const v2 = poly.worldVerts[(bestIndex + 1) % poly.worldVerts.length];
  const edge = sub(v2, v1);
  const u1 = dot(sub(center, v1), edge);
  const u2 = dot(sub(center, v2), edge);

  if (u1 <= 0) {
    const d = sub(center, v1);
    const dist = length(d);
    if (dist > circle.radius) return null;
    const n = normalize(d);
    return { normal: n, points: [{ x: v1.x, y: v1.y, penetration: circle.radius - dist }] };
  }
  if (u2 >= 0) {
    const d = sub(center, v2);
    const dist = length(d);
    if (dist > circle.radius) return null;
    const n = normalize(d);
    return { normal: n, points: [{ x: v2.x, y: v2.y, penetration: circle.radius - dist }] };
  }
  const n = poly.worldNormal(bestIndex);
  const surface = { x: center.x - n.x * best, y: center.y - n.y * best };
  return { normal: n, points: [{ x: surface.x, y: surface.y, penetration: circle.radius - best }] };
}

function collideCircles(a, b) {
  const d = sub(b.pos, a.pos);
  const dist = length(d);
  const radii = a.radius + b.radius;
  if (dist > radii) return null;
  const n = dist > 1e-6 ? { x: d.x / dist, y: d.y / dist } : { x: 1, y: 0 };
  const point = { x: a.pos.x + n.x * a.radius, y: a.pos.y + n.y * a.radius };
  return { normal: n, points: [{ x: point.x, y: point.y, penetration: radii - dist }] };
}

/**
 * Contact manifold for `a` against `b`, or null when they do not touch.
 * Returns { normal: {x,y}, points: [{x, y, penetration}] } with the normal from a to b.
 */
export function collide(a, b) {
  if (a.shape === 'poly' && b.shape === 'poly') return collidePolygons(a, b);
  if (a.shape === 'poly' && b.shape === 'circle') return collidePolygonCircle(a, b);
  if (a.shape === 'circle' && b.shape === 'poly') {
    const m = collidePolygonCircle(b, a);
    if (!m) return null;
    return { normal: { x: -m.normal.x, y: -m.normal.y }, points: m.points };
  }
  return collideCircles(a, b);
}
