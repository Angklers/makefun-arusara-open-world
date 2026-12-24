// Deterministic seeded RNG (mulberry32). The whole valley — trees, flowers,
// fireflies, reeds — is generated from fixed seeds, so the world is identical
// on every load and every screenshot pose is reproducible.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rngRange(rng, lo, hi) {
  return lo + rng() * (hi - lo);
}

export function rngPick(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// Small stable hash for per-object variation (tree tint, house colour)
// without consuming the main generation stream.
export function hash2(x, y) {
  let h = Math.imul(Math.round(x) * 374761393 + Math.round(y) * 668265263, 1274126177);
  h ^= h >>> 13;
  return ((h >>> 0) % 10000) / 10000;
}
