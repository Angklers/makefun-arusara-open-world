// The valley of Arusara: geography, landmarks, roads, river and collision
// queries. Pure data + geometry (no canvas, no DOM) so the headless
// playtest in Node imports exactly what the browser game uses.
//
// Layout (3200 x 2400): Lantern Village south-west, Pinewood north-west,
// Windmill Hill north-centre, Sunken Marsh east-centre, Glass Lake
// south-east, Bell Tower on the north-east cliff. The river runs
// north-west to south-east into the lake; a wooden bridge and a stepping-
// stone ford cross it; a cart road rings the valley.

import { WORLD } from './config.js';
import { mulberry32, rngRange, hash2 } from './random.js';

// ---------- geometry helpers ----------
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

export function distToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy || 1;
  let t = ((px - ax) * dx + (py - ay) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return dist(px, py, ax + t * dx, ay + t * dy);
}

export function distToPolyline(px, py, line) {
  let best = Infinity;
  for (let i = 0; i < line.length - 1; i++) {
    const d = distToSegment(px, py, line[i][0], line[i][1], line[i + 1][0], line[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

const inEllipse = (px, py, e, scale = 1) => {
  const nx = (px - e.x) / (e.rx * scale);
  const ny = (py - e.y) / (e.ry * scale);
  return nx * nx + ny * ny < 1;
};

// ---------- geography ----------
export const RIVER = [
  [1020, -90], [1160, 300], [1310, 680], [1500, 1000], [1740, 1280],
  [2010, 1540], [2300, 1800], [2540, 1980],
];
export const RIVER_HALF = 80;

// A reed channel links the river bend to the marsh pool, so a boat can
// reach the Marsh Lantern without ever leaving the water.
export const CHANNEL = [[1920, 1450], [2100, 1330], [2260, 1210], [2380, 1120]];

export const LAKE = { x: 2620, y: 1980, rx: 440, ry: 305 };
export const LAKE_ISLAND = { x: 2620, y: 1980, rx: 105, ry: 72 };
export const MARSH = { x: 2380, y: 1120, rx: 430, ry: 335 };
export const MARSH_POOL = { x: 2380, y: 1120, rx: 205, ry: 140 };
export const MARSH_ISLAND = { x: 2380, y: 1120, rx: 78, ry: 56 };

export const BRIDGE = [[1370, 1105], [1665, 945]];
export const FORD = { x: 1905, y: 1435, r: 118 };

export const ROADS = [
  // village -> pinewood (forest lane)
  [[430, 1920], [455, 1520], [495, 1060], [520, 660], [520, 560]],
  // village -> bridge -> windmill (the cart road)
  [[430, 1920], [750, 1630], [1070, 1350], [1370, 1105], [1665, 945], [1725, 680], [1690, 520]],
  // windmill -> bell tower (cliff road)
  [[1690, 520], [2050, 475], [2400, 500], [2680, 520]],
  // bridge east -> marsh north shore -> bell tower
  [[1665, 945], [2040, 880], [2370, 795], [2610, 640], [2680, 520]],
  // village -> lake west dock (south road)
  [[430, 1920], [900, 2090], [1400, 2130], [1840, 2060], [2160, 1990]],
  // lake east dock -> bell tower (east shore road)
  [[3075, 1960], [3085, 1500], [2970, 1000], [2780, 620], [2680, 520]],
  // village -> ford -> marsh south shore (footpath shortcut)
  [[620, 1980], [1100, 1780], [1560, 1580], [1905, 1435], [2160, 1330], [2300, 1240]],
];

export const ZONES = [
  { name: 'Lantern Village', x: 430, y: 1900, label: [430, 1760] },
  { name: 'Pinewood', x: 520, y: 520, label: [300, 830] },
  { name: 'Windmill Hill', x: 1680, y: 430, label: [1680, 285] },
  { name: 'Sunken Marsh', x: 2380, y: 1120, label: [2380, 735] },
  { name: 'Glass Lake', x: 2620, y: 1980, label: [2620, 2335] },
  { name: 'Bell Tower', x: 2720, y: 430, label: [2720, 250] },
];

export const LANTERNS = [
  { id: 'pine', name: 'Pinewood Lantern', x: 520, y: 500 },
  { id: 'marsh', name: 'Marsh Lantern', x: 2380, y: 1120 },
  { id: 'lake', name: 'Lake Lantern', x: 2620, y: 1980 },
];

export const LANDMARKS = {
  village: { x: 430, y: 1900 },
  storehouse: { x: 338, y: 1812 },
  windmill: { x: 1680, y: 430 },
  bellTower: { x: 2720, y: 430 },
  boatDock: { x: 1795, y: 1195 },
  lakeWestDock: { x: 2175, y: 1990 },
  lakeEastDock: { x: 3060, y: 1975 },
  spawn: { x: 448, y: 1995 },
};

export const HOUSES = [
  { x: 330, y: 1905, w: 118, h: 92, tone: 0 },
  { x: 560, y: 1835, w: 104, h: 84, tone: 1 },
  { x: 300, y: 2055, w: 96, h: 80, tone: 2 },
  { x: 610, y: 2010, w: 110, h: 86, tone: 0 },
  { x: 322, y: 1692, w: 92, h: 76, tone: 1 },
  { x: 1785, y: 585, w: 88, h: 72, tone: 2 },
  { x: 2590, y: 585, w: 84, h: 70, tone: 1 },
];

// Rice terraces south of the village: drawn as flooded paddies, slow to wade.
export const PADDIES = [
  { x: 690, y: 2110, w: 330, h: 120 },
  { x: 760, y: 2245, w: 420, h: 110 },
  { x: 180, y: 2220, w: 300, h: 120 },
];

export const NPCS = [
  { id: 'sari', name: 'Ibu Sari', x: 478, y: 1852, color: '#c94f6d', hat: '#f2d38a',
    lines: ["Oil's pressed fresh — still warm from the press.",
            'Take the good flask. A lit lantern is a kind word in the dark.'] },
  { id: 'melati', name: 'Melati', x: 392, y: 1972, color: '#e9a13b', hat: '#7fb069',
    lines: ['I drew a lantern so the tide knows where home is.',
            'When they are all lit, will the fish come back?'] },
  { id: 'raka', name: 'Raka', x: 655, y: 2048, color: '#2a9d8f', hat: '#e9c46a',
    lines: ['My net came up empty, but the evening looks kinder already.',
            "Go on, Keeper. The kettle stays warm till you're back."] },
  { id: 'wira', name: 'Pak Wira', x: 1752, y: 528, color: '#6d597a', hat: '#f2e3c2',
    lines: ["The mill's waited on that parcel since the last high tide.",
            "You kept it dry? Then you're a keeper, sure enough."] },
  { id: 'nel', name: 'Nel', x: 1852, y: 1318, color: '#177e89', hat: '#ffb84d',
    lines: ['Mind the reeds. They hold on like old friends.',
            "The Marsh Lantern's been dark too long. The boat is yours."] },
  { id: 'tono', name: 'Kakek Tono', x: 2648, y: 548, color: '#8a5a36', hat: '#d9d9d9',
    lines: ['The bell sits under water, but it remembers its voice.',
            'Light the Lake Lantern first. The bell answers only to light.'] },
];

export const VEHICLES = [
  { id: 'cart1', kind: 'cart', x: 545, y: 1978, angle: -0.5 },
  { id: 'boat1', kind: 'boat', x: 1705, y: 1162, angle: 0.7 },
  { id: 'cart2', kind: 'cart', x: 3082, y: 1895, angle: -1.4 },
];

// Collectibles: 12 fireflies (dusk glows) + 8 spice plants, off the roads.
export const FIREFLIES = [
  [610, 760], [380, 920], [880, 1180], [1420, 760], [2050, 640], [2260, 980],
  [2520, 1260], [2180, 1420], [2860, 880], [2380, 1760], [2820, 2140], [1180, 1880],
].map(([x, y]) => ({ x, y }));

export const SPICES = [
  [700, 560], [300, 720], [980, 1520], [1880, 420], [2240, 560],
  [2620, 1420], [1500, 1960], [2960, 1620],
].map(([x, y]) => ({ x, y }));

// ---------- terrain queries ----------
export function isWater(x, y) {
  if (inEllipse(x, y, LAKE_ISLAND) || inEllipse(x, y, MARSH_ISLAND)) return false;
  if (distToPolyline(x, y, RIVER) < RIVER_HALF) return true;
  if (distToPolyline(x, y, CHANNEL) < 52) return true;
  if (inEllipse(x, y, LAKE, 0.985)) return true;
  if (inEllipse(x, y, MARSH_POOL)) return true;
  return false;
}

export function isBoatWater(x, y) {
  if (inEllipse(x, y, LAKE_ISLAND, 0.92) || inEllipse(x, y, MARSH_ISLAND, 0.92)) return false;
  if (distToPolyline(x, y, RIVER) < RIVER_HALF + 18) return true;
  if (distToPolyline(x, y, CHANNEL) < 66) return true;
  if (inEllipse(x, y, LAKE, 1.0)) return true;
  if (inEllipse(x, y, MARSH_POOL, 1.1)) return true;
  return false;
}

export const onBridge = (x, y) =>
  distToSegment(x, y, BRIDGE[0][0], BRIDGE[0][1], BRIDGE[1][0], BRIDGE[1][1]) < 54;

export const inFord = (x, y) => dist(x, y, FORD.x, FORD.y) < FORD.r;
export const inMarsh = (x, y) => inEllipse(x, y, MARSH);
export const roadDist = (x, y) => Math.min(...ROADS.map((r) => distToPolyline(x, y, r)));
export const onRoad = (x, y) => roadDist(x, y) < 46;
export const inPaddy = (x, y) =>
  PADDIES.some((p) => x > p.x && x < p.x + p.w && y > p.y && y < p.y + p.h);

// Solid circles: houses, landmark bases, big trees (filled by generation).
export const SOLIDS = [
  ...HOUSES.map((h) => ({ x: h.x, y: h.y, r: Math.max(h.w, h.h) * 0.42 })),
  { x: LANDMARKS.windmill.x, y: LANDMARKS.windmill.y + 30, r: 58 },
  { x: LANDMARKS.bellTower.x, y: LANDMARKS.bellTower.y + 40, r: 66 },
  { x: LANDMARKS.storehouse.x, y: LANDMARKS.storehouse.y, r: 44 },
];

// Can an entity of this mode stand at (x, y)? mode: 'foot' | 'cart' | 'boat'
export function canStand(x, y, mode) {
  if (x < 36 || y < 36 || x > WORLD.w - 36 || y > WORLD.h - 36) return false;
  if (mode === 'boat') return isBoatWater(x, y) && !onBridge(x, y);
  const water = isWater(x, y);
  if (water && !onBridge(x, y)) {
    if (mode === 'foot' && inFord(x, y)) return true;
    return false;
  }
  const bodyR = mode === 'cart' ? 30 : 16;
  for (const s of SOLIDS) {
    if (dist(x, y, s.x, s.y) < s.r + bodyR * 0.55) return false;
  }
  for (const t of TREES) {
    if (t.big && dist(x, y, t.x, t.y) < 20 + bodyR * 0.5) return false;
  }
  return true;
}

// ---------- seeded decoration ----------
function clearOfRoutes(x, y, pad) {
  if (roadDist(x, y) < pad) return false;
  if (isWater(x, y)) return false;
  for (const z of [...ZONES, ...LANTERNS, ...NPCS]) {
    if (dist(x, y, z.x, z.y) < 130) return false;
  }
  for (const h of HOUSES) if (dist(x, y, h.x, h.y) < 120) return false;
  if (inPaddy(x, y)) return false;
  return true;
}

function generateTrees() {
  const rng = mulberry32(20261224);
  const trees = [];
  // Dense pinewood in the north-west, thinning toward the lane.
  for (let i = 0; i < 900 && trees.length < 240; i++) {
    const x = rngRange(rng, 60, 1050);
    const y = rngRange(rng, 60, 1250);
    const density = 1 - dist(x, y, 480, 560) / 950;
    if (rng() > Math.max(0.08, density)) continue;
    if (!clearOfRoutes(x, y, 62)) continue;
    trees.push({ x, y, s: rngRange(rng, 0.8, 1.35), pine: true, big: rng() < 0.55, tone: hash2(x, y) });
  }
  // Scattered broadleaf across the rest of the valley.
  for (let i = 0; i < 1400 && trees.length < 430; i++) {
    const x = rngRange(rng, 60, WORLD.w - 60);
    const y = rngRange(rng, 60, WORLD.h - 60);
    if (inMarsh(x, y) && rng() < 0.82) continue;
    if (!clearOfRoutes(x, y, 66)) continue;
    trees.push({ x, y, s: rngRange(rng, 0.75, 1.25), pine: rng() < 0.22, big: rng() < 0.4, tone: hash2(x, y) });
  }
  return trees.sort((a, b) => a.y - b.y);
}

export const TREES = generateTrees();

export const REEDS = (() => {
  const rng = mulberry32(777);
  const out = [];
  for (let i = 0; i < 700 && out.length < 260; i++) {
    const a = rng() * Math.PI * 2;
    const r = Math.sqrt(rng());
    const x = MARSH.x + Math.cos(a) * r * MARSH.rx;
    const y = MARSH.y + Math.sin(a) * r * MARSH.ry;
    if (inEllipse(x, y, MARSH_ISLAND, 1.25)) continue;
    if (roadDist(x, y) < 40) continue;
    out.push({ x, y, s: rngRange(rng, 0.7, 1.3), tone: hash2(x, y) });
  }
  return out;
})();

export const FLOWERS = (() => {
  const rng = mulberry32(4242);
  const out = [];
  for (let i = 0; i < 900 && out.length < 340; i++) {
    const x = rngRange(rng, 50, WORLD.w - 50);
    const y = rngRange(rng, 50, WORLD.h - 50);
    if (isWater(x, y) || roadDist(x, y) < 34 || inMarsh(x, y)) continue;
    out.push({ x, y, tone: hash2(x, y), s: rngRange(rng, 0.7, 1.2) });
  }
  return out;
})();

export const GRASS_PATCHES = (() => {
  const rng = mulberry32(99);
  const out = [];
  for (let i = 0; i < 260; i++) {
    out.push({
      x: rngRange(rng, 0, WORLD.w), y: rngRange(rng, 0, WORLD.h),
      rx: rngRange(rng, 130, 420), ry: rngRange(rng, 80, 240), tone: rng(),
    });
  }
  return out;
})();

export const ROCKS = (() => {
  const rng = mulberry32(31337);
  const out = [];
  for (let i = 0; i < 400 && out.length < 70; i++) {
    const cliff = rng() < 0.55;
    const x = cliff ? rngRange(rng, 2380, 3160) : rngRange(rng, 60, WORLD.w - 60);
    const y = cliff ? rngRange(rng, 90, 760) : rngRange(rng, 60, WORLD.h - 60);
    if (!clearOfRoutes(x, y, 56)) continue;
    out.push({ x, y, s: rngRange(rng, 0.6, 1.7), tone: hash2(x, y) });
  }
  return out;
})();
