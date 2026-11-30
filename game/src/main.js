// Skywright boot and the one loop: input is read every frame, the world advances
// in fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. Two screens: title and play. The quake and the
// clear button are wired here so the input module stays free of game rules.
//
// ?seed=N fixes the ambient decoration. ?shot=cover|collapse|flight|win (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot.
import { STEP, WORLD } from './config.js';
import { createWorld, removeBody, beginStep, endStep } from './world.js';
import { createInput } from './input.js';
import { createRenderer, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createAudio } from './audio.js';
import { stepPhysics } from './physics.js';
import { stepParticles } from './particles.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const debug = params.has('debug');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
if (debug) window.__world = world;
const renderer = createRenderer(canvas);
const audio = createAudio();
let soundOn = true;

function announce(message) {
  status.textContent = message;
}

/** One fixed step of everything: forces, then physics, then impacts and rules. */
function advance(dt, input) {
  const extra = beginStep(world, dt, audio);
  const events = stepPhysics(world, dt, input ? input.grab : null, extra);
  endStep(world, dt, events, audio);
  stepParticles(world.particles, dt);
}

function runShot(name) {
  const scene = stageShot(name, world, (dt) => {
    const extra = beginStep(world, dt, null);
    const events = stepPhysics(world, dt, null, extra);
    endStep(world, dt, events, null);
    stepParticles(world.particles, dt);
  });
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, { tool: scene.tool || 'wood', mouse: { x: -100, y: -100, down: false }, ghostAngle: 0, grab: null, ropeFirst: null }, soundOn);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, world, {
    isPlaying: () => screen === SCREEN_PLAY,
    onSelect: (id) => {
      audio.unlock();
      audio.click();
      announce(`${id} selected.`);
    },
    onPlace: () => {
      audio.unlock();
      audio.click();
    },
    onClear: () => {
      for (const b of [...world.bodies]) {
        if (b.tool !== 'target') removeBody(world, b);
      }
      world.joints = [];
      world.ponds = [];
      world.score = 0;
      world.partsPlaced = 0;
      world.starDone = false;
      world.quakeDone = false;
      announce('Cleared. Build something new.');
    },
    onToggleSound: () => {
      soundOn = !soundOn;
      audio.enabled = soundOn;
      announce(soundOn ? 'Sound on.' : 'Sound muted.');
    },
    onConfirm: () => {
      if (screen === SCREEN_TITLE) {
        screen = SCREEN_PLAY;
        audio.unlock();
        announce('Playing. Build a tower, knock the targets, touch the star.');
      }
    },
  });
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();
  let fpsAvg = 1 / 60;

  canvas.addEventListener('pointerdown', () => {
    audio.unlock();
    if (screen === SCREEN_TITLE) {
      screen = SCREEN_PLAY;
      announce('Playing. Build a tower, knock the targets, touch the star.');
    }
  });

  function frame(now) {
    requestAnimationFrame(frame);
    // Frame-rate readout for the HUD: an exponential average of the real
    // frame time, so the number a player sees is the game they are in.
    const frameDt = Math.min(0.25, Math.max(0.001, (now - last) / 1000));
    fpsAvg = fpsAvg * 0.9 + frameDt * 0.1;
    world.fps = Math.max(1, Math.round(1 / fpsAvg));
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP && screen === SCREEN_PLAY) {
      advance(STEP, input);
      accumulator -= STEP;
    }
    if (screen === SCREEN_TITLE) {
      // The title screen stays alive behind the overlay: clouds drift, the
      // star pulses, and a demo tower settles.
      world.time += STEP;
      for (const c of world.ambient.clouds) {
        c.x += c.v * STEP;
        if (c.x > WORLD.width + 140) c.x = -140;
      }
      accumulator = 0;
    }
    renderer.draw(world, screen, input, soundOn);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) accumulator = 0;
  });

  announce('Skywright. Click to start building.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
