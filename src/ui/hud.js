import { GAME_CONFIG as C } from '../config.js';
import { formatNumber } from '../core/utils.js';

export function createHUD() {
  const root = document.createElement('div');
  root.id = 'hud';
  root.className = 'screen hidden';
  root.innerHTML = `
    <div class="hud-panel hud-left">
      <div class="row"><span class="k">SCORE:</span><span class="v gold" id="hud-score">0</span></div>
      <div class="row"><span class="k">DISTANCE:</span><span class="v" id="hud-distance">0 m</span></div>
    </div>
    <div class="hud-panel hud-right">
      <div class="row"><span class="k">HIGH SCORE:</span><span class="v gold" id="hud-high">0</span></div>
      <div class="row"><span class="k">SPEED:</span><span class="v" id="hud-speed">0 km/h</span></div>
    </div>
    <div class="hud-nitro">
      <svg class="lane-icon" viewBox="0 0 40 40" aria-hidden="true">
        <path d="M13 4 L3 36 M27 4 L37 36 M20 6 V12 M20 17 V24 M20 29 V35" />
        <rect x="16" y="22" width="8" height="12" rx="2" class="dot" />
      </svg>
      <div class="nitro-bar">
        <div class="nitro-fill" id="hud-nitro"></div>
        <span class="nitro-label">NITRO [SPACE]</span>
      </div>
    </div>`;
  document.getElementById('app').appendChild(root);

  const q = (id) => root.querySelector(id);
  const score = q('#hud-score'), distance = q('#hud-distance'), high = q('#hud-high'),
    speed = q('#hud-speed'), nitro = q('#hud-nitro');

  return {
    root,
    updateHUD(state) {
      score.textContent = formatNumber(state.score);
      distance.textContent = `${formatNumber(state.distance)} m`;
      high.textContent = formatNumber(Math.max(state.highScore, state.score));
      speed.textContent = `${Math.round(state.currentSpeed * 3.6)} km/h`;
      nitro.style.width = `${(state.nitro / C.NITRO_MAX) * 100}%`;
      root.classList.toggle('nitro-on', state.isNitroActive);
    },
  };
}
