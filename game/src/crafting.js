/* Crafting and building: recipes, the inventory's shape, and placing
   campfires and palisade walls on the ground. */

import { distance } from './util.js';
import { hasItems, spendItems } from './player.js';
import { isWater, nearestCampfire } from './world.js';

export const RECIPES = {
  campfire: { name: 'Campfire', cost: { wood: 5, stone: 3 }, placeable: true },
  wall: { name: 'Palisade wall', cost: { wood: 4 }, placeable: true },
  spear: { name: 'Spear', cost: { wood: 3, stone: 2 }, placeable: false },
  torch: { name: 'Torch', cost: { wood: 2, fibre: 1 }, placeable: false },
  cook: { name: 'Cook meat', cost: { meat: 1 }, placeable: false, needsFire: true },
};

export const INVENTORY_ITEMS = [
  { key: 'wood', name: 'Wood', icon: '\u{1F332}' },
  { key: 'stone', name: 'Stone', icon: '\u{1FAA8}' },
  { key: 'berry', name: 'Berry', icon: '🍇' },
  { key: 'fibre', name: 'Fibre', icon: '\u{1F33E}' },
  { key: 'meat', name: 'Raw meat', icon: '\u{1F356}' },
  { key: 'cooked', name: 'Cooked', icon: '\u{1F357}' },
];

/** Can this recipe be crafted right now (resources, and a fire when it needs one)? */
export function canCraft(player, world, recipeKey) {
  const recipe = RECIPES[recipeKey];
  if (!recipe) return false;
  if (recipeKey === 'spear' && player.hasSpear) return false;
  if (recipeKey === 'torch' && player.hasTorch) return false;
  if (recipe.needsFire && !nearestCampfire(world, player.x, player.y, 190)) return false;
  return hasItems(player, recipe.cost);
}

/** Craft an instant recipe (spear, torch, cooked meat). Returns a message or null. */
export function craftInstant(player, world, recipeKey) {
  if (!canCraft(player, world, recipeKey)) return null;
  const recipe = RECIPES[recipeKey];
  spendItems(player, recipe.cost);
  if (recipeKey === 'spear') {
    player.hasSpear = true;
    return 'You lashed a spear — your strikes hit harder and further.';
  }
  if (recipeKey === 'torch') {
    player.hasTorch = true;
    player.torchLit = true;
    return 'Torch lit. The dark keeps a little further off now.';
  }
  if (recipeKey === 'cook') {
    player.inventory.cooked = (player.inventory.cooked || 0) + 1;
    return 'Meat roasted over the fire. A proper meal at last.';
  }
  return null;
}

/** Try to place a campfire or wall at a world point. Returns a message or null. */
export function placeBuilding(player, world, recipeKey, x, y) {
  const recipe = RECIPES[recipeKey];
  if (!recipe || !recipe.placeable) return null;
  if (!hasItems(player, recipe.cost)) return 'Not enough materials.';
  if (isWater(world, x, y)) return 'Too wet to build there.';
  if (distance(x, y, player.x, player.y) > 260) return 'Too far away — build closer to yourself.';
  if (world.walls.some((w) => distance(x, y, w.x, w.y) < 52)) return 'Something is already built there.';
  if (world.campfires.some((f) => distance(x, y, f.x, f.y) < 70)) return 'Too close to the campfire.';
  if (world.nodes.some((n) => n.hp > 0 && distance(x, y, n.x, n.y) < 46)) return 'Clear the ground first.';
  spendItems(player, recipe.cost);
  if (recipeKey === 'campfire') {
    world.campfires.push({ x, y, lit: true, flicker: Math.random() * 10 });
    return 'Campfire lit. Warmth, light, and a place to cook.';
  }
  world.walls.push({ x, y });
  return 'Palisade raised. Wolves will have to go around.';
}
