// HUD and screens: quest tracker, circular minimap, full valley map,
// journal, dialogue, title and victory. Everything is drawn on the same
// canvas as the world, in screen space, so screenshots show the complete
// game — map, character, route, landmarks and task in one frame.

import { PALETTE as C, SUBTITLE, TAGLINE, TITLE, VIEW, WORLD } from './config.js';
import {
  CHANNEL, LAKE, LANDMARKS, LANTERNS, MARSH, RIVER, ROADS, ZONES,
} from './world.js';
import { interactPrompt, lanternCount, objective } from './quests.js';

let ctx;

function panel(x, y, w, h, alpha = 0.78) {
  ctx.fillStyle = `rgba(30,40,38,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,138,0.55)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function text(str, x, y, size, color = C.paper, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px system-ui, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(str, x, y, maxWidth, size, color, lineHeight = size * 1.32) {
  ctx.font = `600 ${size}px system-ui, sans-serif`;
  const words = str.split(' ');
  let line = '';
  let cy = y;
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      text(line, x, cy, size, color, 600);
      line = word;
      cy += lineHeight;
    } else line = test;
  }
  if (line) text(line, x, cy, size, color, 600);
  return cy;
}

// Shared miniature geography for minimap and full map.
function drawMiniGeography(mx, my, scale, detailed) {
  const px = (x) => mx + x * scale;
  const py = (y) => my + y * scale;
  ctx.fillStyle = detailed ? '#7cb75e' : '#6fae58';
  ctx.fillRect(mx, my, WORLD.w * scale, WORLD.h * scale);
  ctx.fillStyle = 'rgba(31,85,56,0.5)';
  ctx.beginPath();
  ctx.ellipse(px(480), py(560), 620 * scale, 640 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5d8a5e';
  ctx.beginPath();
  ctx.ellipse(px(MARSH.x), py(MARSH.y), MARSH.rx * scale, MARSH.ry * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.road;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const road of ROADS) {
    ctx.lineWidth = Math.max(2, 54 * scale);
    ctx.beginPath();
    road.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y))));
    ctx.stroke();
  }
  ctx.strokeStyle = C.river;
  ctx.lineWidth = Math.max(2.5, 150 * scale);
  ctx.beginPath();
  RIVER.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y))));
  ctx.stroke();
  ctx.lineWidth = Math.max(2, 95 * scale);
  ctx.beginPath();
  CHANNEL.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y))));
  ctx.stroke();
  ctx.fillStyle = C.lake;
  ctx.beginPath();
  ctx.ellipse(px(LAKE.x), py(LAKE.y), LAKE.rx * scale, LAKE.ry * scale, 0, 0, Math.PI * 2);
  ctx.fill();
  return { px, py };
}

function routePoints(state) {
  const obj = objective(state);
  if (!obj) return null;
  // Trim waypoints already passed, matching the dotted route in-world.
  let start = 0;
  let best = Infinity;
  obj.route.forEach(([x, y], i) => {
    const d = Math.hypot(state.player.x - x, state.player.y - y);
    if (d < best) { best = d; start = i; }
  });
  if (best > 210) start = 0;
  return [[state.player.x, state.player.y], ...obj.route.slice(start)];
}

function drawRouteOnMap(state, px, py, dotR) {
  const points = routePoints(state);
  if (!points) return;
  ctx.strokeStyle = 'rgba(255,247,224,0.9)';
  ctx.lineWidth = dotR * 0.9;
  ctx.setLineDash([dotR * 2.2, dotR * 1.8]);
  ctx.beginPath();
  points.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(px(x), py(y)) : ctx.lineTo(px(x), py(y))));
  ctx.stroke();
  ctx.setLineDash([]);
  const obj = objective(state);
  ctx.save();
  ctx.translate(px(obj.target.x), py(obj.target.y));
  ctx.rotate(Math.PI / 4);
  ctx.fillStyle = C.accent;
  ctx.fillRect(-dotR, -dotR, dotR * 2, dotR * 2);
  ctx.restore();
}

function drawPlayerArrow(state, px, py, size) {
  const p = state.player;
  ctx.save();
  ctx.translate(px(p.x), py(p.y));
  ctx.rotate(p.face);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = C.accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.75, size * 0.62);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.75, -size * 0.62);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function landmarkGlyph(kind, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'windmill') {
    ctx.strokeStyle = '#5d3a1e';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -s);
      ctx.stroke();
      ctx.fillStyle = '#fff7e0';
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.42, -s * 0.72);
      ctx.lineTo(0, -s * 0.45);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#8a4b2a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.34, s);
    ctx.lineTo(0, -s * 0.2);
    ctx.lineTo(s * 0.34, s);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'bell') {
    ctx.fillStyle = '#79858c';
    ctx.fillRect(-s * 0.34, -s * 0.4, s * 0.68, s * 1.4);
    ctx.fillStyle = '#5d6d75';
    ctx.beginPath();
    ctx.moveTo(-s * 0.5, -s * 0.4);
    ctx.lineTo(0, -s * 1.25);
    ctx.lineTo(s * 0.5, -s * 0.4);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#d9a441';
    ctx.beginPath();
    ctx.arc(0, -s * 0.05, s * 0.3, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'house') {
    ctx.fillStyle = C.wall;
    ctx.fillRect(-s * 0.55, -s * 0.1, s * 1.1, s * 0.85);
    ctx.fillStyle = C.thatchDark;
    ctx.beginPath();
    ctx.moveTo(-s * 0.72, -s * 0.08);
    ctx.lineTo(0, -s * 0.85);
    ctx.lineTo(s * 0.72, -s * 0.08);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'pine') {
    ctx.fillStyle = C.pineDark;
    for (const [w, dy] of [[0.72, 0.55], [0.56, 0.05], [0.38, -0.5]]) {
      ctx.beginPath();
      ctx.moveTo(-s * w, s * dy);
      ctx.lineTo(0, s * (dy - 0.85));
      ctx.lineTo(s * w, s * dy);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawMinimap(state) {
  const cx = VIEW.w - 118;
  const cy = 132;
  const r = 92;
  const scale = (r * 2) / WORLD.w;
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.clip();
  const { px, py } = drawMiniGeography(cx - r, cy - (WORLD.h * scale) / 2, scale, false);
  drawRouteOnMap(state, px, py, 4.5);
  for (const lantern of LANTERNS) {
    ctx.fillStyle = state.lanterns[lantern.id] ? C.lantern : 'rgba(255,247,224,0.75)';
    ctx.beginPath();
    ctx.arc(px(lantern.x), py(lantern.y), 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a4b2a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  landmarkGlyph('windmill', px(LANDMARKS.windmill.x), py(LANDMARKS.windmill.y), 13);
  landmarkGlyph('bell', px(LANDMARKS.bellTower.x), py(LANDMARKS.bellTower.y), 13);
  drawPlayerArrow(state, px, py, 9);
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,138,0.9)';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();
  text('N', cx, cy - r - 13, 16, C.paper, 800, 'center');
  text('M — valley map', cx, cy + r + 17, 13.5, 'rgba(255,247,224,0.92)', 700, 'center');
}

function drawQuestCard(state) {
  const obj = objective(state);
  panel(18, 18, 392, obj ? 118 : 92);
  text('✦ ARUSARA — TIDAL LANTERNS', 36, 42, 15, '#ffd98a', 800);
  // Lantern pips.
  LANTERNS.forEach((lantern, i) => {
    const x = 348 + i * 26;
    ctx.fillStyle = state.lanterns[lantern.id] ? C.lantern : 'rgba(255,247,224,0.28)';
    ctx.beginPath();
    ctx.ellipse(x, 42, 8, 10.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,217,138,0.8)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  });
  if (obj) {
    // Fit the objective title inside the card, shrinking long ones.
    let size = 20.5;
    ctx.font = `800 ${size}px system-ui, sans-serif`;
    while (ctx.measureText(obj.title).width > 356 && size > 14) {
      size -= 0.5;
      ctx.font = `800 ${size}px system-ui, sans-serif`;
    }
    text(obj.title, 36, 72, size, C.paper, 800);
    wrap(obj.hint, 36, 100, 358, 14.5, 'rgba(255,247,224,0.85)');
  } else {
    text('The tide is lit ✦', 36, 76, 20, C.paper, 800);
    text('The valley is home. Keep exploring.', 36, 104, 14.5, 'rgba(255,247,224,0.85)', 600);
  }
}

function drawCompass(state) {
  const cx = VIEW.w / 2;
  panel(cx - 150, 16, 300, 36, 0.55);
  const dirs = [['W', -Math.PI], ['NW', -2.36], ['N', -Math.PI / 2], ['NE', -0.79], ['E', 0], ['SE', 0.79], ['S', Math.PI / 2], ['SW', 2.36]];
  for (const [name, angle] of dirs) {
    let diff = angle - state.player.face;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    if (Math.abs(diff) > 1.15) continue;
    const x = cx + diff * 118;
    text(name, x, 34, name.length === 1 ? 17 : 13, name === 'N' ? '#ffd98a' : C.paper, 800, 'center');
  }
  ctx.fillStyle = C.accent;
  ctx.beginPath();
  ctx.moveTo(cx - 6, 50);
  ctx.lineTo(cx + 6, 50);
  ctx.lineTo(cx, 59);
  ctx.closePath();
  ctx.fill();
}

function drawBottomBar(state) {
  const p = state.player;
  panel(18, VIEW.h - 74, 548, 56, 0.68);
  const modeName = p.mode === 'foot' ? 'On foot' : p.mode === 'cart' ? 'Wooden cart' : 'Dugout boat';
  text(modeName, 36, VIEW.h - 55, 16, '#ffd98a', 800);
  // Stamina.
  ctx.fillStyle = 'rgba(255,247,224,0.25)';
  ctx.beginPath();
  ctx.roundRect(36, VIEW.h - 40, 150, 10, 5);
  ctx.fill();
  ctx.fillStyle = p.stamina > 0.25 ? '#9be15d' : '#e4572e';
  ctx.beginPath();
  ctx.roundRect(36, VIEW.h - 40, 150 * p.stamina, 10, 5);
  ctx.fill();
  const flies = state.fireflies.filter((f) => f.got).length;
  const spices = state.spices.filter((s) => s.got).length;
  text(`✦ fireflies ${flies}/12   ❀ spice ${spices}/8`, 202, VIEW.h - 55, 15, C.paper, 700);
  text('WASD move · Shift run · E interact · Space pulse · J journal', 202, VIEW.h - 34, 12.5, 'rgba(255,247,224,0.8)', 600);

  const prompt = interactPrompt(state);
  if (prompt && !state.dialog) {
    ctx.font = '800 18px system-ui, sans-serif';
    const w = ctx.measureText(prompt).width + 44;
    panel(VIEW.w / 2 - w / 2, VIEW.h - 132, w, 44, 0.85);
    text(prompt, VIEW.w / 2, VIEW.h - 109, 18, C.paper, 800, 'center');
  }
}

function drawDialog(state) {
  if (!state.dialog) return;
  panel(VIEW.w / 2 - 360, VIEW.h - 168, 720, 104, 0.9);
  text(state.dialog.name, VIEW.w / 2 - 330, VIEW.h - 140, 18, '#ffd98a', 800);
  wrap(`“${state.dialog.line}”`, VIEW.w / 2 - 330, VIEW.h - 108, 660, 19, C.paper);
}

function drawToast(state) {
  if (!state.toast || state.toastT <= 0) return;
  ctx.font = '700 17px system-ui, sans-serif';
  const w = Math.min(860, ctx.measureText(state.toast).width + 48);
  panel(VIEW.w / 2 - w / 2, 148, w, 46, 0.88);
  text(state.toast, VIEW.w / 2, 171, 17, C.paper, 700, 'center');
}

export function drawFullMap(state, mouse) {
  ctx.fillStyle = 'rgba(24,30,44,0.9)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const mw = 790;
  const mh = mw * (WORLD.h / WORLD.w);
  const mx = (VIEW.w - mw) / 2;
  const my = 78;
  panel(mx - 22, my - 54, mw + 44, mh + 104, 0.94);
  text('THE VALLEY OF ARUSARA', VIEW.w / 2, my - 27, 25, '#ffd98a', 800, 'center');
  const scale = mw / WORLD.w;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 12);
  ctx.clip();
  const { px, py } = drawMiniGeography(mx, my, scale, true);
  drawRouteOnMap(state, px, py, 7);
  for (const lantern of LANTERNS) {
    const lit = state.lanterns[lantern.id];
    if (lit) {
      const grad = ctx.createRadialGradient(px(lantern.x), py(lantern.y), 0, px(lantern.x), py(lantern.y), 46);
      grad.addColorStop(0, 'rgba(255,184,77,0.55)');
      grad.addColorStop(1, 'rgba(255,184,77,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(px(lantern.x), py(lantern.y), 46, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lit ? C.lantern : '#e6eae7';
    ctx.beginPath();
    ctx.ellipse(px(lantern.x), py(lantern.y), 10, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8a4b2a';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    text(lantern.name, px(lantern.x), py(lantern.y) - 26, 15, '#26302b', 800, 'center');
  }
  landmarkGlyph('house', px(430), py(1900), 20);
  landmarkGlyph('pine', px(238), py(452), 22);
  landmarkGlyph('windmill', px(LANDMARKS.windmill.x), py(LANDMARKS.windmill.y), 24);
  landmarkGlyph('bell', px(LANDMARKS.bellTower.x), py(LANDMARKS.bellTower.y), 24);
  for (const zone of ZONES) {
    text(zone.name.toUpperCase(), px(zone.label[0]), py(zone.label[1]), 16.5, 'rgba(38,48,43,0.88)', 800, 'center');
  }
  // Vehicles waiting where you left them.
  for (const v of state.vehicles) {
    ctx.fillStyle = '#8a5a36';
    ctx.beginPath();
    ctx.arc(px(v.x), py(v.y), 5, 0, Math.PI * 2);
    ctx.fill();
    text(v.kind, px(v.x), py(v.y) + 19, 13, '#26302b', 700, 'center');
  }
  drawPlayerArrow(state, px, py, 15);
  text('YOU', px(state.player.x) - 30, py(state.player.y) + 4, 14, C.accent, 800, 'center');
  ctx.restore();
  ctx.strokeStyle = 'rgba(255,217,138,0.8)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(mx, my, mw, mh, 12);
  ctx.stroke();
  const obj = objective(state);
  text(obj ? `Route: ${obj.title}   ·   Lanterns lit ${lanternCount(state)}/3   ·   M / Tab / Esc — close`
           : 'All three lanterns lit. The Sunken Bell has rung.   ·   M — close',
       VIEW.w / 2, my + mh + 30, 16.5, C.paper, 700, 'center');
  // Hovering a landmark names it.
  if (mouse) {
    const spots = [
      ...LANTERNS.map((l) => [l.x, l.y, l.name]),
      [LANDMARKS.windmill.x, LANDMARKS.windmill.y, 'Windmill Hill — Pak Wira'],
      [LANDMARKS.bellTower.x, LANDMARKS.bellTower.y, 'Bell Tower — Kakek Tono'],
      [430, 1900, 'Lantern Village — Ibu Sari'],
    ];
    for (const [x, y, name] of spots) {
      if (Math.hypot(mouse.x - px(x), mouse.y - py(y)) < 34) {
        text(name, mouse.x, mouse.y - 30, 16, '#ffd98a', 800, 'center');
      }
    }
  }
}

export function drawJournal(state) {
  ctx.fillStyle = 'rgba(24,30,44,0.66)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  panel(VIEW.w / 2 - 330, 92, 660, 520, 0.95);
  text("KEEPER'S JOURNAL", VIEW.w / 2, 138, 28, '#ffd98a', 800, 'center');
  const lines = [
    ['Lamp oil from Ibu Sari', state.oil || state.stage > 0],
    ['Pinewood Lantern lit', state.lanterns.pine],
    ['Parcel delivered to the windmill', state.stage > 2],
    ['Marsh Lantern lit', state.lanterns.marsh],
    ['Lake Lantern lit', state.lanterns.lake],
    ['Sunken Bell rung', state.done],
  ];
  lines.forEach(([line, done], i) => {
    text(done ? '✦' : '○', VIEW.w / 2 - 260, 196 + i * 44, 22, done ? C.lantern : 'rgba(255,247,224,0.5)', 800, 'center');
    text(line, VIEW.w / 2 - 228, 196 + i * 44, 20, done ? C.paper : 'rgba(255,247,224,0.72)', 700);
  });
  const flies = state.fireflies.filter((f) => f.got).length;
  const spices = state.spices.filter((s) => s.got).length;
  text(`Fireflies gathered  ${flies} / 12`, VIEW.w / 2 - 228, 492, 19, '#d8ffb0', 700);
  text(`Wild spice picked  ${spices} / 8`, VIEW.w / 2 - 228, 528, 19, '#ffb59d', 700);
  text('Cross the valley on foot, by cart on the road, and by boat on the river.', VIEW.w / 2, 576, 15.5, 'rgba(255,247,224,0.85)', 600, 'center');
}

export const PLAY_BUTTON = { x: VIEW.w / 2 - 150, y: 478, w: 300, h: 66 };

export function drawTitle(state, mouse) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, 'rgba(35,38,79,0.42)');
  grad.addColorStop(0.55, 'rgba(35,38,79,0.16)');
  grad.addColorStop(1, 'rgba(24,30,44,0.55)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Strung paper lanterns across the top.
  for (let i = 0; i < 9; i++) {
    const x = 90 + i * 137;
    const y = 58 + Math.sin(i * 1.1 + state.time * 0.8) * 9 + (i % 2) * 22;
    ctx.strokeStyle = 'rgba(255,247,224,0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - 68, y - 44);
    ctx.quadraticCurveTo(x, y - 22, x + 68, y - 44);
    ctx.stroke();
    const glowGrad = ctx.createRadialGradient(x, y, 0, x, y, 62);
    glowGrad.addColorStop(0, 'rgba(255,184,77,0.55)');
    glowGrad.addColorStop(1, 'rgba(255,184,77,0)');
    ctx.fillStyle = glowGrad;
    ctx.beginPath();
    ctx.arc(x, y, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i % 3 === 0 ? '#ff8fab' : C.lantern;
    ctx.beginPath();
    ctx.ellipse(x, y, 21, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = C.lanternCore;
    ctx.beginPath();
    ctx.ellipse(x, y, 11, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  text(TITLE, VIEW.w / 2, 218, 96, C.paper, 800, 'center');
  text(SUBTITLE.toUpperCase(), VIEW.w / 2, 282, 30, '#ffd98a', 800, 'center');
  text(TAGLINE, VIEW.w / 2, 328, 21, 'rgba(255,247,224,0.94)', 600, 'center');
  panel(VIEW.w / 2 - 430, 362, 860, 92, 0.62);
  wrap('You are the young lantern keeper of the Arusara valley. Walk the forest lane, '
    + 'drive the cart road over the bridge, and row the river and reed channel to light '
    + 'three tidal lanterns before dusk — then ring the Sunken Bell.',
  VIEW.w / 2 - 400, 392, 800, 18, C.paper);
  const b = PLAY_BUTTON;
  const hover = mouse && mouse.x > b.x && mouse.x < b.x + b.w && mouse.y > b.y && mouse.y < b.y + b.h;
  ctx.fillStyle = hover ? '#f06a3b' : C.accent;
  ctx.beginPath();
  ctx.roundRect(b.x, b.y, b.w, b.h, 16);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3;
  ctx.stroke();
  text('▶  PLAY', VIEW.w / 2, b.y + b.h / 2 + 1, 30, '#ffffff', 800, 'center');
  text('WASD / arrows — move    Shift — run    E — talk, light, board    Space / click — lantern pulse',
    VIEW.w / 2, 588, 17, C.paper, 700, 'center');
  text('M — valley map    J — journal    P — pause    N — mute    ·    An original valley, drawn and sounded in code',
    VIEW.w / 2, 620, 15.5, 'rgba(255,247,224,0.88)', 600, 'center');
}

export function drawVictory(state) {
  if (!state.done) return;
  const mins = Math.floor((state.stats.finishedAt - state.stats.startedAt) / 60);
  const secs = Math.floor((state.stats.finishedAt - state.stats.startedAt) % 60);
  const flies = state.fireflies.filter((f) => f.got).length;
  const spices = state.spices.filter((s) => s.got).length;
  panel(VIEW.w / 2 - 310, 56, 620, 118, 0.88);
  text('✦  THE TIDE IS LIT  ✦', VIEW.w / 2, 92, 37, '#ffd98a', 800, 'center');
  text('All three lanterns burn — the Sunken Bell rings, and the sea comes home.',
    VIEW.w / 2, 124, 15.5, C.paper, 600, 'center');
  text(`${mins}:${String(secs).padStart(2, '0')} crossing · ${(state.stats.distance / 1000).toFixed(1)} km · fireflies ${flies}/12 · spice ${spices}/8 · R — play again`,
    VIEW.w / 2, 150, 15, 'rgba(255,247,224,0.92)', 700, 'center');
}

export function drawHud(context, state, ui) {
  ctx = context;
  // Full screens stand alone: no quest card or minimap bleeding through
  // the title, map or journal.
  if (ui.title) { drawTitle(state, ui.mouse); return; }
  if (ui.map) { drawFullMap(state, ui.mouse); return; }
  if (ui.journal) { drawJournal(state); return; }
  drawQuestCard(state);
  drawCompass(state);
  drawMinimap(state);
  drawBottomBar(state);
  drawToast(state);
  drawDialog(state);
  if (ui.zoneBanner && ui.zoneBanner.t > 0) {
    const a = Math.min(1, ui.zoneBanner.t);
    ctx.save();
    ctx.globalAlpha = a;
    text(ui.zoneBanner.name.toUpperCase(), VIEW.w / 2, 128, 34, C.paper, 800, 'center');
    ctx.restore();
  }
  drawVictory(state);
  if (ui.paused) {
    ctx.fillStyle = 'rgba(24,30,44,0.55)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    text('PAUSED', VIEW.w / 2, VIEW.h / 2 - 30, 52, C.paper, 800, 'center');
    text('P or Esc to keep walking the valley', VIEW.w / 2, VIEW.h / 2 + 26, 19, 'rgba(255,247,224,0.9)', 600, 'center');
  }
}
