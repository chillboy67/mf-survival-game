/* Emberfall Vale — boot, the day-night clock, the main loop and the wiring
   between the page (HUD buttons, inventory, log) and the game systems. */

import { clamp, distance } from './util.js';
import { createWorld, isWater } from './world.js';
import { createPlayer, addItem, movePlayer, drainVitals, swingAt, eatBerry, eatMeat } from './player.js';
import { createWolfPack, updateWolves } from './enemies.js';
import { RECIPES, INVENTORY_ITEMS, canCraft, craftInstant, placeBuilding } from './crafting.js';
import { createRenderer, addFloater, renderWorld, updateHud, isNightHour } from './render.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';

const VIEW_W = 1280;
const VIEW_H = 800;
const DAY_SECONDS = 150;
const WORLD_W = 2400;
const WORLD_H = 1800;

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const audio = createAudio();
const input = createInput(canvas);

let state = null;

/** A fresh vale, a fresh wanderer, a fresh first morning. */
function newGame() {
  const world = createWorld(20261130);
  const player = createPlayer();
  const pack = createWolfPack();
  return {
    world, player, pack,
    day: 1, hour: 8,
    weather: 'clear',
    rainDrops: [],
    lightning: 0, lightningTimer: 8,
    time: 0,
    paused: false,
    placement: null,
    logLines: [],
    startedAt: performance.now(),
  };
}

function log(message) {
  state.logLines.push(message);
  if (state.logLines.length > 4) state.logLines.shift();
  const logEl = document.getElementById('log');
  if (logEl) logEl.innerHTML = state.logLines.map((line) => `<div>${line}</div>`).join('');
}

function cameraOf() {
  return {
    x: clamp(state.player.x - VIEW_W / 2, 0, WORLD_W - VIEW_W),
    y: clamp(state.player.y - VIEW_H / 2, 0, WORLD_H - VIEW_H),
  };
}

function toWorld(sx, sy) {
  const cam = cameraOf();
  return { x: sx + cam.x, y: sy + cam.y };
}

/** Build the inventory bar from the player's pockets, plus spear and torch. */
function updateInventory() {
  const bar = document.getElementById('inventory');
  if (!bar) return;
  const slots = INVENTORY_ITEMS.map((item) => ({
    icon: item.icon, name: item.name, count: state.player.inventory[item.key] || 0,
  }));
  slots.push({ icon: '🔦', name: 'Torch', count: state.player.hasTorch ? (state.player.torchLit ? 'lit' : 'off') : 0 });
  slots.push({ icon: '🔱', name: 'Spear', count: state.player.hasSpear ? '✓' : 0 });
  bar.innerHTML = slots.map((slot) => `
    <div class="inv-slot">
      <div class="inv-icon">${slot.icon}</div>
      <div class="inv-name">${slot.name}</div>
      <div class="inv-count">${slot.count}</div>
    </div>`).join('');
}

/** Grey out the recipes the player cannot afford right now. */
function updateCraftButtons() {
  for (const key of Object.keys(RECIPES)) {
    const btn = document.getElementById(`craft-${key}`);
    if (!btn) continue;
    btn.disabled = !canCraft(state.player, state.world, key);
    btn.classList.toggle('armed', !!state.placement && state.placement.recipe === key);
  }
}

function armPlacement(recipeKey) {
  const recipe = RECIPES[recipeKey];
  if (!recipe || !recipe.placeable) return;
  if (!canCraft(state.player, state.world, recipeKey)) {
    log(`Not enough materials for a ${recipe.name.toLowerCase()}.`);
    return;
  }
  state.placement = { recipe: recipeKey, x: state.player.x + 60, y: state.player.y + 40 };
  document.getElementById('placement-name').textContent = recipe.name;
  document.getElementById('placement-banner').classList.remove('hidden');
  updateCraftButtons();
}

function disarmPlacement() {
  state.placement = null;
  document.getElementById('placement-banner').classList.add('hidden');
  updateCraftButtons();
}

function doCraft(recipeKey) {
  const recipe = RECIPES[recipeKey];
  if (!recipe) return;
  if (recipe.placeable) {
    armPlacement(recipeKey);
    return;
  }
  const message = craftInstant(state.player, state.world, recipeKey);
  if (message) {
    log(message);
    audio.craft();
    updateInventory();
  } else {
    log(`You cannot craft that right now.`);
  }
  updateCraftButtons();
}

function onWolfBite(damage) {
  if (state.player.dead) return;
  state.player.health = clamp(state.player.health - damage, 0, 100);
  state.player.hurtTimer = 0.4;
  audio.hurt();
  addFloater(renderer, state.player.x, state.player.y - 44, `-${damage}`, '#ff7a5c');
  log('A gloom wolf bites you!');
  if (state.player.health <= 0) {
    state.player.dead = true;
    showGameOver();
  }
}

function showGameOver() {
  document.getElementById('over-text').textContent =
    `You survived ${state.day} day${state.day === 1 ? '' : 's'} and drove off ${state.player.wolvesDrivenOff} wolves.`;
  document.getElementById('game-over').classList.remove('hidden');
}

function restart() {
  state = newGame();
  document.getElementById('game-over').classList.add('hidden');
  document.getElementById('title-card').classList.remove('faded');
  log('A new wanderer enters Emberfall Vale. Gather by day — the night is coming.');
  updateInventory();
  updateCraftButtons();
  applyScene(new URLSearchParams(window.location.search).get('scene'));
}

function onHowl() {
  audio.howl();
}

/** Staged starting states for the maker's screenshots: the same game, caught mid-play. */
function applyScene(scene) {
  if (!scene) return;
  // Staged shots show the game itself, not the title card.
  document.getElementById('title-card').style.display = 'none';
  const { world, player, pack } = state;
  const nearPine = world.nodes.find((n) => n.type === 'pine' && n.hp > 0);
  const nearBerry = world.nodes.find((n) => n.type === 'berry' && n.hp > 0);
  const putPlayerNear = (node, dx, dy) => {
    player.x = clamp(node.x + dx, 60, 2340);
    player.y = clamp(node.y + dy, 60, 1740);
  };
  const spawnWolfAt = (x, y) => pack.wolves.push({
    x, y, hp: 40, maxHp: 40, biteTimer: 0, flashTimer: 0,
    phase: Math.random() * 6, state: 'hunt', howlTimer: 9,
  });
  if (scene === 'day') {
    state.hour = 10;
    putPlayerNear(nearPine, 90, 60);
    Object.assign(player.inventory, { wood: 6, stone: 4, berry: 3, fibre: 2 });
  } else if (scene === 'night') {
    state.hour = 22.5;
    putPlayerNear(nearBerry, 80, 50);
    player.health = 78;
    player.hunger = 55;
    player.hasTorch = true;
    player.torchLit = true;
    Object.assign(player.inventory, { wood: 8, stone: 5, berry: 2, fibre: 3, meat: 1 });
    world.campfires.push({ x: player.x + 130, y: player.y - 60, lit: true, flicker: 2 });
    spawnWolfAt(player.x - 210, player.y - 100);
    spawnWolfAt(player.x - 260, player.y + 80);
    spawnWolfAt(player.x + 210, player.y + 150);
  } else if (scene === 'build') {
    state.hour = 17.4;
    putPlayerNear(nearPine, 110, 40);
    player.hasSpear = true;
    Object.assign(player.inventory, { wood: 12, stone: 8, berry: 2, fibre: 4 });
    world.campfires.push({ x: player.x - 90, y: player.y + 90, lit: true, flicker: 5 });
    world.walls.push({ x: player.x - 160, y: player.y + 40 });
    world.walls.push({ x: player.x - 160, y: player.y + 140 });
    world.walls.push({ x: player.x - 40, y: player.y + 170 });
    if (nearPine) nearPine.hp = 1;
  } else if (scene === 'storm') {
    state.hour = 18.8;
    state.weather = 'rain';
    state.lightning = 0.7;
    putPlayerNear(world.pond, -320, 120);
    player.x = clamp(world.pond.x - 320, 60, 2340);
    player.y = clamp(world.pond.y + 120, 60, 1740);
    player.health = 88;
    player.hunger = 64;
    Object.assign(player.inventory, { wood: 5, stone: 6, berry: 4, fibre: 2 });
    spawnWolfAt(player.x + 280, player.y + 180);
  }
  updateInventory();
  updateCraftButtons();
}

/* ---- wiring: clicks, keys, buttons ---- */

input.onClick = (sx, sy) => {
  audio.init();
  if (state.player.dead || state.paused) return;
  const worldPoint = toWorld(sx, sy);
  if (state.placement) {
    const message = placeBuilding(state.player, state.world, state.placement.recipe, worldPoint.x, worldPoint.y);
    if (message) log(message);
    if (message && (message.startsWith('Campfire lit') || message.startsWith('Palisade raised'))) {
      audio.fire();
      disarmPlacement();
    }
    updateInventory();
    updateCraftButtons();
    return;
  }
  const result = swingAt(state.player, state.world, state.pack.wolves, worldPoint.x, worldPoint.y);
  if (!result) return;
  if (result.kind === 'gather') {
    audio.chop();
    addFloater(renderer, worldPoint.x, worldPoint.y - 30, `+${result.amount} ${result.resource}`, '#ffe9a8');
    if (result.depleted) log(`${result.name} cleared — +${result.amount} ${result.resource}.`);
    updateInventory();
  } else if (result.kind === 'hit') {
    audio.wolfHit();
    addFloater(renderer, result.wolf.x, result.wolf.y - 36, `-${result.damage}`, '#ff7a5c');
    if (result.killed) {
      state.player.wolvesDrivenOff += 1;
      addItem(state.player, 'meat', 1);
      log('Wolf driven off! It leaves raw meat behind.');
      updateInventory();
    }
  }
};

canvas.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  if (state.placement) disarmPlacement();
});

input.onKey = (code) => {
  audio.init();
  if (code === 'KeyP') {
    if (!state.player.dead) state.paused = !state.paused;
    return;
  }
  if (code === 'KeyR' && state.player.dead) {
    restart();
    return;
  }
  if (code === 'KeyM') {
    log(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
    return;
  }
  if (state.player.dead || state.paused) return;
  if (code === 'Escape') {
    disarmPlacement();
    return;
  }
  if (code === 'KeyE') {
    if (eatBerry(state.player)) {
      audio.eat();
      log('Emberberry eaten. Sweet, and a little warm.');
      updateInventory();
    } else {
      log('No berries to eat — gather from a bush.');
    }
    return;
  }
  if (code === 'KeyQ') {
    if (state.player.hasTorch) {
      state.player.torchLit = !state.player.torchLit;
      log(state.player.torchLit ? 'Torch lit.' : 'Torch doused to save it.');
    } else {
      log('No torch yet — craft one from wood and fibre.');
    }
    return;
  }
  const craftKeys = { Digit1: 'campfire', Digit2: 'wall', Digit3: 'spear', Digit4: 'torch', Digit5: 'cook' };
  if (craftKeys[code]) doCraft(craftKeys[code]);
};

for (const key of Object.keys(RECIPES)) {
  const btn = document.getElementById(`craft-${key}`);
  if (btn) btn.addEventListener('click', () => doCraft(key));
}
document.getElementById('restart-btn').addEventListener('click', restart);
document.getElementById('inventory').addEventListener('click', (event) => {
  const slot = event.target.closest('.inv-slot');
  if (!slot) return;
  const name = slot.querySelector('.inv-name').textContent;
  if (name === 'Berry' && eatBerry(state.player)) {
    audio.eat();
    log('Emberberry eaten.');
    updateInventory();
  } else if (name === 'Cooked' && eatMeat(state.player, true)) {
    audio.eat();
    log('Cooked meat eaten. Strength returns.');
    updateInventory();
  } else if (name === 'Raw meat' && eatMeat(state.player, false)) {
    audio.eat();
    log('Raw meat eaten. It sits badly — cook it next time.');
    updateInventory();
  }
});

/* ---- the loop ---- */

let last = performance.now();

function frame(now) {
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  state.time += dt;

  if (!state.paused && !state.player.dead) {
    const prevHour = state.hour;
    state.hour += (dt / DAY_SECONDS) * 24;
    if (state.hour >= 24) {
      state.hour -= 24;
      state.day += 1;
      state.player.daysSurvived = state.day - 1;
      state.weather = Math.random() < 0.25 ? 'rain' : 'clear';
      log(`Day ${state.day} breaks over the vale. You survived the night.`);
    }
    if (state.weather === 'rain') {
      for (let i = 0; i < 3; i++) {
        state.rainDrops.push({ x: Math.random() * VIEW_W, y: -20 });
      }
      state.lightningTimer -= dt;
      if (state.lightningTimer <= 0) {
        state.lightning = 1;
        state.lightningTimer = 6 + Math.random() * 9;
      }
    }
    if (state.lightning > 0) state.lightning -= dt * 2.2;
    state.rainDrops = state.rainDrops
      .map((d) => ({ x: d.x - 60 * dt, y: d.y + 420 * dt }))
      .filter((d) => d.y < VIEW_H + 20);
    if (state.weather !== 'rain') state.rainDrops = [];

    movePlayer(state.player, state.world, input.keys, dt);
    const night = isNightHour(state.hour);
    drainVitals(state.player, state.world, night, dt);
    updateWolves(state.pack, state.world, state.player, night, state.day, dt, onWolfBite, onHowl);
    if (state.player.dead) showGameOver();

    if (state.placement) {
      const worldPoint = toWorld(input.mouse.x, input.mouse.y);
      state.placement.x = worldPoint.x;
      state.placement.y = worldPoint.y;
    }
    for (const floater of renderer.floaters) {
      floater.y -= dt * 34;
      floater.life -= dt;
    }
    renderer.floaters = renderer.floaters.filter((f) => f.life > 0);
    if (state.time > 6) document.getElementById('title-card').classList.add('faded');
    updateHud(state);
    updateCraftButtons();
  }

  renderWorld(renderer, state);
  requestAnimationFrame(frame);
}

/* ---- boot ---- */

state = newGame();
log('A new wanderer enters Emberfall Vale. Gather by day — the night is coming.');
updateInventory();
updateCraftButtons();
applyScene(new URLSearchParams(window.location.search).get('scene'));
renderWorld(renderer, state);
updateHud(state);
requestAnimationFrame(frame);
