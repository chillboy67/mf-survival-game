/* Small helpers shared by the game: a seeded random stream and geometry. */

/** A tiny deterministic PRNG (mulberry32) so the vale looks the same every visit. */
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

export function clamp(value, low, high) {
  return value < low ? low : value > high ? high : value;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Pick one entry from an array with the given random stream. */
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}
