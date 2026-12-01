/* The night's threat: gloom wolves that hunt the wanderer after dark,
   and scatter when the sun or a bright fire drives them off. */

import { clamp, distance, mulberry32 } from './util.js';

const WOLF_SPEED = 128;
const WOLF_BITE = 8;
const WOLF_HP = 40;

export function createWolfPack() {
  return { wolves: [], spawnTimer: 0, rng: mulberry32(987654321) };
}

/** How many wolves the night should hold: more each night the player survives. */
export function wolvesForNight(day) {
  return Math.min(2 + day, 6);
}

/** Spawn one wolf at the edge of the world, away from any campfire glow. */
function spawnWolf(pack, world, player, day) {
  const rng = pack.rng;
  const angle = rng() * Math.PI * 2;
  const radius = 620 + rng() * 260;
  const x = clamp(player.x + Math.cos(angle) * radius, 60, 2340);
  const y = clamp(player.y + Math.sin(angle) * radius, 60, 1740);
  for (const fire of world.campfires) {
    if (distance(x, y, fire.x, fire.y) < 240) return;
  }
  pack.wolves.push({
    x, y, hp: WOLF_HP, maxHp: WOLF_HP,
    biteTimer: 0, flashTimer: 0, phase: rng() * Math.PI * 2,
    state: 'hunt', howlTimer: 2 + rng() * 4,
  });
}

/** Run the pack for one frame: spawn at night, chase, bite, or flee the dawn. */
export function updateWolves(pack, world, player, isNight, day, dt, onBite, onHowl) {
  const target = isNight ? wolvesForNight(day) : 0;
  if (isNight) {
    pack.spawnTimer -= dt;
    const alive = pack.wolves.filter((w) => w.hp > 0).length;
    if (alive < target && pack.spawnTimer <= 0) {
      spawnWolf(pack, world, player, day);
      pack.spawnTimer = 2.2;
    }
  }
  for (const wolf of pack.wolves) {
    if (wolf.hp <= 0) continue;
    wolf.phase += dt * 6;
    if (wolf.flashTimer > 0) wolf.flashTimer -= dt;
    if (wolf.biteTimer > 0) wolf.biteTimer -= dt;
    if (wolf.howlTimer > 0) {
      wolf.howlTimer -= dt;
      if (wolf.howlTimer <= 0) onHowl();
    }
    const nearFire = world.campfires.some((f) => distance(wolf.x, wolf.y, f.x, f.y) < 130);
    const d = distance(wolf.x, wolf.y, player.x, player.y);
    if (!isNight || nearFire) {
      wolf.state = 'flee';
      const fx = wolf.x - player.x;
      const fy = wolf.y - player.y;
      const len = Math.hypot(fx, fy) || 1;
      wolf.x += (fx / len) * WOLF_SPEED * 1.25 * dt;
      wolf.y += (fy / len) * WOLF_SPEED * 1.25 * dt;
      continue;
    }
    wolf.state = 'hunt';
    const dx = player.x - wolf.x;
    const dy = player.y - wolf.y;
    const len = Math.hypot(dx, dy) || 1;
    const speed = d > 320 ? WOLF_SPEED * 1.15 : WOLF_SPEED;
    wolf.x += (dx / len) * speed * dt;
    wolf.y += (dy / len) * speed * dt;
    if (d < 44 && wolf.biteTimer <= 0) {
      wolf.biteTimer = 1.1;
      onBite(WOLF_BITE);
    }
  }
  pack.wolves = pack.wolves.filter((w) => w.hp > 0 || w.flashTimer > 0);
  pack.wolves = pack.wolves.filter((w) => distance(w.x, w.y, player.x, player.y) < 1400);
}
