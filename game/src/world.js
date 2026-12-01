/* The vale itself: terrain, trees, rocks, berry bushes, flax and the pond.
   Everything the player can gather lives here, with its own hit points. */

import { clamp, distance, mulberry32, pick } from './util.js';

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1800;

const NODE_TYPES = {
  pine: { name: 'Pine', yields: 'wood', amount: 3, hits: 3 },
  oak: { name: 'Oak', yields: 'wood', amount: 4, hits: 4 },
  rock: { name: 'Boulder', yields: 'stone', amount: 3, hits: 4 },
  berry: { name: 'Emberberry bush', yields: 'berry', amount: 3, hits: 3 },
  flax: { name: 'Flax', yields: 'fibre', amount: 2, hits: 2 },
};

/** Scatter the vale: trees, boulders, bushes, flax, flowers and one still pond. */
export function createWorld(seed) {
  const rng = mulberry32(seed);
  const nodes = [];
  const pond = { x: 1850, y: 420, rx: 230, ry: 150 };
  const flowers = [];
  const grassPatches = [];

  const clearOfPond = (x, y, margin) =>
    Math.hypot((x - pond.x) / (pond.rx + margin), (y - pond.y) / (pond.ry + margin)) > 1;

  const place = (type, count, minGap) => {
    let guard = 0;
    while (count > 0 && guard < count * 40) {
      guard++;
      const x = 80 + rng() * (WORLD_WIDTH - 160);
      const y = 80 + rng() * (WORLD_HEIGHT - 160);
      if (!clearOfPond(x, y, 40)) continue;
      if (distance(x, y, WORLD_WIDTH / 2, WORLD_HEIGHT / 2) < 120) continue;
      if (nodes.some((n) => distance(x, y, n.x, n.y) < minGap)) continue;
      const spec = NODE_TYPES[type];
      nodes.push({
        id: nodes.length, type, x, y,
        hp: spec.hits, maxHp: spec.hits, amount: spec.amount,
        sway: rng() * Math.PI * 2, size: 0.85 + rng() * 0.4,
        tint: pick(rng, [0, 1, 2]),
      });
      count--;
    }
  };

  place('pine', 46, 90);
  place('oak', 26, 110);
  place('rock', 22, 110);
  place('berry', 18, 100);
  place('flax', 20, 90);

  for (let i = 0; i < 160; i++) {
    const x = rng() * WORLD_WIDTH;
    const y = rng() * WORLD_HEIGHT;
    if (clearOfPond(x, y, 10)) flowers.push({ x, y, color: pick(rng, ['#e8a2c0', '#f2d06b', '#ffffff', '#c9a2e8']) });
  }
  for (let i = 0; i < 90; i++) {
    grassPatches.push({
      x: rng() * WORLD_WIDTH, y: rng() * WORLD_HEIGHT,
      r: 30 + rng() * 90, shade: rng(),
    });
  }

  return {
    seed, nodes, pond, flowers, grassPatches,
    campfires: [], walls: [],
  };
}

/** The nearest living gather node within reach of a point, or null. */
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestDist = reach;
  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    const d = distance(x, y, node.x, node.y);
    if (d < bestDist) { best = node; bestDist = d; }
  }
  return best;
}

/** Strike a node once. Returns the resource gained, or null when it is spent. */
export function strikeNode(node) {
  if (node.hp <= 0) return null;
  node.hp -= 1;
  const spec = NODE_TYPES[node.type];
  if (node.hp <= 0) return { resource: spec.yields, amount: spec.amount, depleted: true, name: spec.name };
  return { resource: spec.yields, amount: 1, depleted: false, name: spec.name };
}

/** Whether a point is water (the pond) — nothing gathers or builds there. */
export function isWater(world, x, y) {
  return Math.hypot((x - world.pond.x) / world.pond.rx, (y - world.pond.y) / world.pond.ry) <= 1;
}

/** Whether a point is blocked by a wall, a tree trunk or a boulder. */
export function isBlocked(world, x, y) {
  for (const wall of world.walls) {
    if (Math.abs(x - wall.x) < 26 && Math.abs(y - wall.y) < 26) return true;
  }
  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    if (node.type === 'pine' || node.type === 'oak' || node.type === 'rock') {
      if (distance(x, y, node.x, node.y) < 20) return true;
    }
  }
  return false;
}

/** A lit campfire close enough to warm the player, or null. */
export function nearestCampfire(world, x, y, reach) {
  let best = null;
  let bestDist = reach;
  for (const fire of world.campfires) {
    const d = distance(x, y, fire.x, fire.y);
    if (d < bestDist) { best = fire; bestDist = d; }
  }
  return best;
}

export function nodeDisplayName(type) {
  return NODE_TYPES[type].name;
}
