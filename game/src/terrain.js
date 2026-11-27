// The valley: one deterministic heightfield, a river, a road, patchwork
// fields, pine forest belts and the home airfield. Nothing here draws;
// it answers "what is the ground here?" so flight and render agree.

import { smoothNoise } from './random.js';

/** Home airfield: the runway strip the plane starts on. */
export const AIRFIELD = { x: 0, z: 0, heading: 0, length: 420, width: 26 };

/** The mountain hut strip for the courier delivery (east, up the valley). */
export const HUT_STRIP = { x: 620, z: 1450, heading: 0.35, length: 260, width: 20 };

function ridge(x, z) {
  // Rolling hills that grow into mountains far from the valley floor.
  const d = Math.hypot(x * 0.55, z * 0.28 - 160);
  const base = smoothNoise(x * 0.004 + 7.3) * 26 + smoothNoise(z * 0.003 + 2.1) * 30;
  const hills = smoothNoise(x * 0.011 + z * 0.006) * 14;
  const mountain = Math.max(0, d - 700) * 0.22;
  return 4 + base + hills + mountain;
}

/** The river snakes down the valley, roughly parallel to the runway. */
export function riverX(z) {
  return -260 + Math.sin(z * 0.0016) * 120 + smoothNoise(z * 0.002 + 4.0) * 60;
}

export function groundHeight(x, z) {
  // Flatten the ground under both strips so landings read as landings.
  const flat = flattenNear(x, z, AIRFIELD) ?? flattenNear(x, z, HUT_STRIP);
  if (flat !== null) return flat;
  let h = ridge(x, z);
  // Carve the riverbed down to the water.
  const dx = x - riverX(z);
  const riverDip = Math.max(0, 1 - Math.abs(dx) / 34);
  h -= riverDip * riverDip * 9;
  return h;
}

function flattenNear(x, z, strip) {
  const dx = x - strip.x;
  const dz = z - strip.z;
  const along = dx * Math.sin(strip.heading) + dz * Math.cos(strip.heading);
  const across = dx * Math.cos(strip.heading) - dz * Math.sin(strip.heading);
  if (Math.abs(along) < strip.length / 2 + 60 && Math.abs(across) < strip.width / 2 + 46) {
    return 4;
  }
  return null;
}

export function isOnRunway(x, z, strip) {
  const dx = x - strip.x;
  const dz = z - strip.z;
  const along = dx * Math.sin(strip.heading) + dz * Math.cos(strip.heading);
  const across = dx * Math.cos(strip.heading) - dz * Math.sin(strip.heading);
  return Math.abs(along) < strip.length / 2 && Math.abs(across) < strip.width / 2;
}

/** Field patch id for the patchwork-quilt look; -1 means forest belt. */
export function fieldPatch(x, z) {
  if (Math.abs(x) > 780 || z < -500) return -1;
  const px = Math.floor(x / 150);
  const pz = Math.floor(z / 170);
  const n = ((px * 31 + pz * 17) % 5 + 5) % 5;
  if (n === 4) return -1;
  return n;
}

export function isForest(x, z) {
  return fieldPatch(x, z) === -1;
}

/** Ring course: a lazy S up the valley for Ring Run, a shortcut to the hut for Courier. */
export function buildRings(missionId, random) {
  const rings = [];
  if (missionId === 'rings') {
    const stops = [
      [40, 260, 55], [-190, 560, 70], [150, 900, 85], [-120, 1250, 95],
      [240, 1560, 80], [-60, 1900, 100], [180, 2250, 85], [0, 2600, 110],
    ];
    for (let i = 0; i < stops.length; i += 1) {
      rings.push({ x: stops[i][0], z: stops[i][1], y: stops[i][2], done: false, index: i });
    }
  } else if (missionId === 'courier') {
    const stops = [
      [60, 320, 60], [260, 700, 75], [480, 1080, 90], [620, 1450, 55],
    ];
    for (let i = 0; i < stops.length; i += 1) {
      rings.push({ x: stops[i][0], z: stops[i][1], y: stops[i][2], done: false, index: i });
    }
  }
  void random;
  return rings;
}

/** A few puffy clouds drifting over the valley, fixed per seed. */
export function buildClouds(random) {
  const clouds = [];
  for (let i = 0; i < 14; i += 1) {
    clouds.push({
      x: (random() - 0.5) * 3200,
      z: random() * 3200 - 300,
      y: 260 + random() * 160,
      scale: 60 + random() * 110,
    });
  }
  return clouds;
}
