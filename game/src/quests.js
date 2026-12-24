// Quest chain, dialogue, collectibles and the marsh spirits.
// Five stages take the keeper across the whole valley three ways:
//   1. lamp oil from Ibu Sari            (on foot, village)
//   2. light the Pinewood Lantern       (on foot, forest lane)
//   3. cart a parcel to the windmill    (cart road over the bridge)
//   4. light the Marsh Lantern          (boat up the reed channel)
//   5. light the Lake Lantern, then ring the Sunken Bell (boat, then cart)

import { FIREFLIES, LANDMARKS, LANTERNS, NPCS, SPICES, VEHICLES, dist, inMarsh } from './world.js';
import { nearestVehicle, toggleMount } from './player.js';

export function createState() {
  return {
    stage: 0,
    step: 0,
    oil: false,
    parcel: false,
    lanterns: { pine: false, marsh: false, lake: false },
    done: false,
    player: {
      x: LANDMARKS.spawn.x, y: LANDMARKS.spawn.y, vx: 0, vy: 0,
      face: -Math.PI / 2, mode: 'foot', vehicleId: null,
      stamina: 1, walkCycle: 0, speed: 0,
    },
    vehicles: VEHICLES.map((v) => ({ ...v })),
    npcs: NPCS.map((n) => ({ ...n, line: 0, tx: n.x, ty: n.y })),
    fireflies: FIREFLIES.map((f) => ({ ...f, got: false })),
    spices: SPICES.map((s) => ({ ...s, got: false })),
    spirits: [
      { x: 2240, y: 1010, stun: 0 }, { x: 2540, y: 1230, stun: 0 },
      { x: 2380, y: 1360, stun: 0 },
    ],
    dialog: null,
    toast: null,
    toastT: 0,
    pulseT: 0,
    pulseCd: 0,
    time: 0,
    stats: { distance: 0, startedAt: 0, finishedAt: 0 },
  };
}

const OBJECTIVES = [
  {
    title: 'Get lamp oil from Ibu Sari',
    hint: 'She waits by the village houses. Press E to talk.',
    target: { x: 478, y: 1852, r: 96 },
    route: [[478, 1852]],
  },
  {
    title: 'Light the Pinewood Lantern',
    hint: 'Follow the forest lane north from the village.',
    target: { x: 520, y: 500, r: 118 },
    route: [[455, 1520], [495, 1060], [520, 660], [520, 520]],
  },
  {
    title: 'Fetch the parcel from the storehouse',
    hint: 'Back in Lantern Village, west side. Then take the cart.',
    target: { x: 338, y: 1812, r: 100 },
    route: [[520, 660], [495, 1060], [455, 1520], [430, 1780], [338, 1812]],
    steps: [
      null,
      {
        title: 'Cart the parcel to Pak Wira at the windmill',
        hint: 'The cart road crosses the wooden bridge. Grass is slow.',
        target: { x: 1752, y: 528, r: 128 },
        route: [[545, 1978], [750, 1630], [1070, 1350], [1370, 1105], [1665, 945], [1725, 680], [1752, 528]],
      },
    ],
  },
  {
    title: 'Row to the Marsh Lantern and light it',
    hint: "Nel's boat waits at the east dock. Follow the river, then the reed channel.",
    target: { x: 2380, y: 1120, r: 172 },
    route: [[1725, 680], [1665, 945], [1795, 1195], [1705, 1162], [1860, 1350],
            [1930, 1448], [2100, 1330], [2260, 1210], [2380, 1120]],
  },
  {
    title: 'Light the Lake Lantern',
    hint: 'Row back down the channel and follow the river into Glass Lake.',
    target: { x: 2620, y: 1980, r: 180 },
    route: [[2260, 1210], [2100, 1330], [1930, 1448], [2070, 1590], [2280, 1790], [2480, 1940], [2620, 1980]],
    steps: [
      null,
      {
        title: 'Ring the Sunken Bell',
        hint: 'Dock on the east shore, take the keeper cart north to the Bell Tower.',
        target: { x: 2720, y: 470, r: 178 },
        route: [[2620, 2150], [2900, 2060], [3060, 1975], [3085, 1500], [2970, 1000], [2780, 620], [2720, 530]],
      },
    ],
  },
];

export function objective(state) {
  if (state.done) return null;
  const base = OBJECTIVES[state.stage];
  if (base.steps && state.step === 1) return base.steps[1];
  return base;
}

export const lanternCount = (state) =>
  Object.values(state.lanterns).filter(Boolean).length;

// Dusk deepens as the quest advances: morning in the village, full
// lantern-light by the lake.
export function darknessFor(state) {
  if (state.done) return 0.3;
  return [0.04, 0.1, 0.16, 0.34, 0.42][state.stage] ?? 0.2;
}

function advance(state, event) {
  const base = OBJECTIVES[state.stage];
  if (base.steps && state.step === 0) state.step = 1;
  else { state.stage += 1; state.step = 0; }
  return event;
}

function questAction(state) {
  const obj = objective(state);
  if (!obj) return null;
  const p = state.player;
  if (dist(p.x, p.y, obj.target.x, obj.target.y) > obj.target.r) return null;

  if (state.stage === 0) {
    state.oil = true;
    return advance(state, { type: 'quest', text: 'Ibu Sari presses the warm oil flask into your hands.' });
  }
  if (state.stage === 1) {
    state.lanterns.pine = true;
    return advance(state, { type: 'lantern', id: 'pine', text: 'The Pinewood Lantern blooms gold. 1 of 3 lit.' });
  }
  if (state.stage === 2 && state.step === 0) {
    state.parcel = true;
    return advance(state, { type: 'quest', text: 'Parcel shouldered. The wooden cart waits by the lane.' });
  }
  if (state.stage === 2 && state.step === 1) {
    state.parcel = false;
    return advance(state, { type: 'quest', text: 'Pak Wira unwraps new mill sails. "Dry as a bone. Keeper work."' });
  }
  if (state.stage === 3) {
    if (p.mode !== 'boat') return { type: 'toast', text: 'The lantern stands in deep marsh water — come by boat.' };
    state.lanterns.marsh = true;
    return advance(state, { type: 'lantern', id: 'marsh', text: 'The Marsh Lantern answers the fireflies. 2 of 3 lit.' });
  }
  if (state.stage === 4 && state.step === 0) {
    if (p.mode !== 'boat') return { type: 'toast', text: 'The Lake Lantern stands on its island — come by boat.' };
    state.lanterns.lake = true;
    return advance(state, { type: 'lantern', id: 'lake', text: 'The Lake Lantern mirrors itself in Glass Lake. 3 of 3 lit.' });
  }
  if (state.stage === 4 && state.step === 1) {
    state.done = true;
    state.stats.finishedAt = state.time;
    // The valley gathers at the bell plaza for the finale.
    const ring = [[2568, 596], [2632, 648], [2808, 648], [2876, 592], [2596, 516], [2848, 512]];
    state.npcs.forEach((n, i) => { n.tx = ring[i][0]; n.ty = ring[i][1]; });
    return { type: 'bell', text: 'THE TIDE IS LIT — the Sunken Bell rings, and the sea comes home.' };
  }
  return null;
}

// One interact key for everything: quest first, then people, then vehicles.
// While mounted, E steps off — unless a quest target is in reach, so the
// lanterns can be lit from the boat.
export function tryInteract(state) {
  const p = state.player;
  const quest = questAction(state);
  if (quest) return quest;
  if (p.mode !== 'foot') return toggleMount(state);
  // A vehicle you are standing right beside wins over conversation, so
  // boarding the cart never turns into small talk with a bystander.
  const closeVehicle = nearestVehicle(state, 82);
  if (closeVehicle) return toggleMount(state);
  for (const npc of state.npcs) {
    if (dist(p.x, p.y, npc.x, npc.y) < 92) {
      const line = npc.lines[npc.line % npc.lines.length];
      npc.line += 1;
      state.dialog = { name: npc.name, line, t: 4.2 };
      return { type: 'dialog', text: `${npc.name}: ${line}` };
    }
  }
  if (nearestVehicle(state)) return toggleMount(state);
  return null;
}

export function interactPrompt(state) {
  const p = state.player;
  const obj = objective(state);
  if (obj && dist(p.x, p.y, obj.target.x, obj.target.y) <= obj.target.r) {
    if (state.stage === 0) return 'E — Talk to Ibu Sari';
    if (state.stage === 2 && state.step === 0) return 'E — Take the parcel';
    if (state.stage === 2) return 'E — Deliver the parcel';
    if (state.stage === 4 && state.step === 1) return 'E — Ring the Sunken Bell';
    return 'E — Light the lantern';
  }
  if (p.mode !== 'foot') return p.mode === 'boat' ? 'E — Step ashore' : 'E — Hop off the cart';
  const closeVehicle = nearestVehicle(state, 82);
  if (closeVehicle) return closeVehicle.kind === 'boat' ? 'E — Take the boat' : 'E — Take the cart';
  for (const npc of state.npcs) {
    if (dist(p.x, p.y, npc.x, npc.y) < 92) return `E — Talk to ${npc.name}`;
  }
  const v = nearestVehicle(state);
  if (v) return v.kind === 'boat' ? 'E — Take the boat' : 'E — Take the cart';
  return null;
}

// Lantern pulse: a ring of light that sends mud spirits splashing back.
export function pulse(state) {
  if (state.pulseCd > 0) return false;
  state.pulseT = 0.55;
  state.pulseCd = 1.6;
  for (const s of state.spirits) {
    const d = dist(state.player.x, state.player.y, s.x, s.y);
    if (d < 300) {
      const a = Math.atan2(s.y - state.player.y, s.x - state.player.x);
      s.x += Math.cos(a) * 260;
      s.y += Math.sin(a) * 260;
      s.stun = 3.5;
    }
  }
  return true;
}

export function updateWorld(state, dt) {
  state.time += dt;
  if (state.toastT > 0) state.toastT -= dt;
  if (state.dialog) {
    state.dialog.t -= dt;
    if (state.dialog.t <= 0) state.dialog = null;
  }
  state.pulseCd = Math.max(0, state.pulseCd - dt);
  state.pulseT = Math.max(0, state.pulseT - dt);

  const p = state.player;
  for (const f of state.fireflies) {
    if (!f.got && dist(p.x, p.y, f.x, f.y) < 56) {
      f.got = true;
      state.toast = `Firefly gathered (${state.fireflies.filter((x) => x.got).length}/12) — it rides in your lantern.`;
      state.toastT = 2.6;
    }
  }
  for (const s of state.spices) {
    if (!s.got && dist(p.x, p.y, s.x, s.y) < 52) {
      s.got = true;
      state.toast = `Wild spice picked (${state.spices.filter((x) => x.got).length}/8) for Ibu Sari's kitchen.`;
      state.toastT = 2.6;
    }
  }

  // Mud spirits drift toward the keeper in the marsh; a touch only
  // splashes you back — there is no game over in Arusara.
  for (const s of state.spirits) {
    s.stun = Math.max(0, s.stun - dt);
    const d = dist(p.x, p.y, s.x, s.y);
    if (s.stun <= 0 && inMarsh(p.x, p.y) && d < 340 && d > 4) {
      const sp = 118 * dt;
      s.x += ((p.x - s.x) / d) * sp;
      s.y += ((p.y - s.y) / d) * sp;
    }
    if (s.stun <= 0 && d < 44 && p.mode === 'foot') {
      const a = Math.atan2(p.y - s.y, p.x - s.x);
      p.vx += Math.cos(a) * 420;
      p.vy += Math.sin(a) * 420;
      s.stun = 2.2;
      state.toast = 'A mud spirit splashes you! Pulse your lantern with Space.';
      state.toastT = 2.6;
    }
  }

  // Villagers walk to their finale spots once the bell has rung.
  for (const n of state.npcs) {
    const d = dist(n.x, n.y, n.tx, n.ty);
    if (d > 6) {
      const sp = Math.min(d, 250 * dt);
      n.x += ((n.tx - n.x) / d) * sp;
      n.y += ((n.ty - n.y) / d) * sp;
    }
  }
}

export { LANTERNS };
