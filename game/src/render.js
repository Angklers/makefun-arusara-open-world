// World rendering: every pixel is procedural canvas drawing — layered
// grass, rice paddies, the animated river, cart roads, thatch houses,
// a turning windmill, the bell tower, paper lanterns and the keeper.
// Camera is a centre point + zoom; entities are y-sorted with the trees
// so the keeper walks behind canopies and in front of trunks correctly.

import { PALETTE as C, VIEW } from './config.js';
import {
  BRIDGE, CHANNEL, FLOWERS, FORD, GRASS_PATCHES, HOUSES, LAKE, LAKE_ISLAND,
  LANDMARKS, LANTERNS, MARSH, MARSH_ISLAND, MARSH_POOL, PADDIES, REEDS,
  RIVER, ROCKS, ROADS, TREES, dist, inMarsh,
} from './world.js';
import { darknessFor, objective } from './quests.js';
import { hash2 } from './random.js';

let ctx;
let cam; // {x, y, zoom}
let view; // world-space visible bounds

const sx = (x) => (x - cam.x) * cam.zoom + VIEW.w / 2;
const sy = (y) => (y - cam.y) * cam.zoom + VIEW.h / 2;
const S = (n) => n * cam.zoom;
const visible = (x, y, pad = 160) =>
  x > view.x0 - pad && x < view.x1 + pad && y > view.y0 - pad && y < view.y1 + pad;

function ellipse(x, y, rx, ry, fill) {
  ctx.beginPath();
  ctx.ellipse(sx(x), sy(y), S(rx), S(ry), 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
}

function polyline(points, width, stroke, dash = null) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(sx(x), sy(y)) : ctx.lineTo(sx(x), sy(y))));
  ctx.strokeStyle = stroke;
  ctx.lineWidth = S(width);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.setLineDash(dash ? dash.map(S) : []);
  ctx.stroke();
  ctx.setLineDash([]);
}

function label(x, y, text, size = 15, fill = '#fff7e0') {
  if (sy(y) < 26 || sy(y) > VIEW.h - 8) return; // never half-cut at the frame edge
  ctx.font = `700 ${size}px system-ui, sans-serif`;
  const w = ctx.measureText(text).width + 18;
  const px = sx(x) - w / 2;
  const py = sy(y);
  ctx.fillStyle = 'rgba(38,48,43,0.72)';
  ctx.beginPath();
  ctx.roundRect(px, py - size - 7, w, size + 13, 8);
  ctx.fill();
  ctx.fillStyle = fill;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, sx(x), py - size / 2);
}

function drawGround(state) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, C.grassB);
  grad.addColorStop(1, C.grassA);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  for (const p of GRASS_PATCHES) {
    if (!visible(p.x, p.y, 460)) continue;
    ellipse(p.x, p.y, p.rx, p.ry, p.tone < 0.5 ? 'rgba(85,143,71,0.35)' : 'rgba(147,196,106,0.32)');
  }
  // Pinewood floor: deep green wash under the forest.
  ellipse(480, 560, 620, 640, 'rgba(31,85,56,0.30)');
  // Windmill hill + bell cliff: dry golden rises.
  ellipse(1680, 450, 430, 300, 'rgba(214,186,110,0.38)');
  ellipse(2720, 450, 470, 340, 'rgba(196,170,120,0.42)');
  ellipse(2720, 470, 300, 210, 'rgba(154,163,168,0.35)');
  // Marsh ground and mud.
  ellipse(MARSH.x, MARSH.y, MARSH.rx + 60, MARSH.ry + 50, C.marshGround);
  ellipse(MARSH.x, MARSH.y, MARSH.rx - 60, MARSH.ry - 60, 'rgba(109,122,82,0.55)');
  // Lake shore sand.
  ellipse(LAKE.x, LAKE.y, LAKE.rx + 42, LAKE.ry + 36, C.sand);
  ellipse(MARSH_POOL.x, MARSH_POOL.y, MARSH_POOL.rx + 26, MARSH_POOL.ry + 22, 'rgba(227,207,158,0.7)');

  // Rice paddies: flooded terraces with seedling rows.
  for (const p of PADDIES) {
    if (!visible(p.x + p.w / 2, p.y + p.h / 2, 320)) continue;
    ctx.fillStyle = C.riceB;
    ctx.beginPath();
    ctx.roundRect(sx(p.x), sy(p.y), S(p.w), S(p.h), S(18));
    ctx.fill();
    ctx.fillStyle = 'rgba(126,200,214,0.55)';
    ctx.beginPath();
    ctx.roundRect(sx(p.x + 8), sy(p.y + 8), S(p.w - 16), S(p.h - 16), S(14));
    ctx.fill();
    ctx.fillStyle = C.riceA;
    for (let gx = p.x + 26; gx < p.x + p.w - 14; gx += 34) {
      for (let gy = p.y + 22; gy < p.y + p.h - 10; gy += 26) {
        ctx.fillRect(sx(gx), sy(gy), Math.max(2, S(5)), Math.max(3, S(13)));
      }
    }
  }

  // Flowers and grass sparkle.
  for (const f of FLOWERS) {
    if (!visible(f.x, f.y, 30)) continue;
    ctx.fillStyle = f.tone < 0.4 ? '#ffd166' : f.tone < 0.7 ? '#ff8fab' : '#ffffff';
    ctx.beginPath();
    ctx.arc(sx(f.x), sy(f.y), Math.max(1.6, S(4.2 * f.s)), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const r of ROCKS) {
    if (!visible(r.x, r.y, 80)) continue;
    ellipse(r.x, r.y + 6, 26 * r.s, 12 * r.s, 'rgba(0,0,0,0.16)');
    ellipse(r.x, r.y, 24 * r.s, 17 * r.s, r.tone < 0.5 ? C.stone : C.stoneDark);
    ellipse(r.x - 6 * r.s, r.y - 6 * r.s, 13 * r.s, 9 * r.s, '#c3ccd1');
  }
}

function drawRoads() {
  for (const road of ROADS) {
    polyline(road, 74, C.roadEdge);
    polyline(road, 62, C.road);
    polyline(road, 5, 'rgba(255,247,224,0.5)', [26, 34]);
  }
  // Village + bell plazas.
  ellipse(448, 1935, 215, 150, 'rgba(201,168,111,0.75)');
  ellipse(2720, 545, 235, 150, 'rgba(201,168,111,0.8)');
  ellipse(2720, 545, 150, 92, 'rgba(227,207,158,0.8)');
}

function drawWater(state) {
  const t = state.time;
  // River: sandy banks, deep centre, animated flow streaks.
  polyline(RIVER, 196, C.sand);
  polyline(RIVER, 162, C.river);
  polyline(RIVER, 108, C.riverDeep);
  ctx.save();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < RIVER.length - 1; i++) {
    const [ax, ay] = RIVER[i];
    const [bx, by] = RIVER[i + 1];
    for (let j = 0; j < 7; j++) {
      const f = ((j / 7 + t * 0.045 + hash2(i, j) * 0.1) % 1);
      const x = ax + (bx - ax) * f + (hash2(j, i) - 0.5) * 70;
      const y = ay + (by - ay) * f + (hash2(i * 3, j) - 0.5) * 70;
      if (!visible(x, y, 60)) continue;
      ctx.strokeStyle = C.riverFoam;
      ctx.lineWidth = Math.max(1.5, S(4));
      ctx.beginPath();
      ctx.moveTo(sx(x - 16), sy(y - 10));
      ctx.quadraticCurveTo(sx(x), sy(y + 4), sx(x + 18), sy(y + 12));
      ctx.stroke();
    }
  }
  ctx.restore();

  // Reed channel to the marsh pool.
  polyline(CHANNEL, 128, 'rgba(227,207,158,0.75)');
  polyline(CHANNEL, 104, C.river);
  polyline(CHANNEL, 62, C.riverDeep);

  // Glass Lake with drifting sparkle arcs.
  ellipse(LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, C.lake);
  ellipse(LAKE.x, LAKE.y, LAKE.rx * 0.78, LAKE.ry * 0.76, 'rgba(31,111,139,0.55)');
  ctx.strokeStyle = 'rgba(191,234,242,0.65)';
  ctx.lineWidth = Math.max(1.5, S(3.5));
  for (let i = 0; i < 26; i++) {
    const a = hash2(i, 7) * Math.PI * 2;
    const r = 0.25 + hash2(i, 13) * 0.62;
    const x = LAKE.x + Math.cos(a) * LAKE.rx * r;
    const y = LAKE.y + Math.sin(a) * LAKE.ry * r + Math.sin(t * 1.3 + i) * 4;
    if (!visible(x, y, 60) || (Math.abs(x - LAKE_ISLAND.x) < 130 && Math.abs(y - LAKE_ISLAND.y) < 95)) continue;
    ctx.beginPath();
    ctx.arc(sx(x), sy(y), S(20 + hash2(i, 3) * 26), 0.15 * Math.PI, 0.75 * Math.PI);
    ctx.stroke();
  }
  // Marsh pool.
  ellipse(MARSH_POOL.x, MARSH_POOL.y, MARSH_POOL.rx, MARSH_POOL.ry, '#3d8b8f');
  ellipse(MARSH_POOL.x, MARSH_POOL.y, MARSH_POOL.rx * 0.7, MARSH_POOL.ry * 0.68, 'rgba(31,111,139,0.5)');
  // Islands.
  ellipse(LAKE_ISLAND.x, LAKE_ISLAND.y, LAKE_ISLAND.rx, LAKE_ISLAND.ry, C.meadow);
  ellipse(LAKE_ISLAND.x, LAKE_ISLAND.y - 8, LAKE_ISLAND.rx * 0.72, LAKE_ISLAND.ry * 0.66, C.grassB);
  ellipse(MARSH_ISLAND.x, MARSH_ISLAND.y, MARSH_ISLAND.rx, MARSH_ISLAND.ry, '#7fae62');
  ellipse(MARSH_ISLAND.x, MARSH_ISLAND.y - 6, MARSH_ISLAND.rx * 0.7, MARSH_ISLAND.ry * 0.62, '#93c46a');

  // Ford stepping stones.
  for (let i = 0; i < 9; i++) {
    const f = i / 8;
    const x = FORD.x - 95 + f * 190;
    const y = FORD.y + 62 - f * 124 + Math.sin(f * 9) * 12;
    ellipse(x, y, 24, 15, '#b9c2c7');
    ellipse(x - 4, y - 4, 14, 8, '#d5dde1');
  }

  // Docks: plank jetties at the boat dock and both lake shores.
  drawDock(LANDMARKS.boatDock.x, LANDMARKS.boatDock.y, 2.35);
  drawDock(LANDMARKS.lakeWestDock.x, LANDMARKS.lakeWestDock.y, 0);
  drawDock(LANDMARKS.lakeEastDock.x, LANDMARKS.lakeEastDock.y, Math.PI);
}

function drawDock(x, y, angle) {
  ctx.save();
  ctx.translate(sx(x), sy(y));
  ctx.rotate(angle);
  ctx.fillStyle = C.timber;
  ctx.fillRect(0, S(-16), S(118), S(32));
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  for (let i = 1; i < 6; i++) ctx.fillRect(S(i * 20), S(-16), Math.max(1, S(3)), S(32));
  ctx.fillStyle = '#6d4525';
  for (const [px, py] of [[8, -22], [8, 16], [104, -22], [104, 16]]) {
    ctx.beginPath();
    ctx.arc(S(px), S(py), Math.max(2, S(6)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBridge() {
  const [a, b] = BRIDGE;
  const angle = Math.atan2(b[1] - a[1], b[0] - a[0]);
  const len = dist(a[0], a[1], b[0], b[1]);
  ctx.save();
  ctx.translate(sx((a[0] + b[0]) / 2), sy((a[1] + b[1]) / 2));
  ctx.rotate(angle);
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.fillRect(S(-len / 2), S(-34), S(len), S(84));
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(S(-len / 2), S(-46), S(len), S(92));
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  for (let x = -len / 2 + 14; x < len / 2; x += 26) {
    ctx.fillRect(S(x), S(-46), Math.max(1, S(3.5)), S(92));
  }
  ctx.fillStyle = '#7a5233';
  ctx.fillRect(S(-len / 2), S(-56), S(len), S(11));
  ctx.fillRect(S(-len / 2), S(45), S(len), S(11));
  for (let x = -len / 2 + 8; x < len / 2; x += 52) {
    ctx.fillRect(S(x), S(-60), S(10), S(20));
    ctx.fillRect(S(x), S(40), S(10), S(20));
  }
  ctx.restore();
  label((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 92, 'Wooden Bridge', 14);
}

function drawRoute(state) {
  const obj = objective(state);
  if (!obj) return;
  const p = state.player;
  // Start the dotted route at the nearest upcoming waypoint so dots
  // already travelled do not trail behind the keeper.
  let start = 0;
  let best = Infinity;
  obj.route.forEach(([x, y], i) => {
    const d = dist(p.x, p.y, x, y);
    if (d < best) { best = d; start = i; }
  });
  if (best > 210) start = 0;
  const points = [[p.x, p.y], ...obj.route.slice(start)];
  // Dots marching toward the objective.
  let carry = (state.time * 90) % 46;
  for (let i = 0; i < points.length - 1; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[i + 1];
    const segLen = dist(ax, ay, bx, by);
    for (let d = carry; d < segLen; d += 46) {
      const f = d / segLen;
      const x = ax + (bx - ax) * f;
      const y = ay + (by - ay) * f;
      if (!visible(x, y, 40)) continue;
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), Math.max(2.5, S(8)), 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,247,224,0.92)';
      ctx.fill();
      ctx.lineWidth = Math.max(1.5, S(3));
      ctx.strokeStyle = C.accent;
      ctx.stroke();
    }
    carry = (carry + segLen) % 46;
  }
  // Objective beacon: light pillar + bouncing marker.
  const { x, y } = obj.target;
  if (visible(x, y, 260)) {
    const pulse = 0.65 + Math.sin(state.time * 3.2) * 0.2;
    const grad = ctx.createLinearGradient(0, sy(y - 230), 0, sy(y));
    grad.addColorStop(0, 'rgba(255,184,77,0)');
    grad.addColorStop(1, `rgba(255,184,77,${0.34 * pulse})`);
    ctx.fillStyle = grad;
    ctx.fillRect(sx(x - 30), sy(y - 230), S(60), S(230));
    ellipse(x, y, 52 + Math.sin(state.time * 3.2) * 8, 24, 'rgba(255,184,77,0.4)');
    const bob = Math.sin(state.time * 3.2) * 10;
    ctx.save();
    ctx.translate(sx(x), sy(y - 128 + bob));
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = C.accent;
    const r = Math.max(8, S(17));
    ctx.fillRect(-r / 2, -r / 2, r, r);
    ctx.fillStyle = C.paper;
    ctx.fillRect(-r / 4, -r / 4, r / 2, r / 2);
    ctx.restore();
  }
}

function drawCollectibles(state) {
  for (const s of state.spices) {
    if (s.got || !visible(s.x, s.y, 60)) continue;
    ctx.strokeStyle = '#2c6e49';
    ctx.lineWidth = Math.max(2, S(4));
    for (const dx of [-12, 0, 12]) {
      ctx.beginPath();
      ctx.moveTo(sx(s.x + dx), sy(s.y + 14));
      ctx.quadraticCurveTo(sx(s.x + dx * 1.6), sy(s.y - 12), sx(s.x + dx * 2), sy(s.y - 30));
      ctx.stroke();
    }
    ctx.fillStyle = '#e4572e';
    ctx.beginPath();
    ctx.arc(sx(s.x), sy(s.y - 34), Math.max(3, S(8)), 0, Math.PI * 2);
    ctx.fill();
  }
  for (const f of state.fireflies) {
    if (f.got || !visible(f.x, f.y, 60)) continue;
    const bob = Math.sin(state.time * 2.4 + f.x) * 8;
    glow(f.x, f.y - 26 + bob, 44, 'rgba(214,255,140,0.55)');
    ctx.fillStyle = '#f4ffb8';
    ctx.beginPath();
    ctx.arc(sx(f.x), sy(f.y - 26 + bob), Math.max(2.5, S(6)), 0, Math.PI * 2);
    ctx.fill();
  }
}

function glow(x, y, radius, color) {
  const grad = ctx.createRadialGradient(sx(x), sy(y), 0, sx(x), sy(y), S(radius));
  grad.addColorStop(0, color);
  grad.addColorStop(1, 'rgba(255,184,77,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(sx(x), sy(y), S(radius), 0, Math.PI * 2);
  ctx.fill();
}

function drawHouse(h) {
  if (!visible(h.x, h.y, 220)) return;
  ellipse(h.x, h.y + h.h * 0.42, h.w * 0.62, 20, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = [C.wall, C.wallPink, '#e8dcc0'][h.tone];
  ctx.fillRect(sx(h.x - h.w / 2), sy(h.y - h.h / 2), S(h.w), S(h.h));
  ctx.strokeStyle = 'rgba(122,82,51,0.55)';
  ctx.lineWidth = Math.max(1, S(3));
  ctx.strokeRect(sx(h.x - h.w / 2), sy(h.y - h.h / 2), S(h.w), S(h.h));
  // Thatch roof with ridge and eaves.
  ctx.fillStyle = C.thatchDark;
  ctx.beginPath();
  ctx.moveTo(sx(h.x - h.w * 0.62), sy(h.y - h.h * 0.28));
  ctx.lineTo(sx(h.x), sy(h.y - h.h * 1.02));
  ctx.lineTo(sx(h.x + h.w * 0.62), sy(h.y - h.h * 0.28));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.thatch;
  ctx.beginPath();
  ctx.moveTo(sx(h.x - h.w * 0.56), sy(h.y - h.h * 0.32));
  ctx.lineTo(sx(h.x), sy(h.y - h.h * 0.96));
  ctx.lineTo(sx(h.x + h.w * 0.56), sy(h.y - h.h * 0.32));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(122,82,51,0.6)';
  ctx.lineWidth = Math.max(1, S(3));
  for (let i = -3; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(sx(h.x + i * h.w * 0.13), sy(h.y - h.h * 0.9 + Math.abs(i) * 7));
    ctx.lineTo(sx(h.x + i * h.w * 0.17), sy(h.y - h.h * 0.36));
    ctx.stroke();
  }
  // Door + glowing window.
  ctx.fillStyle = '#6d4525';
  ctx.fillRect(sx(h.x - 13), sy(h.y + h.h * 0.08), S(26), S(h.h * 0.42));
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(sx(h.x + h.w * 0.2), sy(h.y - h.h * 0.08), S(22), S(22));
  ctx.strokeStyle = '#6d4525';
  ctx.strokeRect(sx(h.x + h.w * 0.2), sy(h.y - h.h * 0.08), S(22), S(22));
}

function drawStorehouse() {
  const { x, y } = LANDMARKS.storehouse;
  if (!visible(x, y, 200)) return;
  drawHouse({ x, y, w: 104, h: 86, tone: 2 });
  // Parcel crates stacked outside.
  for (const [dx, dy, s] of [[62, 30, 34], [96, 38, 26], [72, 2, 24]]) {
    ctx.fillStyle = '#b07a45';
    ctx.fillRect(sx(x + dx - s / 2), sy(y + dy - s / 2), S(s), S(s));
    ctx.strokeStyle = '#7a5233';
    ctx.lineWidth = Math.max(1, S(3));
    ctx.strokeRect(sx(x + dx - s / 2), sy(y + dy - s / 2), S(s), S(s));
    ctx.beginPath();
    ctx.moveTo(sx(x + dx - s / 2), sy(y + dy));
    ctx.lineTo(sx(x + dx + s / 2), sy(y + dy));
    ctx.stroke();
  }
  label(x, y - 118, 'Storehouse', 14);
}

function drawWindmill(state) {
  const { x, y } = LANDMARKS.windmill;
  if (!visible(x, y, 340)) return;
  ellipse(x, y + 96, 96, 26, 'rgba(0,0,0,0.20)');
  // Tapered stone tower.
  ctx.fillStyle = '#e8dcc0';
  ctx.beginPath();
  ctx.moveTo(sx(x - 58), sy(y + 98));
  ctx.lineTo(sx(x - 34), sy(y - 96));
  ctx.lineTo(sx(x + 34), sy(y - 96));
  ctx.lineTo(sx(x + 58), sy(y + 98));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(122,82,51,0.25)';
  ctx.beginPath();
  ctx.moveTo(sx(x + 6), sy(y - 96));
  ctx.lineTo(sx(x + 34), sy(y - 96));
  ctx.lineTo(sx(x + 58), sy(y + 98));
  ctx.lineTo(sx(x + 16), sy(y + 98));
  ctx.closePath();
  ctx.fill();
  // Cap and turning sails — the landmark you steer by.
  ctx.fillStyle = '#8a4b2a';
  ctx.beginPath();
  ctx.moveTo(sx(x - 46), sy(y - 92));
  ctx.lineTo(sx(x), sy(y - 148));
  ctx.lineTo(sx(x + 46), sy(y - 92));
  ctx.closePath();
  ctx.fill();
  ctx.save();
  ctx.translate(sx(x), sy(y - 104));
  ctx.rotate(state.time * 0.32);
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.fillStyle = '#7a5233';
    ctx.fillRect(S(-4), S(-158), S(8), S(158));
    ctx.fillStyle = 'rgba(255,247,224,0.94)';
    ctx.beginPath();
    ctx.moveTo(S(6), S(-152));
    ctx.lineTo(S(52), S(-128));
    ctx.lineTo(S(52), S(-58));
    ctx.lineTo(S(6), S(-44));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,82,51,0.7)';
    ctx.lineWidth = Math.max(1, S(2.5));
    ctx.stroke();
  }
  ctx.restore();
  ctx.fillStyle = '#5d3a1e';
  ctx.beginPath();
  ctx.arc(sx(x), sy(y - 104), Math.max(4, S(11)), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6d4525';
  ctx.fillRect(sx(x - 15), sy(y + 38), S(30), S(60));
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(sx(x - 11), sy(y - 52), S(22), S(26));
  label(x, y - 292, 'Windmill Hill', 16);
}

function drawBellTower(state) {
  const { x, y } = LANDMARKS.bellTower;
  if (!visible(x, y, 380)) return;
  ellipse(x, y + 128, 112, 30, 'rgba(0,0,0,0.22)');
  // Tall stone tower with buttresses.
  ctx.fillStyle = '#aeb8bd';
  ctx.fillRect(sx(x - 56), sy(y - 150), S(112), S(278));
  ctx.fillStyle = '#8d979d';
  ctx.fillRect(sx(x + 14), sy(y - 150), S(42), S(278));
  ctx.fillStyle = '#79858c';
  ctx.fillRect(sx(x - 74), sy(y + 30), S(26), S(98));
  ctx.fillRect(sx(x + 48), sy(y + 30), S(26), S(98));
  ctx.strokeStyle = 'rgba(70,80,86,0.45)';
  ctx.lineWidth = Math.max(1, S(2.5));
  for (let row = 0; row < 7; row++) {
    ctx.beginPath();
    ctx.moveTo(sx(x - 56), sy(y - 118 + row * 38));
    ctx.lineTo(sx(x + 56), sy(y - 118 + row * 38));
    ctx.stroke();
  }
  // Arched belfry and the Sunken Bell itself.
  ctx.fillStyle = '#3c464e';
  ctx.beginPath();
  ctx.moveTo(sx(x - 34), sy(y - 52));
  ctx.lineTo(sx(x - 34), sy(y - 128));
  ctx.quadraticCurveTo(sx(x), sy(y - 162), sx(x + 34), sy(y - 128));
  ctx.lineTo(sx(x + 34), sy(y - 52));
  ctx.closePath();
  ctx.fill();
  const swing = state.done ? Math.sin(state.time * 2.6) * 0.34 : Math.sin(state.time * 0.7) * 0.05;
  ctx.save();
  ctx.translate(sx(x), sy(y - 140));
  ctx.rotate(swing);
  ctx.fillStyle = '#d9a441';
  ctx.beginPath();
  ctx.moveTo(S(-9), 0);
  ctx.quadraticCurveTo(S(-26), S(34), S(-30), S(58));
  ctx.lineTo(S(30), S(58));
  ctx.quadraticCurveTo(S(26), S(34), S(9), 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#f2c66d';
  ctx.fillRect(S(-30), S(52), S(60), S(10));
  ctx.fillStyle = '#8a5a1e';
  ctx.beginPath();
  ctx.arc(0, S(70), Math.max(3, S(8)), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Spire, pennant, door, lantern windows.
  ctx.fillStyle = '#5d6d75';
  ctx.beginPath();
  ctx.moveTo(sx(x - 68), sy(y - 148));
  ctx.lineTo(sx(x), sy(y - 262));
  ctx.lineTo(sx(x + 68), sy(y - 148));
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#3c464e';
  ctx.lineWidth = Math.max(1.5, S(4));
  ctx.beginPath();
  ctx.moveTo(sx(x), sy(y - 262));
  ctx.lineTo(sx(x), sy(y - 296));
  ctx.stroke();
  ctx.fillStyle = C.accent;
  ctx.beginPath();
  const wave = Math.sin(state.time * 4) * 6;
  ctx.moveTo(sx(x), sy(y - 296));
  ctx.quadraticCurveTo(sx(x + 30), sy(y - 290 + wave), sx(x + 52), sy(y - 280 + wave));
  ctx.quadraticCurveTo(sx(x + 28), sy(y - 274), sx(x), sy(y - 268));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#4a3421';
  ctx.beginPath();
  ctx.moveTo(sx(x - 20), sy(y + 128));
  ctx.lineTo(sx(x - 20), sy(y + 66));
  ctx.quadraticCurveTo(sx(x), sy(y + 44), sx(x + 20), sy(y + 66));
  ctx.lineTo(sx(x + 20), sy(y + 128));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(sx(x - 10), sy(y - 18), S(20), S(28));
  label(x, y - 330, 'Bell Tower', 16);
}

function drawLanternPost(state, lantern) {
  const { x, y } = lantern;
  if (!visible(x, y, 300)) return;
  const lit = state.lanterns[lantern.id];
  ellipse(x, y + 34, 46, 14, 'rgba(0,0,0,0.20)');
  // Stone pillar with a curved wooden arm.
  ctx.fillStyle = '#8d979d';
  ctx.fillRect(sx(x - 13), sy(y - 74), S(26), S(108));
  ctx.fillStyle = '#aeb8bd';
  ctx.fillRect(sx(x - 20), sy(y + 20), S(40), S(16));
  ctx.strokeStyle = '#6d4525';
  ctx.lineWidth = Math.max(2, S(8));
  ctx.beginPath();
  ctx.moveTo(sx(x), sy(y - 74));
  ctx.quadraticCurveTo(sx(x + 4), sy(y - 116), sx(x + 38), sy(y - 112));
  ctx.stroke();
  // Paper lantern sphere.
  const lx = x + 40;
  const ly = y - 82 + Math.sin(state.time * 1.7 + x) * 3;
  if (lit) glow(lx, ly, 190, 'rgba(255,184,77,0.5)');
  ctx.fillStyle = lit ? C.lantern : '#cfd4d1';
  ctx.beginPath();
  ctx.ellipse(sx(lx), sy(ly), S(30), S(36), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = lit ? C.lanternCore : '#e6eae7';
  ctx.beginPath();
  ctx.ellipse(sx(lx), sy(ly), S(18), S(24), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(138,75,42,0.75)';
  ctx.lineWidth = Math.max(1, S(2.5));
  for (const f of [-0.62, -0.3, 0, 0.3, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(sx(lx), sy(ly), S(30 * Math.sqrt(1 - f * f)), S(36), 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.fillStyle = '#8a4b2a';
  ctx.fillRect(sx(lx - 12), sy(ly - 42), S(24), S(9));
  ctx.fillRect(sx(lx - 12), sy(ly + 33), S(24), S(9));
  label(x + 8, y - 158, lantern.name + (lit ? ' ✦' : ''), 15, lit ? '#ffd98a' : '#fff7e0');
}

function drawTree(t) {
  if (!visible(t.x, t.y, 130)) return;
  ellipse(t.x, t.y + 8, 34 * t.s, 12 * t.s, 'rgba(0,0,0,0.17)');
  ctx.fillStyle = C.trunk;
  ctx.fillRect(sx(t.x - 5 * t.s), sy(t.y - 26 * t.s), S(10 * t.s), S(30 * t.s));
  if (t.pine) {
    const layers = [[52, -18], [42, -58], [30, -96]];
    layers.forEach(([w, dy], i) => {
      ctx.fillStyle = i === 1 ? C.pine : C.pineDark;
      if (t.tone > 0.6 && i === 2) ctx.fillStyle = C.pine;
      ctx.beginPath();
      ctx.moveTo(sx(t.x - w * t.s), sy(t.y + dy * t.s));
      ctx.lineTo(sx(t.x), sy(t.y + (dy - 58) * t.s));
      ctx.lineTo(sx(t.x + w * t.s), sy(t.y + dy * t.s));
      ctx.closePath();
      ctx.fill();
    });
  } else {
    const blobs = [[0, -62, 42], [-34, -40, 30], [34, -42, 32], [0, -34, 34]];
    for (const [dx, dy, r] of blobs) {
      ctx.fillStyle = t.tone < 0.33 ? C.leaf : t.tone < 0.66 ? C.leafLight : '#4c9a5f';
      ctx.beginPath();
      ctx.arc(sx(t.x + dx * t.s), sy(t.y + dy * t.s), S(r * t.s), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.beginPath();
    ctx.arc(sx(t.x - 14 * t.s), sy(t.y - 74 * t.s), S(17 * t.s), 0, Math.PI * 2);
    ctx.fill();
    if (t.tone > 0.78) {
      ctx.fillStyle = '#e4572e';
      for (const [dx, dy] of [[-22, -52], [16, -66], [26, -34], [-6, -30]]) {
        ctx.beginPath();
        ctx.arc(sx(t.x + dx * t.s), sy(t.y + dy * t.s), Math.max(2, S(5 * t.s)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
}

function drawReeds() {
  ctx.lineWidth = Math.max(1.5, S(3.5));
  for (const r of REEDS) {
    if (!visible(r.x, r.y, 60)) continue;
    ctx.strokeStyle = r.tone < 0.5 ? '#4c7a4f' : '#6d9a5e';
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath();
      ctx.moveTo(sx(r.x + dx), sy(r.y + 10));
      ctx.quadraticCurveTo(
        sx(r.x + dx * 1.5), sy(r.y - 22 * r.s),
        sx(r.x + dx * 2 + Math.sin(r.x + dx) * 5), sy(r.y - 44 * r.s),
      );
      ctx.stroke();
    }
    if (r.tone > 0.72) {
      ctx.fillStyle = '#8a5a36';
      ctx.fillRect(sx(r.x - 3), sy(r.y - 52 * r.s), Math.max(2, S(6)), S(16 * r.s));
    }
  }
}

// The keeper (and villagers): hat, tunic, swinging arms and legs, and the
// hand lantern that gives the game its light.
function drawPerson(x, y, opts) {
  const { color, hat, face = Math.PI / 2, walk = 0, moving = false, lantern = false, scale = 1 } = opts;
  const bob = moving ? Math.abs(Math.sin(walk)) * 4 : Math.sin(walk * 0.4 + x * 0.01) * 1.6;
  ellipse(x, y + 26 * scale, 24 * scale, 9 * scale, 'rgba(0,0,0,0.22)');
  const legSwing = moving ? Math.sin(walk) * 13 : 0;
  ctx.strokeStyle = '#4a3b2c';
  ctx.lineWidth = Math.max(2.5, S(8 * scale));
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(sx(x - 7 * scale), sy(y + 8 * scale));
  ctx.lineTo(sx(x - 8 * scale + legSwing * 0.5), sy(y + 27 * scale));
  ctx.moveTo(sx(x + 7 * scale), sy(y + 8 * scale));
  ctx.lineTo(sx(x + 8 * scale - legSwing * 0.5), sy(y + 27 * scale));
  ctx.stroke();
  // Tunic body.
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(sx(x - 17 * scale), sy(y + 14 * scale - bob));
  ctx.quadraticCurveTo(sx(x - 19 * scale), sy(y - 22 * scale - bob), sx(x), sy(y - 26 * scale - bob));
  ctx.quadraticCurveTo(sx(x + 19 * scale), sy(y - 22 * scale - bob), sx(x + 17 * scale), sy(y + 14 * scale - bob));
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,247,224,0.85)';
  ctx.fillRect(sx(x - 17 * scale), sy(y + 4 * scale - bob), S(34 * scale), S(6 * scale));
  // Arms; the lantern arm reaches toward the facing direction.
  const armSwing = moving ? Math.sin(walk) * 10 : 0;
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(2.5, S(8 * scale));
  ctx.beginPath();
  ctx.moveTo(sx(x - 15 * scale), sy(y - 16 * scale - bob));
  ctx.lineTo(sx(x - 24 * scale - armSwing * 0.4), sy(y + 6 * scale - bob));
  ctx.stroke();
  const handX = x + Math.cos(face) * 30 * scale + 14 * scale;
  const handY = y - 4 * scale - bob + Math.sin(face) * 12 * scale;
  ctx.beginPath();
  ctx.moveTo(sx(x + 15 * scale), sy(y - 16 * scale - bob));
  ctx.lineTo(sx(handX), sy(handY));
  ctx.stroke();
  // Head and wide hat.
  ctx.fillStyle = '#e8b48c';
  ctx.beginPath();
  ctx.arc(sx(x), sy(y - 36 * scale - bob), S(13 * scale), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = hat;
  ctx.beginPath();
  ctx.ellipse(sx(x), sy(y - 44 * scale - bob), S(26 * scale), S(9 * scale), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(sx(x), sy(y - 49 * scale - bob), S(14 * scale), S(8 * scale), 0, Math.PI, Math.PI * 2);
  ctx.fill();
  if (lantern) {
    const lx = handX + 4;
    const ly = handY + 16 * scale + Math.sin(walk * 0.9) * 2.5;
    glow(lx, ly, 120, 'rgba(255,184,77,0.5)');
    ctx.strokeStyle = '#6d4525';
    ctx.lineWidth = Math.max(1.5, S(3));
    ctx.beginPath();
    ctx.moveTo(sx(handX), sy(handY));
    ctx.lineTo(sx(lx), sy(ly - 15 * scale));
    ctx.stroke();
    ctx.fillStyle = C.lantern;
    ctx.beginPath();
    ctx.ellipse(sx(lx), sy(ly), S(13 * scale), S(16 * scale), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.lanternCore;
    ctx.beginPath();
    ctx.ellipse(sx(lx), sy(ly), S(7 * scale), S(10 * scale), 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawCart(state, v, withKeeper) {
  ctx.save();
  ctx.translate(sx(v.x), sy(v.y));
  ctx.rotate(v.angle);
  ctx.fillStyle = 'rgba(0,0,0,0.20)';
  ctx.beginPath();
  ctx.ellipse(S(4), S(26), S(72), S(20), 0, 0, Math.PI * 2);
  ctx.fill();
  // Wheels with spokes, turning with travel.
  const spin = state.stats.distance * 0.02 + v.x * 0.01;
  for (const wy of [-40, 40]) {
    ctx.save();
    ctx.translate(S(-8), S(wy));
    ctx.rotate(spin);
    ctx.strokeStyle = '#6d4525';
    ctx.lineWidth = Math.max(2, S(7));
    ctx.beginPath();
    ctx.arc(0, 0, S(25), 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = Math.max(1.5, S(4));
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 4);
      ctx.beginPath();
      ctx.moveTo(S(-23), 0);
      ctx.lineTo(S(23), 0);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Bed of planks, side rails, shafts and a lantern pole.
  ctx.fillStyle = '#a9743f';
  ctx.beginPath();
  ctx.roundRect(S(-58), S(-38), S(116), S(76), S(10));
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  for (let i = 1; i < 5; i++) ctx.fillRect(S(-58), S(-38 + i * 15), S(116), Math.max(1, S(3)));
  ctx.strokeStyle = '#7a5233';
  ctx.lineWidth = Math.max(2, S(7));
  ctx.beginPath();
  ctx.roundRect(S(-58), S(-38), S(116), S(76), S(10));
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(S(58), S(-24));
  ctx.lineTo(S(112), S(-34));
  ctx.moveTo(S(58), S(24));
  ctx.lineTo(S(112), S(34));
  ctx.stroke();
  // Hay bales / parcel crate.
  ctx.fillStyle = '#e3cf9e';
  ctx.beginPath();
  ctx.ellipse(S(-34), S(-14), S(24), S(16), 0.4, 0, Math.PI * 2);
  ctx.ellipse(S(-30), S(16), S(22), S(15), -0.3, 0, Math.PI * 2);
  ctx.fill();
  if (state.parcel && withKeeper) {
    ctx.fillStyle = '#b07a45';
    ctx.fillRect(S(2), S(-22), S(42), S(42));
    ctx.strokeStyle = '#7a5233';
    ctx.lineWidth = Math.max(1.5, S(4));
    ctx.strokeRect(S(2), S(-22), S(42), S(42));
    ctx.beginPath();
    ctx.moveTo(S(2), S(-1));
    ctx.lineTo(S(44), S(-1));
    ctx.stroke();
  }
  ctx.restore();
  if (withKeeper) {
    drawPerson(v.x + Math.cos(v.angle) * 30, v.y + Math.sin(v.angle) * 30 - 6, {
      color: '#177e89', hat: '#f2d38a', face: v.angle,
      walk: state.player.walkCycle, moving: state.player.speed > 40, lantern: true,
    });
  }
}

function drawBoat(state, v, withKeeper) {
  ctx.save();
  ctx.translate(sx(v.x), sy(v.y));
  ctx.rotate(v.angle);
  // Wake.
  if (withKeeper && state.player.speed > 50) {
    ctx.strokeStyle = 'rgba(191,234,242,0.55)';
    ctx.lineWidth = Math.max(1.5, S(4));
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(S(-52), S(s * 14));
      ctx.quadraticCurveTo(S(-96), S(s * 34), S(-138), S(s * 44));
      ctx.stroke();
    }
  }
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath();
  ctx.ellipse(S(4), S(16), S(74), S(24), 0, 0, Math.PI * 2);
  ctx.fill();
  // Dugout hull: pointed bow, curved stern.
  ctx.fillStyle = '#8a5a36';
  ctx.beginPath();
  ctx.moveTo(S(78), 0);
  ctx.quadraticCurveTo(S(40), S(-30), S(-30), S(-27));
  ctx.quadraticCurveTo(S(-72), S(-22), S(-76), 0);
  ctx.quadraticCurveTo(S(-72), S(22), S(-30), S(27));
  ctx.quadraticCurveTo(S(40), S(30), S(78), 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6d4525';
  ctx.beginPath();
  ctx.moveTo(S(64), 0);
  ctx.quadraticCurveTo(S(34), S(-20), S(-28), S(-18));
  ctx.quadraticCurveTo(S(-60), S(-14), S(-62), 0);
  ctx.quadraticCurveTo(S(-60), S(14), S(-28), S(18));
  ctx.quadraticCurveTo(S(34), S(20), S(64), 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#a9743f';
  ctx.fillRect(S(-38), S(-19), S(14), S(38));
  ctx.fillRect(S(16), S(-20), S(14), S(40));
  // Bow lantern.
  ctx.fillStyle = C.lantern;
  ctx.beginPath();
  ctx.ellipse(S(58), 0, S(10), S(13), 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  glow(v.x + Math.cos(v.angle) * 58, v.y + Math.sin(v.angle) * 58, 86, 'rgba(255,184,77,0.45)');
  if (withKeeper) {
    drawPerson(v.x - Math.cos(v.angle) * 6, v.y - Math.sin(v.angle) * 6 - 8, {
      color: '#177e89', hat: '#f2d38a', face: v.angle,
      walk: state.player.walkCycle, moving: state.player.speed > 40, lantern: true,
    });
    // Oar dipping with the rowing cycle.
    const dip = Math.sin(state.player.walkCycle * 1.6) * 16;
    ctx.strokeStyle = '#7a5233';
    ctx.lineWidth = Math.max(2, S(5));
    ctx.beginPath();
    ctx.moveTo(sx(v.x), sy(v.y - 6));
    ctx.lineTo(
      sx(v.x + Math.cos(v.angle + 1.9) * 74),
      sy(v.y + Math.sin(v.angle + 1.9) * 74 + dip * 0.3),
    );
    ctx.stroke();
  }
}

function drawSpirit(state, s) {
  if (!visible(s.x, s.y, 120)) return;
  const bob = Math.sin(state.time * 2.6 + s.x * 0.02) * 7;
  const alpha = s.stun > 0 ? 0.45 : 0.88;
  glow(s.x, s.y - 30 + bob, 76, `rgba(120,110,220,${0.32 * alpha})`);
  ctx.fillStyle = `rgba(84,74,140,${alpha})`;
  ctx.beginPath();
  ctx.moveTo(sx(s.x - 30), sy(s.y + 16 + bob));
  ctx.quadraticCurveTo(sx(s.x - 34), sy(s.y - 44 + bob), sx(s.x), sy(s.y - 62 + bob));
  ctx.quadraticCurveTo(sx(s.x + 34), sy(s.y - 44 + bob), sx(s.x + 30), sy(s.y + 16 + bob));
  for (let i = 0; i < 4; i++) {
    const fx = s.x + 22 - i * 15;
    ctx.quadraticCurveTo(sx(fx - 6), sy(s.y + 30 + bob + (i % 2) * 8), sx(fx - 13), sy(s.y + 16 + bob));
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d8f3dc';
  for (const dx of [-12, 12]) {
    ctx.beginPath();
    ctx.arc(sx(s.x + dx), sy(s.y - 34 + bob), Math.max(2.5, S(6)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2b2350';
  for (const dx of [-12, 12]) {
    ctx.beginPath();
    ctx.arc(sx(s.x + dx), sy(s.y - 33 + bob), Math.max(1.5, S(3)), 0, Math.PI * 2);
    ctx.fill();
  }
  // Reed crown.
  ctx.strokeStyle = '#4c7a4f';
  ctx.lineWidth = Math.max(1.5, S(3.5));
  for (const dx of [-14, 0, 14]) {
    ctx.beginPath();
    ctx.moveTo(sx(s.x + dx), sy(s.y - 56 + bob));
    ctx.quadraticCurveTo(sx(s.x + dx * 1.7), sy(s.y - 80 + bob), sx(s.x + dx * 2.1), sy(s.y - 96 + bob));
    ctx.stroke();
  }
}

function drawRain(state) {
  ctx.strokeStyle = 'rgba(191,234,242,0.5)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  for (let i = 0; i < 130; i++) {
    const seedX = hash2(i, 21) * VIEW.w;
    const fall = (hash2(i, 33) * VIEW.h + state.time * 620) % VIEW.h;
    ctx.moveTo(seedX, fall);
    ctx.lineTo(seedX - 7, fall + 22);
  }
  ctx.stroke();
}

function drawDarkness(state) {
  const dark = darknessFor(state);
  if (dark > 0.01) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
    grad.addColorStop(0, `rgba(35,38,79,${dark})`);
    grad.addColorStop(1, `rgba(58,38,84,${dark * 0.82})`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
  // Warm pools of light punch back through the dusk.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const lantern of LANTERNS) {
    if (state.lanterns[lantern.id] && visible(lantern.x, lantern.y, 340)) {
      glow(lantern.x + 40, lantern.y - 82, 300, `rgba(255,160,60,${0.16 + dark * 0.3})`);
    }
  }
  const p = state.player;
  glow(p.x, p.y - 10, 210, `rgba(255,170,70,${0.12 + dark * 0.26})`);
  for (const h of HOUSES) {
    if (visible(h.x, h.y, 240)) glow(h.x + h.w * 0.24, h.y, 90, `rgba(255,180,80,${dark * 0.35})`);
  }
  ctx.restore();
  // Firefly motes drifting over marsh and forest at dusk.
  if (dark > 0.12) {
    for (let i = 0; i < 46; i++) {
      const zone = i % 2 === 0 ? MARSH : { x: 520, y: 700, rx: 520, ry: 520 };
      const x = zone.x + (hash2(i, 51) - 0.5) * zone.rx * 1.7 + Math.sin(state.time * 0.7 + i * 1.7) * 26;
      const y = zone.y + (hash2(i, 67) - 0.5) * zone.ry * 1.7 + Math.cos(state.time * 0.55 + i) * 18;
      if (!visible(x, y, 40)) continue;
      const tw = 0.35 + 0.65 * Math.abs(Math.sin(state.time * 1.8 + i * 2.3));
      ctx.fillStyle = `rgba(220,255,150,${0.75 * tw})`;
      ctx.beginPath();
      ctx.arc(sx(x), sy(y), 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

export function renderWorld(context, state, camera) {
  ctx = context;
  cam = camera;
  view = {
    x0: cam.x - VIEW.w / 2 / cam.zoom,
    x1: cam.x + VIEW.w / 2 / cam.zoom,
    y0: cam.y - VIEW.h / 2 / cam.zoom,
    y1: cam.y + VIEW.h / 2 / cam.zoom,
  };

  drawGround(state);
  drawRoads();
  drawWater(state);
  drawBridge();
  drawRoute(state);
  drawCollectibles(state);
  drawReeds();

  // Y-sorted standing things: trees, houses, landmarks, people, vehicles.
  const drawables = [];
  for (const t of TREES) if (visible(t.x, t.y, 170)) drawables.push({ y: t.y, draw: () => drawTree(t) });
  for (const h of HOUSES) drawables.push({ y: h.y + 30, draw: () => drawHouse(h) });
  drawables.push({ y: LANDMARKS.storehouse.y + 30, draw: drawStorehouse });
  drawables.push({ y: LANDMARKS.windmill.y + 98, draw: () => drawWindmill(state) });
  drawables.push({ y: LANDMARKS.bellTower.y + 128, draw: () => drawBellTower(state) });
  for (const lantern of LANTERNS) {
    drawables.push({ y: lantern.y + 34, draw: () => drawLanternPost(state, lantern) });
  }
  for (const npc of state.npcs) {
    if (!visible(npc.x, npc.y, 140)) continue;
    drawables.push({
      y: npc.y + 20,
      draw: () => {
        drawPerson(npc.x, npc.y, {
          color: npc.color, hat: npc.hat, face: Math.PI / 2,
          walk: state.time * 2 + npc.x, moving: false, scale: npc.id === 'melati' ? 0.78 : 0.96,
        });
        label(npc.x, npc.y - 74, npc.name, 13.5);
      },
    });
  }
  for (const v of state.vehicles) {
    const withKeeper = state.player.vehicleId === v.id;
    if (!visible(v.x, v.y, 220)) continue;
    drawables.push({
      y: v.y + 30,
      draw: () => (v.kind === 'cart' ? drawCart(state, v, withKeeper) : drawBoat(state, v, withKeeper)),
    });
  }
  for (const s of state.spirits) {
    drawables.push({ y: s.y + 24, draw: () => drawSpirit(state, s) });
  }
  if (state.player.mode === 'foot') {
    const p = state.player;
    drawables.push({
      y: p.y + 24,
      draw: () => drawPerson(p.x, p.y, {
        color: '#177e89', hat: '#f2d38a', face: p.face,
        walk: p.walkCycle, moving: p.speed > 30, lantern: true,
      }),
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.draw();

  // Lantern pulse ring.
  if (state.pulseT > 0) {
    const f = 1 - state.pulseT / 0.55;
    ctx.strokeStyle = `rgba(255,217,138,${0.85 * (1 - f)})`;
    ctx.lineWidth = 7 - f * 4;
    ctx.beginPath();
    ctx.ellipse(sx(state.player.x), sy(state.player.y), S(40 + f * 260), S((40 + f * 260) * 0.62), 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (inMarsh(state.player.x, state.player.y) || state.rain) drawRain(state);
  drawDarkness(state);

  // Soft vignette to frame the valley.
  const vig = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.52, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.98);
  vig.addColorStop(0, 'rgba(20,26,40,0)');
  vig.addColorStop(1, 'rgba(20,26,40,0.30)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
}
