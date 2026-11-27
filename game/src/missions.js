// Missions: three sorties with different goals, each with its own briefing,
// win condition and score. The flight model reports events; this file turns
// them into mission progress and the end-of-sortie verdict.

import { MISSIONS } from './config.js';
import { EVENT_CRASHED, EVENT_DELIVERED, EVENT_LANDED } from './flight.js';

export function createMission(missionId) {
  const def = MISSIONS[missionId] ?? MISSIONS.rings;
  const mission = {
    id: def.id,
    name: def.name,
    rings: def.rings,
    parSeconds: def.parSeconds,
    status: 'flying',
    verdict: '',
    detail: '',
  };

  function briefing() {
    if (def.id === 'rings') {
      return 'Fly the golden rings in order — 8 hoops up the valley. Smooth throttle, gentle banks, and mind the fuel.';
    }
    if (def.id === 'courier') {
      return 'Parcel run: thread the 4 rings to the mountain hut strip, then land on it gently. A hard touchdown wrecks the parcel.';
    }
    return 'Free flight over the valley. Practise turns, try a landing on the home runway, and bring her back in one piece.';
  }

  function objective(flight) {
    if (def.id === 'rings') return `Rings ${flight.ringsDone}/${def.rings}`;
    if (def.id === 'courier') {
      return flight.ringsDone < def.rings
        ? `Rings ${flight.ringsDone}/${def.rings} — then land at the hut`
        : 'Route flown — land on the hut strip';
    }
    return flight.airborne ? 'Free flight — enjoy the valley' : 'On the ground — throttle up to fly';
  }

  /** Fold one frame's flight events into the mission; returns true when it ends. */
  function update(flight, events) {
    if (mission.status !== 'flying') return true;
    if (events & EVENT_CRASHED) {
      mission.status = 'crashed';
      mission.verdict = 'SORTIE LOST';
      mission.detail = `The Kestrel is down after ${Math.round(flight.elapsed)}s. Score ${flight.score}.`;
      return true;
    }
    if (events & EVENT_DELIVERED) {
      mission.status = 'done';
      mission.verdict = 'DELIVERY COMPLETE';
      const timeBonus = Math.max(0, Math.round((def.parSeconds - flight.elapsed) * 2));
      flight.score += timeBonus;
      mission.detail = `Parcel safe at the hut in ${Math.round(flight.elapsed)}s. Time bonus +${timeBonus}. Score ${flight.score}.`;
      return true;
    }
    if (def.id === 'rings' && flight.ringsDone >= def.rings) {
      mission.status = 'done';
      mission.verdict = 'RING RUN COMPLETE';
      const timeBonus = Math.max(0, Math.round((def.parSeconds - flight.elapsed) * 3));
      flight.score += timeBonus;
      mission.detail = `All ${def.rings} rings in ${Math.round(flight.elapsed)}s. Time bonus +${timeBonus}. Score ${flight.score}.`;
      return true;
    }
    if (events & EVENT_LANDED) {
      mission.status = 'done';
      mission.verdict = 'LANDED SAFELY';
      mission.detail = `Wheels down after ${Math.round(flight.elapsed)}s. Score ${flight.score}.`;
      return true;
    }
    if (flight.fuel <= 0 && !flight.airborne && flight.speed < 5) {
      mission.status = 'done';
      mission.verdict = 'OUT OF FUEL';
      mission.detail = `She rolled to a stop with ${flight.score} points.`;
      return true;
    }
    return false;
  }

  return { ...mission, briefing, objective, update, def };
}

export { MISSIONS };
