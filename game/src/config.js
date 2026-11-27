// Aurora Courier — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720, horizonY: 330 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Flight model tuning. Speeds are knots-ish, altitudes feet, distances metres. */
export const PLANE = {
  cruiseSpeed: 118,
  maxSpeed: 185,
  minFlySpeed: 52,
  stallSpeed: 48,
  climbRate: 9.5,
  turnRate: 0.62,
  pitchRate: 0.5,
  throttleAccel: 26,
  drag: 0.12,
  fuelBurn: 0.055,
  fuelCapacity: 100,
  maxDamage: 100,
  groundHitDamage: 55,
  hardLandingDamage: 34,
};

export const MISSIONS = {
  rings: { id: 'rings', name: 'RING RUN', rings: 8, fuel: 100, parSeconds: 150 },
  courier: { id: 'courier', name: 'COURIER DELIVERY', rings: 4, fuel: 100, parSeconds: 240 },
  free: { id: 'free', name: 'FREE FLIGHT', rings: 0, fuel: 100, parSeconds: 0 },
};

export const RING = { radius: 26, score: 150, nearScore: 25 };

export const PALETTE = {
  skyTop: '#2e6db4',
  skyMid: '#7fb2e0',
  skyLow: '#cfe6f2',
  sun: '#fff3c4',
  cloud: '#ffffff',
  mountainFar: '#7d94b5',
  mountainNear: '#5d7a5e',
  fieldA: '#6fae4e',
  fieldB: '#86bd58',
  fieldC: '#c2b25a',
  forest: '#2f6b34',
  river: '#3f8fd2',
  road: '#8a7a5a',
  runway: '#3c4148',
  runwayLine: '#f5f2e6',
  ring: '#ffc93c',
  ringPost: '#e07840',
  panel: '#1d2733',
  panelEdge: '#3a4a5c',
  gaugeFace: '#101a24',
  gaugeLit: '#ffd76a',
  text: '#eef4f8',
  muted: '#9fb2c2',
  warn: '#ff5d4d',
  ok: '#7ee081',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'aurora-courier.best';
