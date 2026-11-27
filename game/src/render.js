// Drawing only: the flight state and the current screen in, pixels out.
// A chase camera sits behind the Kestrel; the valley is projected as a grid
// of quads, far to near, over a sky with sun, clouds and mountain ridges.
// The panel at the bottom carries lit instruments: airspeed and altimeter
// dials, an artificial horizon, a compass tape, fuel and damage bars, and
// big digital readouts for altitude, speed and heading.

import { FIELD, PALETTE, PLANE } from './config.js';
import { AIRFIELD, HUT_STRIP, fieldPatch, groundHeight, isOnRunway, riverX } from './terrain.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const FOCAL = 640;
const CAM_BACK = 42;
const CAM_UP = 11;

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function compassLabel(deg) {
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(((deg % 360) + 360) % 360 / 45) % 8];
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, baseline) {
    const key = `${size}`;
    if (!fonts.has(key)) fonts.set(key, `bold ${size}px system-ui, sans-serif`);
    ctx.font = fonts.get(key);
    ctx.fillStyle = color;
    ctx.textAlign = align ?? 'left';
    ctx.textBaseline = baseline ?? 'alphabetic';
    ctx.fillText(value, x, y);
  }

  /** Project a world point into field coordinates; null when behind camera. */
  function project(cam, px, py, pz) {
    const dx = px - cam.x;
    const dy = py - cam.y;
    const dz = pz - cam.z;
    const fwd = dx * cam.fx + dz * cam.fz;
    if (fwd < 8) return null;
    const lat = dx * cam.rx + dz * cam.rz;
    const sx = FIELD.width / 2 + (lat / fwd) * FOCAL;
    const sy = FIELD.horizonY - ((dy - cam.pitchDrop) / fwd) * FOCAL;
    return { x: sx, y: sy, depth: fwd };
  }

  function skyAndMountains(flight, clouds) {
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.horizonY + 40);
    grad.addColorStop(0, PALETTE.skyTop);
    grad.addColorStop(0.55, PALETTE.skyMid);
    grad.addColorStop(1, PALETTE.skyLow);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.horizonY + 40);
    // Sun: fixed in the east, so it swings across the view as you turn.
    const sunAngle = (Math.PI / 2 - flight.heading + Math.PI * 2) % (Math.PI * 2);
    const sunX = FIELD.width / 2 + Math.tan(clamp(sunAngle - Math.PI, -1.2, 1.2)) * 700;
    if (sunAngle > 0.3 && sunAngle < Math.PI - 0.3) {
      ctx.fillStyle = PALETTE.sun;
      ctx.beginPath();
      ctx.arc(clamp(sunX, -60, FIELD.width + 60), 108, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,243,196,0.25)';
      ctx.beginPath();
      ctx.arc(clamp(sunX, -60, FIELD.width + 60), 108, 52, 0, Math.PI * 2);
      ctx.fill();
    }
    // Clouds, projected like everything else. One passing right overhead
    // would smear across the HUD bar, so clouds above it are not drawn.
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    for (const cloud of clouds) {
      const p = project({ x: flight.x, y: flight.y + CAM_UP, z: flight.z, fx: Math.sin(flight.heading), fz: Math.cos(flight.heading), rx: Math.cos(flight.heading), rz: -Math.sin(flight.heading), pitchDrop: 0 }, cloud.x, cloud.y, cloud.z);
      if (!p || p.y < 60) continue;
      const r = (cloud.scale / p.depth) * FOCAL;
      if (r < 2) continue;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r * 0.36, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Two mountain ridges on the horizon, parallaxed by heading.
    for (let layer = 0; layer < 2; layer += 1) {
      ctx.fillStyle = layer === 0 ? PALETTE.mountainFar : PALETTE.mountainNear;
      ctx.beginPath();
      ctx.moveTo(0, FIELD.horizonY + 6);
      const base = layer === 0 ? 46 : 26;
      const drift = flight.heading * (layer === 0 ? 260 : 420);
      for (let x = 0; x <= FIELD.width; x += 16) {
        const n = Math.sin((x + drift) * 0.008 + layer * 2.4) * 0.6 + Math.sin((x + drift) * 0.021 + layer) * 0.4;
        ctx.lineTo(x, FIELD.horizonY + 6 - base * (0.55 + 0.45 * n));
      }
      ctx.lineTo(FIELD.width, FIELD.horizonY + 6);
      ctx.closePath();
      ctx.fill();
    }
  }

  function terrainColor(x, z, y) {
    const rx = riverX(z);
    if (Math.abs(x - rx) < 15) return PALETTE.river;
    if (isOnRunway(x, z, AIRFIELD) || isOnRunway(x, z, HUT_STRIP)) {
      const strip = isOnRunway(x, z, AIRFIELD) ? AIRFIELD : HUT_STRIP;
      const dx = x - strip.x;
      const dz = z - strip.z;
      const across = dx * Math.cos(strip.heading) - dz * Math.sin(strip.heading);
      if (Math.abs(across) < 1.6) return PALETTE.runwayLine;
      return PALETTE.runway;
    }
    if (Math.abs(x + 40) < 8 && z > -600 && z < 3200) return PALETTE.road;
    const patch = fieldPatch(x, z);
    if (patch === -1) return y > 60 ? '#4a7a4e' : PALETTE.forest;
    if (patch === 0) return PALETTE.fieldA;
    if (patch === 1) return PALETTE.fieldB;
    if (patch === 2) return PALETTE.fieldC;
    if (patch === 3) return '#7fb069';
    return '#a8b45a';
  }

  function drawTerrain(flight) {
    const cam = {
      x: flight.x - Math.sin(flight.heading) * CAM_BACK,
      y: flight.y + CAM_UP,
      z: flight.z - Math.cos(flight.heading) * CAM_BACK,
      fx: Math.sin(flight.heading), fz: Math.cos(flight.heading),
      rx: Math.cos(flight.heading), rz: -Math.sin(flight.heading),
      pitchDrop: Math.sin(flight.pitch) * 90,
    };
    // Depth rows, close together near the camera, sparse far away — and
    // reaching far enough that the ground meets the sky at the horizon
    // instead of leaving a gap of bare background between them.
    const rows = [];
    let d = 10;
    while (d < 2000) {
      rows.push(d);
      d *= 1.22;
    }
    for (let r = rows.length - 1; r >= 0; r -= 1) {
      const d0 = rows[r];
      const d1 = r + 1 < rows.length ? rows[r + 1] : d0 * 1.3;
      const half = Math.min(900, 60 + d0 * 1.15);
      const cols = 16;
      for (let c = 0; c < cols; c += 1) {
        const l0 = -half + (2 * half * c) / cols;
        const l1 = -half + (2 * half * (c + 1)) / cols;
        const corners = [];
        let ok = true;
        for (const [lat, dep] of [[l0, d0], [l1, d0], [l1, d1], [l0, d1]]) {
          const wx = cam.x + cam.fx * dep + cam.rx * lat;
          const wz = cam.z + cam.fz * dep + cam.rz * lat;
          const wy = groundHeight(wx, wz);
          const p = project(cam, wx, wy, wz);
          if (!p) { ok = false; break; }
          corners.push(p);
        }
        if (!ok) continue;
        const midLat = (l0 + l1) / 2;
        const midDep = (d0 + d1) / 2;
        const mx = cam.x + cam.fx * midDep + cam.rx * midLat;
        const mz = cam.z + cam.fz * midDep + cam.rz * midLat;
        ctx.fillStyle = terrainColor(mx, mz, groundHeight(mx, mz));
        ctx.beginPath();
        ctx.moveTo(corners[0].x, corners[0].y);
        for (let i = 1; i < 4; i += 1) ctx.lineTo(corners[i].x, corners[i].y);
        ctx.closePath();
        ctx.fill();
      }
    }
    // The plane's shadow on the ground below it.
    const gy = groundHeight(flight.x, flight.z);
    const shadow = project(cam, flight.x, gy + 1, flight.z);
    if (shadow && flight.y - gy < 220) {
      const s = clamp((1 - (flight.y - gy) / 220) * 46, 4, 46);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.beginPath();
      ctx.ellipse(shadow.x, shadow.y, s, s * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawRings(flight, rings) {
    const cam = {
      x: flight.x - Math.sin(flight.heading) * CAM_BACK,
      y: flight.y + CAM_UP,
      z: flight.z - Math.cos(flight.heading) * CAM_BACK,
      fx: Math.sin(flight.heading), fz: Math.cos(flight.heading),
      rx: Math.cos(flight.heading), rz: -Math.sin(flight.heading),
      pitchDrop: Math.sin(flight.pitch) * 90,
    };
    const next = rings.find((ring) => !ring.done);
    for (const ring of rings) {
      const p = project(cam, ring.x, ring.y, ring.z);
      if (!p) continue;
      const r = (26 / p.depth) * FOCAL;
      if (r < 3 || r > 900) continue;
      const isNext = ring === next;
      ctx.lineWidth = clamp(r * 0.14, 2, 14);
      ctx.strokeStyle = ring.done ? 'rgba(126,224,129,0.85)' : isNext ? PALETTE.ring : 'rgba(255,201,60,0.45)';
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r, r, 0, 0, Math.PI * 2);
      ctx.stroke();
      if (isNext) {
        ctx.lineWidth = 2;
        ctx.strokeStyle = 'rgba(255,255,255,0.9)';
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, r * 0.82, r * 0.82, 0, 0, Math.PI * 2);
        ctx.stroke();
        text(`RING ${ring.index + 1}`, p.x, p.y - r - 12, 20, '#ffffff', 'center');
      }
    }
  }

  function drawPlane(flight, time) {
    const cx = FIELD.width / 2;
    const cy = 468 + Math.sin(flight.pitch) * 60;
    const bankDeg = -flight.bank * 0.6;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(bankDeg);
    // Wings (rear view): broad, slightly swept, with tip lights.
    ctx.fillStyle = '#e8b64c';
    ctx.beginPath();
    ctx.moveTo(-150, 6); ctx.lineTo(-34, -6); ctx.lineTo(-34, 14); ctx.lineTo(-150, 22); ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(150, 6); ctx.lineTo(34, -6); ctx.lineTo(34, 14); ctx.lineTo(150, 22); ctx.closePath();
    ctx.fill();
    // Fuselage: tail cone widening to the cowling, seen from behind.
    ctx.fillStyle = '#d94f3d';
    ctx.beginPath();
    ctx.moveTo(-26, -34); ctx.lineTo(26, -34); ctx.lineTo(34, 26); ctx.lineTo(-34, 26); ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f4ede0';
    ctx.fillRect(-26, -34, 52, 14);
    // Tailplane and fin.
    ctx.fillStyle = '#b83a2c';
    ctx.fillRect(-58, -30, 116, 10);
    ctx.beginPath();
    ctx.moveTo(-8, -34); ctx.lineTo(8, -34); ctx.lineTo(14, -78); ctx.lineTo(-14, -78); ctx.closePath();
    ctx.fill();
    // Canopy glint and rivet line.
    ctx.fillStyle = 'rgba(180,220,245,0.9)';
    ctx.beginPath();
    ctx.ellipse(0, -18, 13, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    // Navigation lights: red left, green right, white strobe blinking.
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath(); ctx.arc(-150, 12, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#2fd94f';
    ctx.beginPath(); ctx.arc(150, 12, 5, 0, Math.PI * 2); ctx.fill();
    if (Math.floor(time * 1.4) % 2 === 0) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, -78, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    // Prop wash shimmer ahead of the nose when the engine runs.
    if (flight.throttle > 0.05 && flight.speed > 10) {
      ctx.strokeStyle = `rgba(255,255,255,${0.10 + flight.throttle * 0.12})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 96, 26 + flight.throttle * 10, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function dial(x, y, r, label, value, max, unit) {
    ctx.fillStyle = PALETTE.gaugeFace;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i <= 10; i += 1) {
      const a = (-210 + i * 30) * (Math.PI / 180);
      const inner = i % 5 === 0 ? r - 12 : r - 7;
      ctx.strokeStyle = PALETTE.gaugeLit;
      ctx.lineWidth = i % 5 === 0 ? 2.5 : 1;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * inner, y + Math.sin(a) * inner);
      ctx.lineTo(x + Math.cos(a) * (r - 3), y + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    const frac = clamp(value / max, 0, 1);
    const na = (-210 + frac * 300) * (Math.PI / 180);
    ctx.strokeStyle = '#ff5d4d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(na) * (r - 10), y + Math.sin(na) * (r - 10));
    ctx.stroke();
    ctx.fillStyle = PALETTE.gaugeLit;
    ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); ctx.fill();
    text(label, x, y + r + 18, 13, PALETTE.muted, 'center');
    text(`${Math.round(value)}${unit}`, x, y + r + 34, 13, PALETTE.text, 'center');
  }

  function drawPanel(flight, mission, time) {
    const top = 556;
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, top, FIELD.width, FIELD.height - top);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, top, FIELD.width, 3);
    // Instruments, lit: airspeed left, altimeter next, horizon centre-left.
    dial(92, 630, 52, 'AIRSPEED', flight.speed, 200, ' kt');
    dial(232, 630, 52, 'ALTITUDE', Math.max(0, (flight.y - 4) * 3.2), 600, ' ft');
    const hx = 372;
    const hy = 630;
    ctx.fillStyle = PALETTE.gaugeFace;
    ctx.beginPath(); ctx.arc(hx, hy, 52, 0, Math.PI * 2); ctx.fill();
    ctx.save();
    ctx.beginPath(); ctx.arc(hx, hy, 52, 0, Math.PI * 2); ctx.clip();
    ctx.translate(hx, hy);
    ctx.rotate(-flight.bank * 0.6);
    ctx.translate(0, flight.pitch * 60);
    ctx.fillStyle = '#3f8fd2';
    ctx.fillRect(-60, -60, 120, 60);
    ctx.fillStyle = '#8a6a42';
    ctx.fillRect(-60, 0, 120, 60);
    ctx.restore();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(hx, hy, 52, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = PALETTE.gaugeLit;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - 34, hy); ctx.lineTo(hx - 8, hy); ctx.moveTo(hx + 8, hy); ctx.lineTo(hx + 34, hy); ctx.stroke();
    text('ATTITUDE', hx, hy + 70, 13, PALETTE.muted, 'center');
    // Digital readouts, big and central.
    const altFt = Math.max(0, Math.round((flight.y - 4) * 3.2));
    const hdg = Math.round(((flight.heading * 180) / Math.PI % 360 + 360) % 360);
    text(`ALT ${altFt} ft`, 560, 612, 30, PALETTE.text, 'center');
    text(`SPD ${Math.round(flight.speed)} kt`, 560, 650, 30, PALETTE.text, 'center');
    text(`HDG ${String(hdg).padStart(3, '0')} ${compassLabel(hdg)}`, 560, 688, 30, PALETTE.gaugeLit, 'center');
    // Compass tape across the top of the panel.
    for (let off = -3; off <= 3; off += 1) {
      const d = (hdg + off * 15 + 360) % 360;
      const x = 560 + off * 52;
      text(off === 0 ? `▼ ${String(d).padStart(3, '0')}` : String(d).padStart(3, '0'), x, 578, off === 0 ? 16 : 13, off === 0 ? PALETTE.gaugeLit : PALETTE.muted, 'center');
    }
    // Fuel and damage bars on the right, throttle lever beside them.
    const fx = 800;
    text('FUEL', fx, 592, 14, PALETTE.muted, 'left');
    ctx.fillStyle = '#0c141c';
    ctx.fillRect(fx, 600, 180, 16);
    ctx.fillStyle = flight.fuel < 20 ? PALETTE.warn : PALETTE.ok;
    ctx.fillRect(fx, 600, 180 * clamp(flight.fuel / 100, 0, 1), 16);
    text(`${Math.round(flight.fuel)}%`, fx + 190, 614, 14, PALETTE.text, 'left');
    text('AIRFRAME', fx, 636, 14, PALETTE.muted, 'left');
    ctx.fillStyle = '#0c141c';
    ctx.fillRect(fx, 644, 180, 16);
    ctx.fillStyle = flight.damage > 60 ? PALETTE.warn : PALETTE.ok;
    ctx.fillRect(fx, 644, 180 * clamp(1 - flight.damage / 100, 0, 1), 16);
    text(`${Math.max(0, Math.round(100 - flight.damage))}%`, fx + 190, 658, 14, PALETTE.text, 'left');
    text('THR', 1030, 592, 14, PALETTE.muted, 'left');
    ctx.fillStyle = '#0c141c';
    ctx.fillRect(1030, 600, 22, 84);
    ctx.fillStyle = PALETTE.gaugeLit;
    ctx.fillRect(1030, 600 + 84 * (1 - flight.throttle), 22, 84 * flight.throttle);
    text(`${Math.round(flight.throttle * 100)}%`, 1062, 640, 15, PALETTE.text, 'left');
    text(`V/S ${flight.verticalSpeed >= 0 ? '+' : ''}${Math.round(flight.verticalSpeed * 3.2 * 10) / 10} ft/s`, 1062, 668, 14, PALETTE.muted, 'left');
    // Warning lights.
    const stall = flight.airborne && flight.speed < PLANE.minFlySpeed + 6;
    const warnOn = Math.floor(time * 2.4) % 2 === 0;
    const lamps = [
      ['STALL', stall, PALETTE.warn],
      ['FUEL LOW', flight.fuel < 20, PALETTE.warn],
      ['DAMAGE', flight.damage > 60, PALETTE.warn],
    ];
    lamps.forEach(([label, on, color], i) => {
      ctx.fillStyle = on && warnOn ? color : '#2a3644';
      ctx.beginPath();
      ctx.arc(1220, 606 + i * 28, 7, 0, Math.PI * 2);
      ctx.fill();
      text(label, 1206, 611 + i * 28, 12, on ? color : PALETTE.muted, 'right');
    });
  }

  function drawHud(flight, mission) {
    // Top bar: mission, objective, score, clock.
    ctx.fillStyle = 'rgba(10,18,26,0.55)';
    ctx.fillRect(0, 0, FIELD.width, 46);
    text(`AURORA COURIER — ${mission.name}`, 18, 31, 20, PALETTE.text, 'left');
    text(mission.objective(flight), FIELD.width / 2, 31, 19, PALETTE.gaugeLit, 'center');
    text(`SCORE ${flight.score}   TIME ${Math.floor(flight.elapsed / 60)}:${String(Math.floor(flight.elapsed % 60)).padStart(2, '0')}`, FIELD.width - 18, 31, 19, PALETTE.text, 'right');
    if (flight.messageTimer > 0) {
      ctx.fillStyle = 'rgba(10,18,26,0.6)';
      const w = ctx.measureText(flight.message).width + 36;
      ctx.fillRect(FIELD.width / 2 - w / 2, 64, w, 40);
      text(flight.message, FIELD.width / 2, 91, 22, PALETTE.gaugeLit, 'center');
    }
    // Centre pipper and flight-path cue.
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(FIELD.width / 2, 300, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(FIELD.width / 2 - 22, 300); ctx.lineTo(FIELD.width / 2 - 8, 300);
    ctx.moveTo(FIELD.width / 2 + 8, 300); ctx.lineTo(FIELD.width / 2 + 22, 300);
    ctx.moveTo(FIELD.width / 2, 278); ctx.lineTo(FIELD.width / 2, 292);
    ctx.moveTo(FIELD.width / 2, 308); ctx.lineTo(FIELD.width / 2, 322);
    ctx.stroke();
  }

  function drawOverlayPanel(title, lines, prompt) {
    ctx.fillStyle = 'rgba(8,14,20,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 680;
    const height = 150 + lines.length * 34;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    ctx.fillStyle = 'rgba(29,39,51,0.96)';
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.text, 'center');
    lines.forEach((line, i) => {
      text(line, FIELD.width / 2, y + 112 + i * 34, 20, PALETTE.muted, 'center');
    });
    text(prompt, FIELD.width / 2, y + height - 30, 22, PALETTE.gaugeLit, 'center');
  }

  /** Paint one frame: sky, terrain, rings, plane, HUD, panel, then any overlay. */
  function draw(world, screen, best, time) {
    // world.flight is the flight object ({ state, step, ... }); the
    // renderer works on its state. Accept a bare state too, for tests.
    const flight = world.flight.state ?? world.flight;
    const { mission, rings, clouds } = world;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#0c141c';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    skyAndMountains(flight, clouds);
    drawTerrain(flight);
    drawRings(flight, rings);
    drawPlane(flight, time);
    drawHud(flight, mission);
    drawPanel(flight, mission, time);
    if (screen === SCREEN_TITLE) {
      drawOverlayPanel('AURORA COURIER', [
        'A bush pilot, a Kestrel, and a valley full of work.',
        '1 — RING RUN: 8 golden rings up the valley.',
        '2 — COURIER DELIVERY: rings to the hut strip, then land on it.',
        '3 — FREE FLIGHT: practise, then land on the home runway.',
        'Steer: A/D or arrows, or hold the mouse. Pitch: W/S.',
        `Throttle: Shift / Ctrl, or the mouse wheel. Best score: ${best}`,
      ], 'Press 1, 2 or 3 to pick a sortie — Space also flies Ring Run');
    } else if (screen === SCREEN_PAUSED) {
      drawOverlayPanel('PAUSED', ['The valley waits. Fuel does not burn while paused.'], 'Press P to keep flying');
    } else if (screen === SCREEN_OVER) {
      drawOverlayPanel(mission.verdict || 'SORTIE OVER', [mission.detail || '', `Best score: ${best}`], 'Press Space to fly again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
