const KEY_MAP = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'accelerate',
  ArrowDown: 'brake',
  KeyA: 'left',
  KeyD: 'right',
  KeyW: 'accelerate',
  KeyS: 'brake',
  Space: 'hand',
  ShiftLeft: 'nitro',
  ShiftRight: 'nitro',
  ControlLeft: 'nitro',
  ControlRight: 'nitro',
};

export function createControls(target = window, shortcut = () => false) {
  const state = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    hand: false,
    nitro: false,
  };
  const held = new Set();
  let enabled = true;
  function releaseAll() {
    held.clear();
    for (const key in state) state[key] = false;
  }
  function down(e) {
    if (e.target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName)) return;
    const action = KEY_MAP[e.code];
    if (!action) {
      if (
        !e.repeat &&
        (e.code === 'Escape' || !e.ctrlKey) &&
        !e.altKey &&
        !e.metaKey &&
        shortcut(e.code)
      )
        e.preventDefault();
      return;
    }
    if (!enabled) return;
    e.preventDefault();
    if (e.repeat) return;
    held.add(e.code);
    state[action] = true;
  }
  function up(e) {
    held.delete(e.code);
    const action = KEY_MAP[e.code];
    if (action) state[action] = [...held].some((code) => KEY_MAP[code] === action);
  }
  target.addEventListener('keydown', down);
  target.addEventListener('keyup', up);
  window.addEventListener('blur', releaseAll);
  return {
    state,
    releaseAll,
    getSteerAxis: () => Number(state.right) - Number(state.left),
    setEnabled(value) {
      enabled = !!value;
      if (!enabled) releaseAll();
    },
    dispose() {
      releaseAll();
      target.removeEventListener('keydown', down);
      target.removeEventListener('keyup', up);
      window.removeEventListener('blur', releaseAll);
    },
  };
}
