/* Everything the eye sees: the vale, the wanderer, the wolves, the firelight,
   the day-night dark and the rain — plus the HUD numbers in the page. */

import { clamp, distance } from './util.js';
import { WORLD_WIDTH, WORLD_HEIGHT } from './world.js';

const VIEW_W = 1280;
const VIEW_H = 800;

/** Pre-rendered darkness layer so the night can be cut with pools of light. */
function makeDarkLayer() {
  const layer = document.createElement('canvas');
  layer.width = VIEW_W;
  layer.height = VIEW_H;
  return layer;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const dark = makeDarkLayer();
  const darkCtx = dark.getContext('2d');
  return { ctx, dark, darkCtx, floaters: [] };
}

/** A short floating label, e.g. "+1 Wood", rising off a point in the world. */
export function addFloater(renderer, x, y, text, color) {
  renderer.floaters.push({ x, y, text, color: color || '#ffe9a8', life: 1.4 });
}

function drawPine(ctx, x, y, size, sway, tint) {
  const greens = ['#2e6b34', '#357a3a', '#2a5f30'];
  ctx.fillStyle = '#5a3d22';
  ctx.fillRect(x - 3 * size, y - 6 * size, 6 * size, 16 * size);
  ctx.fillStyle = greens[tint % 3];
  for (let layer = 0; layer < 3; layer++) {
    const w = (34 - layer * 9) * size;
    const top = y - 14 * size - layer * 16 * size;
    ctx.beginPath();
    ctx.moveTo(x - w / 2 + Math.sin(sway + layer) * 2, top + 18 * size);
    ctx.lineTo(x, top);
    ctx.lineTo(x + w / 2 + Math.sin(sway + layer) * 2, top + 18 * size);
    ctx.closePath();
    ctx.fill();
  }
}

function drawOak(ctx, x, y, size, sway, tint) {
  const greens = ['#4d8a35', '#5d9c3e', '#437a2e'];
  ctx.fillStyle = '#6b4a26';
  ctx.fillRect(x - 4 * size, y - 4 * size, 8 * size, 18 * size);
  ctx.fillStyle = greens[tint % 3];
  const blobs = [[0, -26, 26], [-18, -14, 18], [18, -14, 18], [0, -38, 18]];
  for (const [bx, by, r] of blobs) {
    ctx.beginPath();
    ctx.arc(x + bx * size + Math.sin(sway) * 1.5, y + by * size, r * size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawRock(ctx, x, y, size) {
  ctx.fillStyle = '#8d8d94';
  ctx.beginPath();
  ctx.moveTo(x - 20 * size, y + 6 * size);
  ctx.lineTo(x - 12 * size, y - 14 * size);
  ctx.lineTo(x + 8 * size, y - 18 * size);
  ctx.lineTo(x + 22 * size, y + 2 * size);
  ctx.lineTo(x + 10 * size, y + 10 * size);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9a9b0';
  ctx.beginPath();
  ctx.moveTo(x - 12 * size, y - 14 * size);
  ctx.lineTo(x + 8 * size, y - 18 * size);
  ctx.lineTo(x + 2 * size, y - 4 * size);
  ctx.closePath();
  ctx.fill();
}

function drawBerryBush(ctx, x, y, size, hp, maxHp) {
  ctx.fillStyle = '#3f7a2e';
  ctx.beginPath();
  ctx.arc(x, y - 6 * size, 20 * size, 0, Math.PI * 2);
  ctx.arc(x - 14 * size, y + 2 * size, 13 * size, 0, Math.PI * 2);
  ctx.arc(x + 14 * size, y + 2 * size, 13 * size, 0, Math.PI * 2);
  ctx.fill();
  const berries = Math.ceil((hp / maxHp) * 7);
  ctx.fillStyle = '#e84a5f';
  for (let i = 0; i < berries; i++) {
    const a = (i / 7) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * 13 * size, y - 4 * size + Math.sin(a) * 8 * size, 3.2 * size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFlax(ctx, x, y, size, sway) {
  ctx.strokeStyle = '#7fae4e';
  ctx.lineWidth = 2;
  for (let i = -2; i <= 2; i++) {
    const lean = Math.sin(sway + i) * 3;
    ctx.beginPath();
    ctx.moveTo(x + i * 6 * size, y + 8 * size);
    ctx.quadraticCurveTo(x + i * 6 * size + lean, y - 8 * size, x + i * 6 * size + lean * 2, y - 20 * size);
    ctx.stroke();
    ctx.fillStyle = '#b48ae0';
    ctx.beginPath();
    ctx.arc(x + i * 6 * size + lean * 2, y - 22 * size, 3 * size, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawWolf(ctx, wolf) {
  const flash = wolf.flashTimer > 0;
  ctx.save();
  ctx.translate(wolf.x, wolf.y + Math.sin(wolf.phase) * 1.5);
  ctx.fillStyle = flash ? '#e8e8e8' : '#5d6578';
  ctx.strokeStyle = '#8b93a8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const dir = wolf.state === 'flee' ? 1 : -1;
  ctx.beginPath();
  ctx.arc(20 * dir, -8, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(14 * dir, -16);
  ctx.lineTo(18 * dir, -26);
  ctx.lineTo(23 * dir, -15);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-24, 2);
  ctx.lineTo(-34, -6);
  ctx.lineTo(-30, 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath();
  ctx.arc(23 * dir, -9, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2c2f38';
  for (const [lx, ly] of [[-12, 10], [10, 10], [-12, -2], [10, -2]]) {
    ctx.fillRect(lx - 2, ly + Math.sin(wolf.phase + lx) * 2, 4, 8);
  }
  ctx.restore();
  if (wolf.hp < wolf.maxHp) {
    ctx.fillStyle = '#2a2419';
    ctx.fillRect(wolf.x - 20, wolf.y - 34, 40, 5);
    ctx.fillStyle = '#ff5a3c';
    ctx.fillRect(wolf.x - 20, wolf.y - 34, 40 * (wolf.hp / wolf.maxHp), 5);
  }
}

function drawPlayer(ctx, player, time) {
  ctx.save();
  ctx.translate(player.x, player.y);
  if (player.hurtTimer > 0 && Math.floor(time * 14) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = player.moving ? Math.sin(player.walkPhase) * 2 : 0;
  ctx.fillStyle = '#20242c';
  ctx.fillRect(-9, 6 + bob * 0.3, 8, 12);
  ctx.fillRect(1, 6 - bob * 0.3, 8, 12);
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath();
  ctx.roundRect(-13, -12, 26, 26, 7);
  ctx.fill();
  ctx.fillStyle = '#3a5a2e';
  ctx.beginPath();
  ctx.roundRect(-13, -12, 26, 10, 5);
  ctx.fill();
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(0, -20, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a2e';
  ctx.beginPath();
  ctx.arc(0, -23, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  if (player.hasSpear) {
    ctx.save();
    ctx.rotate(player.swingTimer > 0 ? -0.9 + (0.38 - player.swingTimer) * 3.2 : 0.5);
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14 * player.facing, -8);
    ctx.lineTo(34 * player.facing, -26);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(34 * player.facing, -26);
    ctx.lineTo(42 * player.facing, -34);
    ctx.lineTo(38 * player.facing, -22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  if (player.torchLit) {
    const glow = ctx.createRadialGradient(0, -10, 4, 0, -10, 60);
    glow.addColorStop(0, 'rgba(255, 190, 90, 0.5)');
    glow.addColorStop(1, 'rgba(255, 190, 90, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -10, 60, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawCampfire(ctx, fire, time) {
  const flicker = Math.sin(time * 9 + fire.flicker) * 2 + Math.sin(time * 23 + fire.flicker) * 1.2;
  ctx.fillStyle = '#6b6b72';
  for (const [sx, sy] of [[-14, 4], [14, 4], [0, -6]]) {
    ctx.beginPath();
    ctx.arc(fire.x + sx, fire.y + sy, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5a3d22';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(fire.x - 12, fire.y + 6);
  ctx.lineTo(fire.x + 12, fire.y - 2);
  ctx.moveTo(fire.x + 12, fire.y + 6);
  ctx.lineTo(fire.x - 12, fire.y - 2);
  ctx.stroke();
  const flame = 16 + flicker;
  const grad = ctx.createRadialGradient(fire.x, fire.y - 8, 2, fire.x, fire.y - 8, flame + 12);
  grad.addColorStop(0, 'rgba(255, 240, 160, 0.95)');
  grad.addColorStop(0.5, 'rgba(255, 140, 40, 0.85)');
  grad.addColorStop(1, 'rgba(200, 60, 20, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(fire.x - flame * 0.55, fire.y);
  ctx.quadraticCurveTo(fire.x - flame * 0.3, fire.y - flame * 1.4, fire.x, fire.y - flame * 1.5);
  ctx.quadraticCurveTo(fire.x + flame * 0.3, fire.y - flame * 1.4, fire.x + flame * 0.55, fire.y);
  ctx.closePath();
  ctx.fill();
}

/** Darkness of the hour: 0 at noon, 1 in the deep night. */
export function darknessAt(hour) {
  if (hour >= 6 && hour < 18) {
    const t = (hour - 6) / 12;
    return 0.12 * Math.sin(t * Math.PI);
  }
  const night = hour >= 18 ? (hour - 18) / 12 : (hour + 6) / 12;
  return 0.42 + 0.5 * Math.sin(night * Math.PI);
}

export function isNightHour(hour) {
  return hour < 6 || hour >= 18;
}

export function hourLabel(hour) {
  if (hour < 5) return 'Deep night';
  if (hour < 7) return 'Dawn';
  if (hour < 11) return 'Morning';
  if (hour < 15) return 'Midday';
  if (hour < 18) return 'Afternoon';
  if (hour < 20) return 'Dusk';
  if (hour < 23) return 'Night';
  return 'Deep night';
}

/** Draw one frame of the world from the camera's point of view. */
export function renderWorld(renderer, state) {
  const { ctx, dark, darkCtx } = renderer;
  const { world, player, pack, time } = state;
  const hour = state.hour;
  const camX = clamp(player.x - VIEW_W / 2, 0, WORLD_WIDTH - VIEW_W);
  const camY = clamp(player.y - VIEW_H / 2, 0, WORLD_HEIGHT - VIEW_H);

  ctx.save();
  ctx.translate(-camX, -camY);

  ctx.fillStyle = isNightHour(hour) ? '#2c3d24' : '#5d8a42';
  ctx.fillRect(camX - 10, camY - 10, VIEW_W + 20, VIEW_H + 20);
  for (const patch of world.grassPatches) {
    if (patch.x < camX - 120 || patch.x > camX + VIEW_W + 120) continue;
    ctx.fillStyle = patch.shade > 0.5 ? 'rgba(70, 120, 50, 0.35)' : 'rgba(120, 160, 70, 0.3)';
    ctx.beginPath();
    ctx.ellipse(patch.x, patch.y, patch.r, patch.r * 0.6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const pond = world.pond;
  ctx.fillStyle = '#3a7bd5';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.ellipse(pond.x - 40, pond.y - 30, pond.rx * 0.55, pond.ry * 0.3, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8b078';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.rx + 4, pond.ry + 4, 0, 0, Math.PI * 2);
  ctx.stroke();

  for (const flower of world.flowers) {
    if (flower.x < camX - 10 || flower.x > camX + VIEW_W + 10) continue;
    ctx.fillStyle = flower.color;
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  const drawables = [];
  for (const node of world.nodes) {
    if (node.hp <= 0) continue;
    drawables.push({ y: node.y, draw: () => {
      if (node.type === 'pine') drawPine(ctx, node.x, node.y, node.size, node.sway + time * 0.7, node.tint);
      else if (node.type === 'oak') drawOak(ctx, node.x, node.y, node.size, node.sway + time * 0.7, node.tint);
      else if (node.type === 'rock') drawRock(ctx, node.x, node.y, node.size);
      else if (node.type === 'berry') drawBerryBush(ctx, node.x, node.y, node.size, node.hp, node.maxHp);
      else drawFlax(ctx, node.x, node.y, node.size, node.sway + time);
      if (node.hp < node.maxHp) {
        ctx.fillStyle = '#2a2419';
        ctx.fillRect(node.x - 18, node.y - 58 * node.size, 36, 5);
        ctx.fillStyle = '#ffb347';
        ctx.fillRect(node.x - 18, node.y - 58 * node.size, 36 * (node.hp / node.maxHp), 5);
      }
    }});
  }
  for (const wall of world.walls) {
    drawables.push({ y: wall.y, draw: () => {
      ctx.fillStyle = '#7a5a34';
      ctx.fillRect(wall.x - 24, wall.y - 34, 48, 36);
      ctx.fillStyle = '#8f6d40';
      for (let i = -1; i <= 1; i++) ctx.fillRect(wall.x + i * 16 - 4, wall.y - 40, 8, 42);
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(wall.x - 24, wall.y - 6, 48, 4);
    }});
  }
  for (const fire of world.campfires) {
    drawables.push({ y: fire.y, draw: () => drawCampfire(ctx, fire, time) });
  }
  for (const wolf of pack.wolves) {
    if (wolf.hp <= 0) continue;
    drawables.push({ y: wolf.y, draw: () => drawWolf(ctx, wolf) });
  }
  drawables.push({ y: player.y, draw: () => drawPlayer(ctx, player, time) });
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  if (state.placement) {
    ctx.strokeStyle = '#ffb347';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.arc(state.placement.x, state.placement.y, 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  for (const floater of renderer.floaters) {
    ctx.globalAlpha = clamp(floater.life, 0, 1);
    ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
    ctx.fillStyle = floater.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.7)';
    ctx.lineWidth = 3;
    ctx.strokeText(floater.text, floater.x, floater.y);
    ctx.fillText(floater.text, floater.x, floater.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  const darkLevel = darknessAt(hour);
  darkCtx.clearRect(0, 0, VIEW_W, VIEW_H);
  darkCtx.fillStyle = `rgba(8, 12, 34, ${darkLevel})`;
  darkCtx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (darkLevel > 0.05) {
    darkCtx.globalCompositeOperation = 'destination-out';
    const cutLight = (wx, wy, radius, strength) => {
      const sx = wx - camX;
      const sy = wy - camY;
      const grad = darkCtx.createRadialGradient(sx, sy, 6, sx, sy, radius);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      darkCtx.fillStyle = grad;
      darkCtx.beginPath();
      darkCtx.arc(sx, sy, radius, 0, Math.PI * 2);
      darkCtx.fill();
    };
    cutLight(player.x, player.y, player.torchLit ? 260 : 150, 0.85);
    for (const fire of world.campfires) cutLight(fire.x, fire.y, 260, 0.95);
    darkCtx.globalCompositeOperation = 'source-over';
  }
  ctx.drawImage(dark, 0, 0);

  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(180, 200, 230, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (const drop of state.rainDrops) {
      ctx.moveTo(drop.x, drop.y);
      ctx.lineTo(drop.x - 3, drop.y + 12);
    }
    ctx.stroke();
  }
  if (state.lightning > 0) {
    ctx.fillStyle = `rgba(220, 230, 255, ${state.lightning * 0.35})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  if (state.paused && !player.dead) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 42px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '18px "Trebuchet MS", sans-serif';
    ctx.fillText('Press P to carry on', VIEW_W / 2, VIEW_H / 2 + 34);
    ctx.textAlign = 'left';
  }
}

/** Keep the page HUD in step with the game state. */
export function updateHud(state) {
  const { player } = state;
  const setWidth = (id, pct) => {
    const el = document.getElementById(id);
    if (el) el.style.width = `${clamp(pct, 0, 100)}%`;
  };
  setWidth('health-fill', player.health);
  setWidth('hunger-fill', player.hunger);
  setWidth('warmth-fill', player.warmth);
  const setText = (id, text) => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };
  setText('health-num', Math.round(player.health));
  setText('hunger-num', Math.round(player.hunger));
  setText('warmth-num', player.warmth > 66 ? 'warm' : player.warmth > 33 ? 'chilly' : 'freezing');
  setText('day-label', `DAY ${state.day}`);
  setText('time-label', `${hourLabel(state.hour)} — ${Math.floor(state.hour)}:${String(Math.floor((state.hour % 1) * 60)).padStart(2, '0')}`);
  setText('weather-label', state.weather === 'rain' ? 'Rain — cold and wet' : isNightHour(state.hour) ? 'Night — wolves hunt' : 'Clear skies');
  setText('score-label', `Wolves driven off: ${player.wolvesDrivenOff}`);
  const dayProgress = ((state.hour - 6 + 24) % 24) / 24;
  const sun = document.getElementById('sun-marker');
  const moon = document.getElementById('moon-marker');
  if (sun) sun.style.left = `${dayProgress * 100}%`;
  if (moon) moon.style.left = `${((dayProgress + 0.5) % 1) * 100}%`;
}
