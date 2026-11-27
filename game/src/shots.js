// The screenshot scenes behind ?shot=cover|rings|landing|title. Each one
// flies the real rules forward from the runway with a simple autopilot —
// throttle up, lift off, steer toward the next ring or the runway — so the
// frame is what a real sortie looks like, and the same seed always gives
// the same frame.

import { STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const COVER_SECONDS = 34;
const RINGS_SECONDS = 52;

/** Steer toward the next ring (or straight ahead) and hold climb attitude. */
function autopilot(state, rings) {
  const next = rings.find((ring) => !ring.done);
  let wantHeading = state.heading;
  if (next) {
    wantHeading = Math.atan2(next.x - state.x, next.z - state.z);
  }
  let turn = wantHeading - state.heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  turn = Math.max(-1, Math.min(1, turn * 2.2));
  const wantAlt = next ? next.y : 60;
  const pitch = Math.max(-0.7, Math.min(0.8, (wantAlt - state.y) * 0.03));
  return { turn, pitch, throttleDelta: state.throttle < 0.78 ? 1 : 0 };
}

function flyFor(flight, rings, seconds) {
  const state = flight.state;
  for (let i = 0; i < seconds / STEP; i += 1) {
    const controls = autopilot(state, rings);
    const events = flight.step(STEP, controls, rings, { id: 'rings', rings: 8 });
    if (events & 4) break; // Crashed: stop where she fell.
    if (events & 2) break; // Landed: hold the touchdown frame.
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * cover: mid ring-run, rings ahead, valley below. rings: deeper into the
 * course, low over the river. landing: on final approach to the runway.
 * title: on the runway, engine idling. Anything else is the title scene.
 */
export function stageShot(name, world) {
  const { flight, rings } = world;
  flight.reset();
  for (const ring of rings) ring.done = false;
  if (name === 'rings') {
    flyFor(flight, rings, RINGS_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'landing') {
    // Place the Kestrel on final approach, on the runway centreline with
    // the strip ahead, then fly the last seconds down to the touchdown.
    flight.reset();
    for (const ring of rings) ring.done = false;
    const s = flight.state;
    s.x = 0;
    s.z = -300;
    s.y = 40;
    s.heading = 0;
    s.speed = 80;
    s.throttle = 0.35;
    s.fuel = 62;
    for (let i = 0; i < 8 / STEP; i += 1) {
      const turn = Math.max(-1, Math.min(1, (0 - s.x) * 0.01 - s.heading * 1.2));
      const events = flight.step(STEP, { turn, pitch: -0.25, throttleDelta: -0.3 }, rings, { id: 'rings', rings: 8 });
      if (events & 2) break; // Wheels down: hold the touchdown frame.
      if (events & 4) break;
    }
    // Keep the play screen for the shot: the touchdown itself, runway
    // under the wheels, rather than the end-of-sortie panel over it.
    return { screen: SCREEN_PLAY };
  }
  if (name === 'cover') {
    flyFor(flight, rings, COVER_SECONDS);
    return { screen: SCREEN_PLAY };
  }
  return { screen: SCREEN_TITLE };
}
