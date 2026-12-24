// Headless playtest: an autopilot plays Arusara start to finish using the
// exact logic modules the browser game imports (world / quests / player),
// steering waypoint to waypoint, boarding cart and boat, lighting all
// three lanterns and ringing the bell. Also checks the vehicle terrain
// rules negatively (cart cannot enter water, boat cannot climb ashore,
// feet cannot swim the river but can wade the ford) and determinism
// (two identical runs end in identical states).
//
//   node playtest.mjs

import { createState, tryInteract, updateWorld, lanternCount } from './game/src/quests.js';
import { stepPlayer } from './game/src/player.js';
import { dist, isBoatWater, isWater } from './game/src/world.js';

const DT = 1 / 60;
let failures = 0;

function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
  if (!ok) failures += 1;
}

function goto(state, waypoints, arrive = 58) {
  let ticks = 0;
  for (const [tx, ty] of waypoints) {
    let legTicks = 0;
    while (dist(state.player.x, state.player.y, tx, ty) > arrive) {
      const p = state.player;
      const d = dist(p.x, p.y, tx, ty) || 1;
      stepPlayer(state, { x: (tx - p.x) / d, y: (ty - p.y) / d, sprint: true }, DT);
      updateWorld(state, DT);
      ticks += 1;
      legTicks += 1;
      if (legTicks > 60 * 90) {
        throw new Error(
          `autopilot stuck heading to ${tx},${ty}: at ${Math.round(p.x)},${Math.round(p.y)} ` +
          `mode=${p.mode} stage=${state.stage} step=${state.step}`,
        );
      }
    }
  }
  return ticks;
}

function interact(state, expectType, label) {
  const event = tryInteract(state);
  check(label, !!event && event.type === expectType,
    event ? `${event.type}: ${event.text ?? ''}` : 'no event');
  return event;
}

function fullRun() {
  const state = createState();
  let ticks = 0;
  const go = (points, arrive) => { ticks += goto(state, points, arrive); };

  go([[478, 1862]], 52);
  interact(state, 'quest', 'stage 1: lamp oil from Ibu Sari');
  check('oil carried, stage advanced', state.oil && state.stage === 1);

  go([[455, 1520], [495, 1060], [520, 660], [520, 548]], 52);
  interact(state, 'lantern', 'stage 2: Pinewood Lantern lit on foot');
  check('pine lantern lit', state.lanterns.pine && state.stage === 2);

  go([[520, 660], [495, 1060], [455, 1520], [430, 1860], [368, 1882]], 52);
  interact(state, 'quest', 'stage 3a: parcel fetched from storehouse');
  check('parcel carried', state.parcel && state.step === 1);

  go([[430, 1925], [532, 1968]], 42);
  interact(state, 'mount', 'board the wooden cart');
  check('driving cart', state.player.mode === 'cart');

  go([[750, 1630], [1070, 1350], [1370, 1105], [1665, 945], [1725, 680], [1742, 566]], 66);
  interact(state, 'quest', 'stage 3b: parcel delivered over the bridge');
  check('parcel delivered, stage advanced', !state.parcel && state.stage === 3);

  go([[1725, 680], [1665, 945], [1752, 1118]], 66);
  interact(state, 'dismount', 'hop off the cart at the boat dock');
  go([[1778, 1172]], 60);
  interact(state, 'mount', 'board the dugout boat');
  check('rowing boat', state.player.mode === 'boat');

  go([[1860, 1350], [1930, 1448], [2100, 1330], [2260, 1210], [2308, 1148]], 66);
  interact(state, 'lantern', 'stage 4: Marsh Lantern lit from the boat');
  check('marsh lantern lit', state.lanterns.marsh && state.stage === 4);

  go([[2260, 1210], [2100, 1330], [1930, 1448], [2070, 1590], [2280, 1790], [2480, 1940], [2518, 1952]], 66);
  interact(state, 'lantern', 'stage 5a: Lake Lantern lit from the boat');
  check('lake lantern lit, all three burning',
    state.lanterns.lake && lanternCount(state) === 3 && state.step === 1);

  go([[2620, 2150], [2880, 2075], [2978, 1980]], 66);
  interact(state, 'dismount', 'step ashore on the east dock');
  check('ashore on foot', state.player.mode === 'foot');

  go([[3072, 1912]], 62);
  interact(state, 'mount', "board the keeper's east-shore cart");
  go([[3085, 1500], [2970, 1000], [2780, 620], [2740, 552]], 52);
  interact(state, 'bell', 'stage 5b: Sunken Bell rung');
  check('game finished', state.done === true);

  return { state, ticks };
}

const first = fullRun();
console.log(`full crossing: ${first.ticks} ticks (${(first.ticks / 60).toFixed(1)}s of sim), ` +
  `distance ${(first.state.stats.distance / 1000).toFixed(2)} km, ` +
  `fireflies ${first.state.fireflies.filter((f) => f.got).length}/12, ` +
  `spice ${first.state.spices.filter((s) => s.got).length}/8`);

const second = fullRun();
check('deterministic: identical rerun',
  first.ticks === second.ticks
  && first.state.player.x === second.state.player.x
  && first.state.player.y === second.state.player.y);

// ---- negative terrain rules ----
{
  const s = createState();
  s.player.x = 1180; s.player.y = 820; // west bank, well away from the bridge
  for (let i = 0; i < 60 * 4; i++) {
    stepPlayer(s, { x: 1, y: 0.18, sprint: true }, DT);
    updateWorld(s, DT);
  }
  check('feet cannot swim the river', !isWater(s.player.x, s.player.y) && s.player.x < 1420,
    `stopped at ${Math.round(s.player.x)},${Math.round(s.player.y)}`);
}
{
  const s = createState();
  s.player.x = 1812; s.player.y = 1482; // ford west stones
  goto(s, [[1905, 1435], [2010, 1382]], 52);
  check('feet can wade the ford', s.player.x > 1950,
    `crossed to ${Math.round(s.player.x)},${Math.round(s.player.y)}`);
}
{
  const s = createState();
  const cart = s.vehicles.find((v) => v.id === 'cart1');
  cart.x = 1170; cart.y = 815;
  s.player.x = cart.x; s.player.y = cart.y;
  s.player.mode = 'cart'; s.player.vehicleId = 'cart1';
  for (let i = 0; i < 60 * 4; i++) {
    stepPlayer(s, { x: 1, y: 0.15, sprint: false }, DT); // drive straight at the river
    updateWorld(s, DT);
  }
  check('cart cannot enter water', !isWater(s.player.x, s.player.y) && s.player.x < 1420,
    `held at ${Math.round(s.player.x)},${Math.round(s.player.y)}`);
}
{
  const s = createState();
  const boat = s.vehicles.find((v) => v.id === 'boat1');
  s.player.x = boat.x; s.player.y = boat.y;
  s.player.mode = 'boat'; s.player.vehicleId = 'boat1';
  for (let i = 0; i < 60 * 5; i++) {
    stepPlayer(s, { x: 1, y: -0.55, sprint: false }, DT); // row north-east into the bank
    updateWorld(s, DT);
  }
  check('boat cannot climb ashore', isBoatWater(s.player.x, s.player.y),
    `held at ${Math.round(s.player.x)},${Math.round(s.player.y)}`);
}

console.log(failures === 0 ? '\nALL PLAYTEST CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exitCode = failures === 0 ? 0 : 1;
