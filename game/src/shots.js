// Deterministic screenshot poses (?shot=cover|map|marsh|bell&seed=1).
// Each pose sets a real, reachable game state directly — quest stage,
// lit lanterns, vehicle, camera — and freezes time, so the shipped
// screenshots are honest frames of the game and reproduce exactly.
//   cover — cart on the wooden bridge, route dots to the windmill,
//           river, marsh, Pinewood and Bell Tower in one vista
//   map   — the full valley map open mid-quest, route drawn
//   marsh — dusk rain in the Sunken Marsh, boat by the lit lantern
//   bell  — finale at the bell plaza, villagers gathered, banner up

export function applyShot(state, ui, name) {
  const p = state.player;
  const cart1 = state.vehicles.find((v) => v.id === 'cart1');
  const boat = state.vehicles.find((v) => v.id === 'boat1');
  const cart2 = state.vehicles.find((v) => v.id === 'cart2');
  ui.title = false;
  ui.map = false;
  ui.journal = false;
  ui.paused = false;
  state.dialog = null;
  state.toast = null;
  state.toastT = 0;

  if (name === 'cover') {
    state.stage = 2;
    state.step = 1;
    state.oil = true;
    state.parcel = true;
    state.lanterns.pine = true;
    p.mode = 'cart';
    p.vehicleId = 'cart1';
    p.x = 1718; p.y = 652;
    p.face = -1.28;
    p.speed = 470;
    p.walkCycle = 3.1;
    cart1.x = p.x; cart1.y = p.y; cart1.angle = -1.28;
    boat.x = 1705; boat.y = 1162; boat.angle = 0.7;
    state.time = 12.4;
    return { x: 1760, y: 782, zoom: 0.58 };
  }

  if (name === 'map') {
    state.stage = 3;
    state.step = 0;
    state.oil = true;
    state.lanterns.pine = true;
    p.mode = 'boat';
    p.vehicleId = 'boat1';
    p.x = 2180; p.y = 1272;
    p.face = -0.62;
    p.speed = 300;
    boat.x = p.x; boat.y = p.y; boat.angle = -0.62;
    cart1.x = 1690; cart1.y = 560; cart1.angle = 0.4;
    state.fireflies.slice(0, 4).forEach((f) => { f.got = true; });
    state.spices.slice(0, 3).forEach((s) => { s.got = true; });
    state.time = 30;
    ui.map = true;
    return { x: 2260, y: 1180, zoom: 0.8 };
  }

  if (name === 'marsh') {
    state.stage = 4;
    state.step = 0;
    state.oil = true;
    state.lanterns.pine = true;
    state.lanterns.marsh = true;
    p.mode = 'boat';
    p.vehicleId = 'boat1';
    p.x = 2288; p.y = 1172;
    p.face = -0.35;
    p.speed = 260;
    p.walkCycle = 5.2;
    boat.x = p.x; boat.y = p.y; boat.angle = -0.35;
    cart1.x = 1690; cart1.y = 560; cart1.angle = 0.4;
    state.spirits[0].x = 2545; state.spirits[0].y = 1252;
    state.spirits[1].x = 2225; state.spirits[1].y = 940;
    state.fireflies.slice(0, 7).forEach((f) => { f.got = true; });
    state.spices.slice(0, 4).forEach((s) => { s.got = true; });
    state.rain = true;
    state.time = 47.6;
    state.toast = 'Marsh Lantern lit — 2 of 3 ✦';
    state.toastT = 99;
    return { x: 2380, y: 1120, zoom: 0.82 };
  }

  if (name === 'bell') {
    state.stage = 4;
    state.step = 1;
    state.oil = true;
    state.lanterns.pine = true;
    state.lanterns.marsh = true;
    state.lanterns.lake = true;
    state.done = true;
    p.mode = 'foot';
    p.vehicleId = null;
    p.x = 2720; p.y = 676;
    p.face = -Math.PI / 2;
    p.speed = 0;
    cart2.x = 2925; cart2.y = 712; cart2.angle = 2.5;
    boat.x = 2900; boat.y = 1980; boat.angle = 0.2;
    const ring = [[2568, 596], [2632, 648], [2808, 648], [2876, 592], [2596, 516], [2848, 512]];
    state.npcs.forEach((n, i) => {
      n.x = ring[i][0]; n.y = ring[i][1];
      n.tx = n.x; n.ty = n.y;
    });
    state.fireflies.slice(0, 9).forEach((f) => { f.got = true; });
    state.spices.slice(0, 6).forEach((s) => { s.got = true; });
    state.stats.startedAt = 0;
    state.stats.finishedAt = 754;
    state.stats.distance = 9480;
    state.time = 83.2;
    return { x: 2246, y: 600, zoom: 0.78 };
  }

  return null;
}
