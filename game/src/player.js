/* The wanderer: movement, health, hunger, warmth and the hands that gather. */

import { clamp, distance } from './util.js';
import { isBlocked, isWater, nearestCampfire, nearestNode, strikeNode } from './world.js';

export const PLAYER_SPEED = 210;
export const GATHER_REACH = 110;

export function createPlayer() {
  return {
    x: 1200, y: 950,
    vx: 0, vy: 0,
    facing: 1,
    health: 100, hunger: 100, warmth: 100,
    inventory: { wood: 0, stone: 0, berry: 0, fibre: 0, meat: 0, cooked: 0 },
    hasTorch: false, torchLit: false,
    hasSpear: false,
    swingTimer: 0, swingTarget: null,
    hurtTimer: 0,
    walkPhase: 0,
    moving: false,
    dead: false,
    daysSurvived: 0,
    wolvesDrivenOff: 0,
  };
}

export function addItem(player, resource, amount) {
  player.inventory[resource] = (player.inventory[resource] || 0) + amount;
}

export function hasItems(player, cost) {
  return Object.entries(cost).every(([item, n]) => (player.inventory[item] || 0) >= n);
}

export function spendItems(player, cost) {
  if (!hasItems(player, cost)) return false;
  for (const [item, n] of Object.entries(cost)) player.inventory[item] -= n;
  return true;
}

/** Eat one emberberry: hunger up, a little health back. */
export function eatBerry(player) {
  if ((player.inventory.berry || 0) <= 0) return false;
  player.inventory.berry -= 1;
  player.hunger = clamp(player.hunger + 25, 0, 100);
  player.health = clamp(player.health + 3, 0, 100);
  return true;
}

/** Eat cooked meat: the best meal in the vale. Raw meat is a last resort. */
export function eatMeat(player, cooked) {
  const key = cooked ? 'cooked' : 'meat';
  if ((player.inventory[key] || 0) <= 0) return false;
  player.inventory[key] -= 1;
  if (cooked) {
    player.hunger = clamp(player.hunger + 55, 0, 100);
    player.health = clamp(player.health + 6, 0, 100);
  } else {
    player.hunger = clamp(player.hunger + 18, 0, 100);
    player.health = clamp(player.health - 4, 0, 100);
  }
  return true;
}

/** Move the player with the held keys, sliding around trunks and walls. */
export function movePlayer(player, world, keys, dt) {
  let dx = 0;
  let dy = 0;
  if (keys.has('left')) dx -= 1;
  if (keys.has('right')) dx += 1;
  if (keys.has('up')) dy -= 1;
  if (keys.has('down')) dy += 1;
  player.moving = dx !== 0 || dy !== 0;
  if (player.moving) {
    const len = Math.hypot(dx, dy);
    dx /= len;
    dy /= len;
    if (dx !== 0) player.facing = dx > 0 ? 1 : -1;
    player.walkPhase += dt * 10;
    const step = PLAYER_SPEED * dt;
    const nx = clamp(player.x + dx * step, 30, 2370);
    const ny = clamp(player.y + dy * step, 30, 1770);
    if (!isBlocked(world, nx, player.y) && !isWater(world, nx, player.y)) player.x = nx;
    if (!isBlocked(world, player.x, ny) && !isWater(world, player.x, ny)) player.y = ny;
  }
  if (player.swingTimer > 0) player.swingTimer -= dt;
  if (player.hurtTimer > 0) player.hurtTimer -= dt;
}

/** The slow grind of a body in the wild: hunger falls, cold bites at night. */
export function drainVitals(player, world, isNight, dt) {
  player.hunger = clamp(player.hunger - dt * 0.55, 0, 100);
  if (player.hunger <= 0) player.health -= dt * 2.2;
  const nearFire = nearestCampfire(world, player.x, player.y, 170);
  if (isNight && !nearFire && !player.torchLit) {
    player.warmth = clamp(player.warmth - dt * 3.2, 0, 100);
  } else if (nearFire) {
    player.warmth = clamp(player.warmth + dt * 9, 0, 100);
    player.health = clamp(player.health + dt * 1.2, 0, 100);
  } else {
    player.warmth = clamp(player.warmth + dt * 2, 0, 100);
  }
  if (player.warmth <= 0) player.health -= dt * 1.6;
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
  }
}

/** Swing at whatever the click points at: a wolf first, else a gather node. */
export function swingAt(player, world, wolves, wx, wy) {
  if (player.dead || player.swingTimer > 0) return null;
  player.swingTimer = 0.38;
  for (const wolf of wolves) {
    if (wolf.hp <= 0) continue;
    if (distance(wx, wy, wolf.x, wolf.y) < 46) {
      const damage = player.hasSpear ? 34 : 12;
      wolf.hp -= damage;
      wolf.flashTimer = 0.15;
      wolf.x += (wolf.x - player.x) * 0.08;
      wolf.y += (wolf.y - player.y) * 0.08;
      return { kind: 'hit', damage, killed: wolf.hp <= 0, wolf };
    }
  }
  const node = nearestNode(world, wx, wy, GATHER_REACH + 30);
  if (node && distance(player.x, player.y, node.x, node.y) < GATHER_REACH + 70) {
    const gain = strikeNode(node);
    if (gain) {
      addItem(player, gain.resource, gain.amount);
      return { kind: 'gather', ...gain };
    }
  }
  return { kind: 'whiff' };
}
