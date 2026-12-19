import { formatNumber } from '../core/utils.js';
import { loadHighScore } from '../core/storage.js';

export function createMenu(handlers = {}) {
  const app = document.getElementById('app');

  const make = (id, html) => {
    const el = document.createElement('div');
    el.id = id;
    el.className = 'screen overlay hidden';
    el.innerHTML = html;
    app.appendChild(el);
    return el;
  };

  const menuEl = make('menu-screen', `
    <h1>NEED FOR SPEED <span>3D</span></h1>
    <p id="menu-best" class="best"></p>
    <button id="btn-play">PLAY</button>
    <p class="hint">← → / A D : steer &nbsp;|&nbsp; ↑ ↓ / W S : gas / brake<br>
    Space : nitro &nbsp;|&nbsp; C : camera &nbsp;|&nbsp; Esc : pause</p>`);
  const pauseEl = make('pause-screen', `
    <h2>PAUSED</h2>
    <button id="btn-resume">RESUME</button>
    <button id="btn-restart-pause" class="secondary">RESTART</button>`);
  const overEl = make('gameover-screen', `
    <h2>GAME OVER</h2>
    <p id="over-record" class="record"></p>
    <div class="stats">
      <div><span class="k">SCORE</span><b id="over-score">0</b></div>
      <div><span class="k">COINS</span><b id="over-coins">0</b></div>
      <div><span class="k">DISTANCE</span><b id="over-dist">0</b></div>
      <div><span class="k">HIGH SCORE</span><b id="over-best">0</b></div>
    </div>
    <button id="btn-restart">PLAY AGAIN</button>`);

  const bind = (el, id, fn) => {
    el.querySelector(id).addEventListener('click', (e) => { e.currentTarget.blur(); fn?.(); });
  };
  bind(menuEl, '#btn-play', handlers.onPlayClick);
  bind(pauseEl, '#btn-resume', handlers.onResumeClick);
  bind(pauseEl, '#btn-restart-pause', handlers.onRestartClick);
  bind(overEl, '#btn-restart', handlers.onRestartClick);

  const screens = { MENU: menuEl, PAUSE: pauseEl, GAMEOVER: overEl };

  return {
    showScreen(name, stats) {
      document.getElementById('hud')?.classList.toggle('hidden', !['HUD', 'PAUSE'].includes(name));
      Object.entries(screens).forEach(([key, el]) => el.classList.toggle('hidden', key !== name));

      if (name === 'MENU') {
        const best = loadHighScore();
        menuEl.querySelector('#menu-best').textContent = best ? `HIGH SCORE: ${formatNumber(best)}` : '';
      }
      if (name === 'GAMEOVER' && stats) {
        overEl.querySelector('#over-score').textContent = formatNumber(stats.score);
        overEl.querySelector('#over-coins').textContent = stats.coins;
        overEl.querySelector('#over-dist').textContent = `${formatNumber(stats.distance)} m`;
        overEl.querySelector('#over-best').textContent = formatNumber(stats.highScore);
        overEl.querySelector('#over-record').textContent = stats.isNewRecord ? '★ NEW RECORD ★' : '';
      }
    },
  };
}
