import { formatNumber, clock, distance } from '../core/utils.js';
export function createHUD() {
  const root = document.createElement('div');
  root.id = 'hud';
  root.innerHTML = `<div class="telemetry"><div><small id="stage"></small><strong id="timer"></strong></div><div class="route"><span id="meters"></span><div class="bar"><i id="progress"></i></div><small id="left"></small></div><div><small>Score</small><strong id="score"></strong></div><button data-action="pause" aria-label="Pause">II</button></div>
 <div id="count"></div><div id="bonus"></div>
 <div class="speed"><strong id="speed"></strong> KM/H <div class="bar"><i id="nitro"></i></div><small>Shift &nbsp; / &nbsp; Nitro</small></div>`;
  document.querySelector('#app').append(root);
  const q = (id) => root.querySelector('#' + id);
  const els = Object.fromEntries([...root.querySelectorAll('[id]')].map((e) => [e.id, e]));
  let expires = 0;
  return {
    root,
    flash(text, time) {
      q('bonus').textContent = text;
      expires = time + 0.85;
    },
    update(g, n) {
      const ratio = g.distance / g.level.length;
      els.stage.textContent = 'LV 0' + (n + 1) + ' / ' + g.level.grade;
      els.timer.textContent = clock(g.time);
      els.score.textContent = formatNumber(g.score);
      els.meters.textContent = distance(g.distance) + '  •  ' + Math.floor(ratio * 100) + '%';
      els.progress.style.width = ratio * 100 + '%';
      els.left.textContent = distance(g.level.length - g.distance) + ' left';
      els.speed.textContent = Math.round(g.p.v * 3.6);
      els.nitro.style.width = g.p.nitro + '%';
      els.count.textContent = g.count || (g.time < 0.8 ? 'GO!' : '');
      els.bonus.hidden = g.time >= expires;
      root.classList.toggle('boost', !!g.p.boost);
      root.classList.toggle('impact', g.shake > 0.25);
    },
  };
}
