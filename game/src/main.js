// Arusara: Keeper of the Tidal Lanterns — main loop.
// Fixed-step simulation (60 Hz) decoupled from rendering, a smooth
// follow camera that pulls back in vehicles, zone banners, and the
// glue between input, quest logic, rendering, HUD and procedural audio.
//
// Cross the valley three ways — on foot through Pinewood, by cart over
// the bridge to the windmill, by boat up the reed channel and down the
// river to Glass Lake — light three tidal lanterns, ring the Sunken Bell.

import { VIEW, ZOOM } from './config.js';
import { ZONES, dist } from './world.js';
import { createState, pulse, tryInteract, updateWorld } from './quests.js';
import { stepPlayer } from './player.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { renderWorld } from './render.js';
import { PLAY_BUTTON, drawHud } from './hud.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

let state = createState();
const ui = {
  title: true, map: false, journal: false, paused: false,
  mouse: { x: 640, y: 360 }, zoneBanner: null, zone: null,
};
const input = createInput(canvas);
const audio = createAudio();
const camera = { x: 520, y: 1830, zoom: 0.78 };

// Deterministic screenshot pose: ?shot=cover|map|marsh|bell&seed=1
const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
let frozen = false;
if (shotName) {
  const pose = applyShot(state, ui, shotName);
  if (pose) {
    camera.x = pose.x;
    camera.y = pose.y;
    camera.zoom = pose.zoom;
    frozen = true;
  }
}

function setStatus() {
  const p = state.player;
  statusEl.textContent =
    `stage=${state.stage} step=${state.step} mode=${p.mode} ` +
    `pos=${Math.round(p.x)},${Math.round(p.y)} ` +
    `lanterns=${Object.values(state.lanterns).filter(Boolean).length}/3 ` +
    `done=${state.done} title=${ui.title}`;
}

function showToast(text, seconds = 3.4) {
  state.toast = text;
  state.toastT = seconds;
}

function handleEvent(event) {
  if (!event) return;
  if (event.type === 'lantern') {
    audio.chime();
    showToast(event.text, 4.2);
  } else if (event.type === 'bell') {
    audio.bell();
    showToast(event.text, 5);
  } else if (event.type === 'quest') {
    audio.chime();
    showToast(event.text, 4.2);
  } else if (event.type === 'dialog') {
    audio.talk();
  } else if (event.text) {
    showToast(event.text, 3.2);
  }
}

function startGame() {
  ui.title = false;
  audio.unlock();
  state.stats.startedAt = state.time;
  showToast('Ibu Sari waits by the houses — walk north and press E to talk.', 4.5);
}

function update(dt) {
  ui.mouse = input.mouse;

  if (ui.title) {
    state.time += dt;
    camera.x = 560 + Math.sin(state.time * 0.11) * 190;
    camera.y = 1780 + Math.cos(state.time * 0.09) * 90;
    camera.zoom += (0.72 - camera.zoom) * dt * 2;
    const b = PLAY_BUTTON;
    const clickedPlay = input.mouse.clicked
      && input.mouse.x > b.x && input.mouse.x < b.x + b.w
      && input.mouse.y > b.y && input.mouse.y < b.y + b.h;
    if (clickedPlay || input.wasPressed('enter') || input.wasPressed(' ')) startGame();
    input.endFrame();
    return;
  }

  if (input.wasPressed('m') || input.wasPressed('tab')) {
    ui.map = !ui.map;
    ui.journal = false;
  }
  if (input.wasPressed('j')) {
    ui.journal = !ui.journal;
    ui.map = false;
  }
  if (input.wasPressed('p')) ui.paused = !ui.paused;
  if (input.wasPressed('escape')) {
    if (ui.map || ui.journal) { ui.map = false; ui.journal = false; }
    else ui.paused = !ui.paused;
  }
  if (input.wasPressed('n')) {
    showToast(audio.toggleMute() ? 'Sound off.' : 'Sound on.', 1.6);
  }
  if (input.wasPressed('r') && state.done) {
    state = createState();
    ui.zone = null;
    startGame();
  }

  if (!ui.paused && !ui.map && !ui.journal) {
    if (input.wasPressed('e')) {
      audio.unlock();
      handleEvent(tryInteract(state));
    }
    if (input.wasPressed(' ') || input.mouse.clicked) {
      audio.unlock();
      if (pulse(state)) audio.pulse();
    }
    stepPlayer(state, input.vector(), dt);
    updateWorld(state, dt);
    audio.update(state.player.mode, state.player.speed);

    // Zone banner when entering a named part of the valley.
    let nearest = null;
    let nearestD = 460;
    for (const zone of ZONES) {
      const d = dist(state.player.x, state.player.y, zone.x, zone.y);
      if (d < nearestD) { nearestD = d; nearest = zone; }
    }
    if (nearest && nearest.name !== ui.zone) {
      ui.zone = nearest.name;
      ui.zoneBanner = { name: nearest.name, t: 2.6 };
    }
    if (ui.zoneBanner) ui.zoneBanner.t -= dt;

    // Camera: smooth follow, look-ahead toward travel, pull back in
    // vehicles so the route and landmarks stay in frame.
    const p = state.player;
    const lookX = p.x + p.vx * 0.34 + (input.mouse.x - VIEW.w / 2) * 0.045;
    const lookY = p.y + p.vy * 0.34 + (input.mouse.y - VIEW.h / 2) * 0.045;
    const k = Math.min(1, dt * 3.6);
    camera.x += (lookX - camera.x) * k;
    camera.y += (lookY - camera.y) * k;
    const targetZoom = ZOOM[p.mode] ?? ZOOM.foot;
    camera.zoom += (targetZoom - camera.zoom) * Math.min(1, dt * 2.4);
  }
  input.endFrame();
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  const elapsed = Math.min(0.12, (now - last) / 1000);
  last = now;
  if (!frozen) {
    accumulator += elapsed;
    while (accumulator >= STEP) {
      update(STEP);
      accumulator -= STEP;
    }
  }
  renderWorld(ctx, state, camera);
  drawHud(ctx, state, ui);
  setStatus();
}

requestAnimationFrame(frame);

// Exposed for scripted playtests and debugging; not used by the game.
window.__arusara = { get state() { return state; }, ui, camera };
