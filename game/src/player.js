// Movement and vehicles. Pure logic over the shared state object: the
// browser loop feeds it keyboard input, the Node playtest feeds it an
// autopilot vector, and both get identical physics.
//
// Three ways to cross the valley, each with its own terrain rules:
//   foot — anywhere on land, wades the ford and the marsh, sprints on stamina
//   cart — fast on the cart road, slow on grass, blocked by water
//   boat — only on river, channel, marsh pool and lake; the current pushes

import { SPEED } from './config.js';
import {
  canStand, dist, inFord, inMarsh, inPaddy, isWater, onBridge, onRoad,
  distToPolyline, RIVER,
} from './world.js';

export function nearestVehicle(state, maxDist = 105) {
  const p = state.player;
  let best = null;
  let bestD = maxDist;
  for (const v of state.vehicles) {
    const d = dist(p.x, p.y, v.x, v.y);
    if (d < bestD) { best = v; bestD = d; }
  }
  return best;
}

function dismountSpot(state, vehicle) {
  // Search a ring around the vehicle for the first spot the keeper can
  // stand on foot — a dock edge, a shore, the roadside.
  for (const r of [64, 84, 108, 136, 168]) {
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + vehicle.angle;
      const x = vehicle.x + Math.cos(a) * r;
      const y = vehicle.y + Math.sin(a) * r;
      if (canStand(x, y, 'foot') && !isWater(x, y)) return { x, y };
    }
  }
  return null;
}

export function toggleMount(state) {
  const p = state.player;
  if (p.mode !== 'foot') {
    const vehicle = state.vehicles.find((v) => v.id === p.vehicleId);
    const spot = vehicle && dismountSpot(state, vehicle);
    if (!spot) return { type: 'toast', text: 'No shore here — row closer to land.' };
    p.x = spot.x; p.y = spot.y;
    p.mode = 'foot'; p.vehicleId = null;
    p.vx = 0; p.vy = 0;
    return { type: 'dismount', text: vehicle.kind === 'boat' ? 'You step ashore.' : 'You hop off the cart.' };
  }
  const vehicle = nearestVehicle(state);
  if (!vehicle) return null;
  p.mode = vehicle.kind;
  p.vehicleId = vehicle.id;
  p.x = vehicle.x; p.y = vehicle.y;
  p.vx = 0; p.vy = 0;
  return {
    type: 'mount',
    text: vehicle.kind === 'boat'
      ? 'You push off in the dugout boat. WASD rows, E steps ashore.'
      : 'You climb onto the wooden cart. Roads are fast, grass is slow.',
  };
}

function terrainSpeed(state, sprinting) {
  const p = state.player;
  if (p.mode === 'boat') return SPEED.boat;
  if (p.mode === 'cart') {
    if (onRoad(p.x, p.y) || onBridge(p.x, p.y)) return SPEED.cartRoad;
    if (inMarsh(p.x, p.y)) return SPEED.cartMarsh;
    return SPEED.cartGrass;
  }
  if (inFord(p.x, p.y) || inPaddy(p.x, p.y)) return SPEED.wade;
  if (inMarsh(p.x, p.y)) return SPEED.walk * 0.72;
  return sprinting && p.stamina > 0.02 ? SPEED.sprint : SPEED.walk;
}

export function stepPlayer(state, input, dt) {
  const p = state.player;
  const moving = Math.hypot(input.x, input.y) > 0.01;
  const sprinting = input.sprint && p.mode === 'foot' && moving;
  if (sprinting) p.stamina = Math.max(0, p.stamina - dt * 0.34);
  else p.stamina = Math.min(1, p.stamina + dt * 0.22);

  const top = terrainSpeed(state, sprinting);
  const accel = p.mode === 'foot' ? 9 : 3.4;
  const k = Math.min(1, accel * dt);
  p.vx += (input.x * top - p.vx) * k;
  p.vy += (input.y * top - p.vy) * k;

  // River current: a gentle push downstream while boating on the river
  // itself (not the still lake or the reed channel).
  if (p.mode === 'boat' && distToPolyline(p.x, p.y, RIVER) < 110) {
    p.vx += 30 * dt * 8;
    p.vy += 24 * dt * 8;
  }

  // Axis-separated collision so the keeper slides along banks and walls
  // instead of sticking to them.
  const nx = p.x + p.vx * dt;
  if (canStand(nx, p.y, p.mode)) p.x = nx; else p.vx *= 0.25;
  const ny = p.y + p.vy * dt;
  if (canStand(p.x, ny, p.mode)) p.y = ny; else p.vy *= 0.25;

  const speed = Math.hypot(p.vx, p.vy);
  p.speed = speed;
  if (speed > 24) {
    p.face = Math.atan2(p.vy, p.vx);
    p.walkCycle += speed * dt * 0.045;
    state.stats.distance += speed * dt;
  }

  if (p.mode !== 'foot') {
    const vehicle = state.vehicles.find((v) => v.id === p.vehicleId);
    if (vehicle) {
      vehicle.x = p.x;
      vehicle.y = p.y;
      if (speed > 30) {
        let diff = p.face - vehicle.angle;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        vehicle.angle += diff * Math.min(1, dt * 5);
      }
    }
  }
  return state;
}
