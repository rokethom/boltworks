// A tiny seeded PRNG (mulberry32) so the decorative layer - dust, debris spread,
// background noise - is reproducible: the same seed paints the same workshop.

export function makeRng(seed = 1) {
  let a = seed >>> 0;
  return function rng() {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick a random element of an array with a seeded rng. */
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

export function rand(rng, lo, hi) {
  return lo + (hi - lo) * rng();
}
