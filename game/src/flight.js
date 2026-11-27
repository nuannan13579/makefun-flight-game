// The flight model and the plane's state, with no drawing and no browser
// in it: throttle, speed, pitch, bank, heading, altitude, fuel, damage.
// step() advances one fixed step and returns what happened as bit flags.

import { PLANE } from './config.js';
import { AIRFIELD, HUT_STRIP, groundHeight, isOnRunway } from './terrain.js';

export const EVENT_RING = 1;
export const EVENT_LANDED = 2;
export const EVENT_CRASHED = 4;
export const EVENT_FUEL_EMPTY = 8;
export const EVENT_DELIVERED = 16;

const DEG = Math.PI / 180;

export function createFlight() {
  const state = {
    x: AIRFIELD.x,
    z: AIRFIELD.z - 120,
    y: 6,
    heading: 0,
    pitch: 0,
    bank: 0,
    speed: 0,
    throttle: 0,
    verticalSpeed: 0,
    fuel: PLANE.fuelCapacity,
    damage: 0,
    score: 0,
    ringsDone: 0,
    landed: false,
    crashed: false,
    delivered: false,
    airborne: false,
    elapsed: 0,
    message: '',
    messageTimer: 0,
  };

  function reset() {
    state.x = AIRFIELD.x;
    state.z = AIRFIELD.z - 120;
    state.y = 6;
    state.heading = 0;
    state.pitch = 0;
    state.bank = 0;
    state.speed = 0;
    state.throttle = 0;
    state.verticalSpeed = 0;
    state.fuel = PLANE.fuelCapacity;
    state.damage = 0;
    state.score = 0;
    state.ringsDone = 0;
    state.landed = false;
    state.crashed = false;
    state.delivered = false;
    state.airborne = false;
    state.elapsed = 0;
    state.message = '';
    state.messageTimer = 0;
  }

  function say(text, seconds) {
    state.message = text;
    state.messageTimer = seconds;
  }

  /**
   * One fixed step. controls: { turn -1..1, pitch -1..1 (up positive),
   * throttleDelta -1..1 }. rings: the mission's ring list to test against.
   * mission: the active mission (id + ring count) for landing verdicts.
   */
  function step(dt, controls, rings, mission) {
    const missionId = mission ? mission.id : 'rings';
    const missionRings = mission ? mission.rings : rings.length;
    let events = 0;
    if (state.crashed || state.landed) return events;
    state.elapsed += dt;
    if (state.messageTimer > 0) state.messageTimer -= dt;

    // Throttle: hold to spool up, ease off to spool down; fuel burns with it.
    state.throttle = Math.min(1, Math.max(0, state.throttle + controls.throttleDelta * 0.55 * dt));
    if (state.fuel > 0) {
      state.fuel = Math.max(0, state.fuel - PLANE.fuelBurn * (0.25 + state.throttle) * dt * 10);
    }
    const thrust = state.fuel > 0 ? state.throttle : 0;
    if (state.fuel <= 0 && state.throttle > 0) {
      events |= EVENT_FUEL_EMPTY;
      say('FUEL EMPTY — glide her down!', 3);
    }

    // Speed chases the throttle setting with a spool-up lag; drag caps it.
    const targetSpeed = thrust * PLANE.maxSpeed;
    state.speed += (targetSpeed - state.speed) * Math.min(1, dt * 0.45);
    state.speed = Math.max(0, state.speed);

    // Bank into the turn; heading follows the bank. Pitch answers the stick.
    const targetBank = controls.turn * 0.85;
    state.bank += (targetBank - state.bank) * Math.min(1, dt * 3.2);
    state.heading += state.bank * PLANE.turnRate * (state.speed / PLANE.cruiseSpeed) * dt;
    const targetPitch = controls.pitch * 0.32;
    state.pitch += (targetPitch - state.pitch) * Math.min(1, dt * 2.6);

    // Lift: above flying speed the nose attitude becomes climb or descent.
    const flying = state.speed > PLANE.minFlySpeed;
    let climb = 0;
    if (flying) {
      climb = Math.sin(state.pitch) * PLANE.climbRate * (state.speed / PLANE.cruiseSpeed) * 10;
      climb += (state.throttle - 0.55) * 1.6;
    } else if (state.y > 6) {
      climb = -6; // Settling back onto the ground without lift.
    }
    const prevY = state.y;
    state.y = Math.max(4, state.y + climb * dt);
    state.verticalSpeed = (state.y - prevY) / dt;
    state.airborne = state.y > 8;

    // Move over the ground along the heading.
    const fx = Math.sin(state.heading);
    const fz = Math.cos(state.heading);
    state.x += fx * state.speed * 0.514 * dt;
    state.z += fz * state.speed * 0.514 * dt;

    // Rings: fly through the next ring's hoop to bank points.
    const next = rings.find((ring) => !ring.done);
    if (next) {
      const dx = state.x - next.x;
      const dz = state.z - next.z;
      const dy = state.y - next.y;
      const dist = Math.hypot(dx, dz, dy);
      if (dist < 30) {
        next.done = true;
        state.ringsDone += 1;
        const bonus = Math.max(50, Math.round(150 - state.elapsed * 0.2));
        state.score += bonus;
        events |= EVENT_RING;
        say(`RING ${state.ringsDone} — +${bonus}`, 2.5);
      } else if (dist < 90 && state.elapsed % 1 < dt * 2) {
        state.score += 0; // Near-miss line of sight only; no points for almost.
      }
    }

    // Ground contact: rolling on a strip is just rolling — no damage.
    // A gentle touchdown on a strip while airborne is a landing; hitting
    // terrain at speed, or dropping hard, is a crash or a hard hit.
    const ground = groundHeight(state.x, state.z);
    if (state.y <= ground + 2) {
      const onStrip = isOnRunway(state.x, state.z, AIRFIELD) || isOnRunway(state.x, state.z, HUT_STRIP);
      if (onStrip && !state.airborne) {
        state.y = ground + 2;
        state.speed *= Math.max(0, 1 - dt * 0.12);
      } else if (onStrip && state.airborne) {
        const gentle = state.speed < 95 && Math.abs(state.verticalSpeed) < 9 && Math.abs(state.bank) < 0.3;
        if (gentle) {
          state.y = ground + 2;
          state.landed = true;
          events |= EVENT_LANDED;
          const isHut = isOnRunway(state.x, state.z, HUT_STRIP);
          if (missionId === 'courier' && isHut && state.ringsDone >= missionRings) {
            state.delivered = true;
            events |= EVENT_DELIVERED;
            state.score += 500;
            say('PARCEL DELIVERED — +500', 4);
          } else if (missionId === 'courier' && isHut) {
            say('Hut strip — but the parcel route is not flown yet', 3);
          } else {
            state.score += 200;
            say('TOUCHDOWN — nice landing! +200', 4);
          }
        } else {
          state.damage += PLANE.hardLandingDamage;
          state.y = ground + 2;
          if (state.damage >= PLANE.maxDamage) {
            state.crashed = true;
            events |= EVENT_CRASHED;
          } else {
            state.speed *= 0.4;
            say('HARD HIT — airframe damaged!', 2.5);
          }
        }
      } else if (state.airborne && (state.speed > 30 || Math.abs(state.verticalSpeed) > 12)) {
        state.damage += state.speed > 110 ? PLANE.groundHitDamage : PLANE.hardLandingDamage;
        state.y = ground + 2;
        if (state.damage >= PLANE.maxDamage || state.speed > 110) {
          state.crashed = true;
          events |= EVENT_CRASHED;
        } else {
          state.speed *= 0.4;
          say('HARD HIT — airframe damaged!', 2.5);
        }
      } else {
        state.y = ground + 2;
        state.speed *= Math.max(0, 1 - dt * 1.5);
      }
    }

    // Out of the valley or out of fuel with no speed left: the sortie ends.
    if (state.fuel <= 0 && state.speed < 12 && state.y <= ground + 3 && !state.landed) {
      state.crashed = true;
      events |= EVENT_CRASHED;
      say('Out of fuel on the ground.', 3);
    }
    return events;
  }

  reset();
  return { state, reset, step, say };
}

export { DEG };
