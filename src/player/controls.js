// src/player/controls.js
// Keyboard input for the player car. No Three.js dependency.
//
// Usage:
//   const controls = createControls();
//   // each frame:
//   const lane = controls.consumeLaneChange(); // -1, 0, or +1 (one-shot)
//   if (controls.state.accelerate) { ... }
//   // on cleanup: controls.dispose();

const KEY_MAP = {
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  ArrowUp: 'accelerate',
  KeyW: 'accelerate',
  ArrowDown: 'brake',
  KeyS: 'brake',
  Space: 'nitro',
  ShiftLeft: 'nitro',
};

export function createControls(target = window) {
  const state = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    nitro: false,
  };

  // Lane changes are one-shot: one key press = one lane step.
  let pendingLaneChange = 0;
  let enabled = true;

  function onKeyDown(e) {
    const action = KEY_MAP[e.code];
    if (!action || !enabled) return;
    e.preventDefault();

    // Ignore key auto-repeat so holding a key doesn't skip lanes.
    if (e.repeat) return;

    state[action] = true;
    if (action === 'left') pendingLaneChange = -1;
    if (action === 'right') pendingLaneChange = 1;
  }

  function onKeyUp(e) {
    const action = KEY_MAP[e.code];
    if (!action) return;
    state[action] = false;
  }

  // Release everything if the tab loses focus (avoids "stuck" keys).
  function onBlur() {
    for (const key of Object.keys(state)) state[key] = false;
  }

  target.addEventListener('keydown', onKeyDown);
  target.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    state,

    /** Returns -1 (left), +1 (right) or 0, then clears it. */
    consumeLaneChange() {
      const change = pendingLaneChange;
      pendingLaneChange = 0;
      return change;
    },

    /** Disable input (e.g. pause / game over). */
    setEnabled(value) {
      enabled = value;
      if (!value) onBlur();
    },

    dispose() {
      target.removeEventListener('keydown', onKeyDown);
      target.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}