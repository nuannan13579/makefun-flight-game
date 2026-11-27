// Boot and the one loop: input is read every frame, the flight advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over. Pick a sortie on
// the title screen (1 Ring Run, 2 Courier Delivery, 3 Free Flight).
//
// ?seed=N fixes the valley. ?shot=cover|rings|landing|title (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { buildClouds, buildRings } from './terrain.js';
import { EVENT_CRASHED, EVENT_DELIVERED, EVENT_LANDED, EVENT_RING, createFlight } from './flight.js';
import { createMission } from './missions.js';
import { ACTION_CONFIRM, ACTION_MISSION_1, ACTION_MISSION_2, ACTION_MISSION_3, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const clouds = buildClouds(random);
const audio = createAudio();
const renderer = createRenderer(canvas);

let mission = createMission('rings');
let rings = buildRings('rings', random);
const flight = createFlight();
const world = { flight, mission, rings, clouds };

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, 0, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let missionId = 'rings';

  function announce(message) {
    status.textContent = message;
  }

  function startMission(id) {
    missionId = id;
    mission = createMission(id);
    rings = buildRings(id, createRandom(seed + id.length));
    flight.reset();
    world.mission = mission;
    world.rings = rings;
    world.flight = flight;
    screen = SCREEN_PLAY;
    audio.unlock();
    audio.click();
    announce(`Flying ${mission.name}. ${mission.briefing()}`);
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (flight.state.score > best) {
      best = flight.state.score;
      saveBest(best);
    }
    announce(`${mission.verdict}. Score ${flight.state.score}. Best ${best}.`);
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const controls = input.controls();
    const actions = controls.actions;
    if (actions & ACTION_PAUSE) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    const events = flight.step(STEP, controls, rings, mission);
    if (events & EVENT_RING) audio.ring();
    if (events & EVENT_LANDED) audio.land();
    if (events & EVENT_CRASHED) audio.crash();
    if (events & EVENT_DELIVERED) audio.ring();
    audio.update(flight.state.throttle, flight.state.speed);
    if (mission.update(flight.state, events)) endGame();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // On the play screen the step's controls() owns the action flags, so the
    // frame must not take them first or Pause would be swallowed.
    const actions = screen === SCREEN_PLAY ? 0 : input.takeActions();
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_MISSION_1) startMission('rings');
      else if (actions & ACTION_MISSION_2) startMission('courier');
      else if (actions & ACTION_MISSION_3) startMission('free');
      else if (actions & ACTION_CONFIRM) startMission('rings');
    } else if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) startMission(missionId);
    } else if (screen === SCREEN_PAUSED) {
      if (actions & (ACTION_PAUSE | ACTION_CONFIRM)) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, now / 1000);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });
  canvas.addEventListener('pointerdown', () => audio.unlock());

  announce('Aurora Courier. Press 1, 2 or 3 to pick a sortie.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
