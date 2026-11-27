// Keyboard and mouse input. Held keys steer; the mouse steers too — hold
// the left button and the stick follows the pointer — and the wheel sets the
// throttle. One-shot presses (start, pause, mission keys) queue as flags.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MISSION_1 = 4;
export const ACTION_MISSION_2 = 8;
export const ACTION_MISSION_3 = 16;

const LEFT = new Set(['ArrowLeft', 'KeyA']);
const RIGHT = new Set(['ArrowRight', 'KeyD']);
const PITCH_UP = new Set(['ArrowDown', 'KeyS']);
const PITCH_DOWN = new Set(['ArrowUp', 'KeyW']);
const THROTTLE_UP = new Set(['ShiftLeft', 'ShiftRight', 'Equal']);
const THROTTLE_DOWN = new Set(['ControlLeft', 'ControlRight', 'Minus']);
const CONFIRM = new Set(['Space', 'Enter']);
const PAUSE = new Set(['KeyP', 'Escape']);

export function createInput(canvas) {
  let left = false;
  let right = false;
  let pitchUp = false;
  let pitchDown = false;
  let throttleUp = false;
  let throttleDown = false;
  let actions = 0;
  let mouseSteer = false;
  let mouseX = 0;
  let mouseY = 0;

  window.addEventListener('keydown', (event) => {
    if (LEFT.has(event.code)) left = true;
    else if (RIGHT.has(event.code)) right = true;
    else if (PITCH_UP.has(event.code)) pitchUp = true;
    else if (PITCH_DOWN.has(event.code)) pitchDown = true;
    else if (THROTTLE_UP.has(event.code)) throttleUp = true;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = true;
    else if (CONFIRM.has(event.code)) {
      if (!event.repeat) actions |= ACTION_CONFIRM;
    } else if (PAUSE.has(event.code)) {
      if (!event.repeat) actions |= ACTION_PAUSE;
    } else if (event.code === 'Digit1') actions |= ACTION_MISSION_1;
    else if (event.code === 'Digit2') actions |= ACTION_MISSION_2;
    else if (event.code === 'Digit3') actions |= ACTION_MISSION_3;
    else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (LEFT.has(event.code)) left = false;
    else if (RIGHT.has(event.code)) right = false;
    else if (PITCH_UP.has(event.code)) pitchUp = false;
    else if (PITCH_DOWN.has(event.code)) pitchDown = false;
    else if (THROTTLE_UP.has(event.code)) throttleUp = false;
    else if (THROTTLE_DOWN.has(event.code)) throttleDown = false;
  });
  window.addEventListener('blur', () => {
    left = right = pitchUp = pitchDown = throttleUp = throttleDown = false;
    mouseSteer = false;
  });

  canvas.addEventListener('pointerdown', (event) => {
    mouseSteer = true;
    mouseX = event.clientX;
    mouseY = event.clientY;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointermove', (event) => {
    mouseX = event.clientX;
    mouseY = event.clientY;
  });
  window.addEventListener('pointerup', () => {
    mouseSteer = false;
  });
  canvas.addEventListener('wheel', (event) => {
    event.preventDefault();
    actions |= event.deltaY < 0 ? 32 : 64;
  }, { passive: false });

  return {
    /** Steering -1..1 (left/right) and pitch -1..1 (up positive) this frame. */
    controls() {
      let turn = (right ? 1 : 0) - (left ? 1 : 0);
      let pitch = (pitchUp ? 1 : 0) - (pitchDown ? 1 : 0);
      if (mouseSteer) {
        const rect = canvas.getBoundingClientRect();
        const nx = (mouseX - rect.left) / rect.width - 0.5;
        const ny = (mouseY - rect.top) / rect.height - 0.5;
        turn = Math.max(-1, Math.min(1, nx * 2.4));
        pitch = Math.max(-1, Math.min(1, -ny * 2.2));
      }
      let throttleDelta = (throttleUp ? 1 : 0) - (throttleDown ? 1 : 0);
      const taken = actions;
      actions = 0;
      if (taken & 32) throttleDelta += 0.35;
      if (taken & 64) throttleDelta -= 0.35;
      return { turn, pitch, throttleDelta, actions: taken };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
