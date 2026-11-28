// Gobble Run — the entry point: the loop, the screens, the sounds, and the
// staged screenshot scenes. The world does the rules (world.js), the
// renderer does the drawing (render.js); this file only wires them together.

import { VIEW, STEP } from './config.js';
import { createWorld, EVENT_HIT, EVENT_PICKUP, EVENT_STAGE, EVENT_CAUGHT, EVENT_ESCAPED, EVENT_HIDE } from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { drawScene } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

const input = createInput();
input.attach(canvas);
const audio = createAudio();

const ui = {
  screen: 'title',
  time: 0,
  best: 0,
  muted: false,
  banner: '',
  bannerTimer: 0,
};

try {
  ui.best = Number(window.localStorage.getItem('gobble-run-best') ?? 0) || 0;
} catch {
  ui.best = 0;
}

let world = createWorld((Math.random() * 1e9) | 0);

/** A test and screenshot hook: the live state, readable from the console. */
window.__gobble = { ui, get world() { return world; }, get screen() { return ui.screen; } };

function setStatus(text) {
  if (statusEl) statusEl.textContent = text;
}

function startRun() {
  world = createWorld((Math.random() * 1e9) | 0);
  ui.screen = 'playing';
  ui.banner = world.stage.name;
  ui.bannerTimer = 2.5;
  audio.ensure();
  audio.gobble();
  audio.startMusic();
  setStatus('Running! Jump the fences, hide in the hay, outrun the farmer.');
}

function endRun(escaped) {
  ui.screen = escaped ? 'escaped' : 'caught';
  audio.stopMusic();
  if (escaped) audio.escaped();
  else audio.caught();
  if (world.score > ui.best) {
    ui.best = world.score;
    try {
      window.localStorage.setItem('gobble-run-best', String(ui.best));
    } catch {
      // Best score is a nicety; a blocked store must not break the game.
    }
  }
  setStatus(escaped ? `Escaped! Score ${world.score}.` : `Caught! Score ${world.score}. Press R to run again.`);
}

/** Play the sounds for one step's events. */
function handleEvents(events) {
  for (const event of events) {
    if (event.type === EVENT_HIT) {
      if (!event.shielded) audio.hit();
    } else if (event.type === EVENT_PICKUP) {
      if (event.kind === 'goldenCorn') audio.golden();
      else if (event.kind === 'corn') audio.pickup();
      else if (event.kind === 'pie') audio.tone(523, 784, 0.2, 'triangle', 0.1);
      else audio.tone(1046, 1046, 0.12, 'sine', 0.1);
    } else if (event.type === EVENT_STAGE) {
      ui.banner = event.stage;
      ui.bannerTimer = 2.5;
      audio.stageClear();
    } else if (event.type === EVENT_HIDE) {
      audio.tone(392, 523, 0.15, 'sine', 0.08);
    } else if (event.type === EVENT_CAUGHT) {
      endRun(false);
    } else if (event.type === EVENT_ESCAPED) {
      endRun(true);
    }
  }
}

function stepGame() {
  if (input.mutePressed) {
    ui.muted = audio.toggleMute();
  }
  if (ui.screen === 'title') {
    if (input.startPressed) startRun();
  } else if (ui.screen === 'playing') {
    if (input.pausePressed) {
      ui.screen = 'paused';
      audio.stopMusic();
      setStatus('Paused. Press P to keep running.');
    } else {
      const controls = {
        jump: input.jump,
        jumpPressed: input.jumpPressed,
        duck: input.duck,
        sprint: input.sprint,
        slow: input.slow,
      };
      const events = world.step(STEP, controls);
      handleEvents(events);
    }
  } else if (ui.screen === 'paused') {
    if (input.pausePressed) {
      ui.screen = 'playing';
      audio.startMusic();
      setStatus('Running!');
    }
  } else if (ui.screen === 'caught' || ui.screen === 'escaped') {
    if (input.restartPressed) startRun();
  }
  input.endStep();
}

// --- staged screenshot scenes: ?shot=title|play|caught|escaped&seed=N ---
const query = new URLSearchParams(window.location.search);
const shotName = query.get('shot');
if (shotName) {
  const seed = Number(query.get('seed') ?? 1) || 1;
  try {
    const staged = stageShot(shotName, seed);
    world = staged.world;
    ui.screen = staged.screen;
    if (staged.screen === 'caught') ui.time = world.time;
    if (staged.screen === 'escaped') ui.time = world.time;
    ui.time = world.time;
    drawScene(ctx, world, ui);
    setStatus(`Staged screenshot scene: ${shotName}.`);
    window.__gobble.shot = shotName;
  } catch (error) {
    document.body.innerHTML = `<pre style="color:#fff;font:16px monospace;padding:20px">shot failed: ${error.message}</pre>`;
    window.__gobble.shotError = String(error.message);
    throw error;
  }
} else {
  // --- the live game loop: fixed steps, rendered every animation frame ---
  let last = performance.now();
  let accumulator = 0;
  function frame(now) {
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    accumulator += dt;
    while (accumulator >= STEP) {
      stepGame();
      accumulator -= STEP;
    }
    ui.time += dt;
    if (ui.bannerTimer > 0) ui.bannerTimer -= dt;
    ctx.clearRect(0, 0, VIEW.width, VIEW.height);
    drawScene(ctx, world, ui);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
