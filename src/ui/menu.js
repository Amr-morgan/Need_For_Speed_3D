import { loadHighScore } from '../core/storage.js';
import { levels, cars } from '../config.js';
import { clock, formatNumber } from '../core/utils.js';
const paints = [
  '#ec3416',
  '#1469fa',
  '#101117',
  '#f6f7ff',
  '#ffca12',
  '#ff710f',
  '#00b17d',
  '#803bdf',
  '#abb2bc',
];
const button = (action, text, cls = '') =>
  `<button class="${cls}" data-action="${action}">${text}</button>`;
const row = (a, b) => `<div class="pair"><span>${a}</span><b>${b}</b></div>`;
export function createMenu(s, action) {
  const app = document.querySelector('#app');
  const panel = document.createElement('section'),
    modal = document.createElement('aside');
  app.append(panel, modal);
  app.onclick = (e) => {
    const btn = e.target.closest('button');
    if (btn) {
      btn.blur();
      action(btn.dataset.action);
    }
  };
  app.oninput = (e) => {
    if (e.target.type === 'color') action('custom', e.target.value);
  };
  function lobby() {
    panel.hidden = false;
    const c = cars[s.type],
      l = levels[s.level];
    const spec = (label, value, percent) =>
      `<div class="spec">${row(label, value)}<div class="bar"><i style="width:${percent}%"></i></div></div>`;
    panel.innerHTML = `
 <header><div class="logo"><i></i>REDLINE <em>3D</em></div><nav>${button('records', 'Best records')}${button('controls', 'Controls')}${button('settings', 'Settings')}</nav></header>
 <div class="garage">
 <div class="eyebrow">Garage &nbsp; / &nbsp; 0${Object.keys(cars).indexOf(s.type) + 1} &nbsp; of &nbsp; 05</div>
 <div class="selector"><h1>${c.name}</h1>${button('specs', 'Stats', 'compact')}${button('prev', '‹', 'arrow')}${button('next', '›', 'arrow')}</div>
 <small>${c.class} &nbsp; // &nbsp; Automatic</small>
 <div class="specs">
 ${spec('Top speed', c.top + ' km/h', c.top / 3.2)}
 ${spec('Acceleration', c.power + ' m/s²', c.power * 8)}
 ${spec('Handling', c.handling + ' / 10', c.handling * 10)}
 ${spec('Braking', c.brake + ' m/s²', c.brake * 5)}
 ${spec('Grip', c.grip + ' m/s²', c.grip * 7)}
 </div>
 <div class="pair"><small>Body paint</small><small id="hex">${s.paint}</small></div>
 <div class="swatches">${paints.map((p, i) => `<button aria-label="Paint ${p}" data-action="paint${p}" class="${s.paint === p ? 'selected' : ''}" style="background:${p}"></button>`).join('')}<label title="Custom paint">+<input type="color" aria-label="Custom paint" value="${s.paint}"></label></div>
 </div>
 <div class="orbit">Drag to rotate &nbsp; / &nbsp; Scroll to zoom &nbsp; ${button('reset', '↺ &nbsp; Reset view')}</div>
 <footer>
 <div><small>Race level</small>${button('levels', `0${s.level + 1} &nbsp; ${l.name} &nbsp; <em>⌄</em>`, 'track')}</div>
 <div><small>${l.grade} &nbsp; / &nbsp; ${l.length / 1000} km</small><b>${['Light', 'Moderate', 'Heavy'][s.level]} traffic</b></div>
 <div class="mode">${button('day', '☀ &nbsp; Day', s.night ? '' : 'on')}${button('night', '☾ &nbsp; Night', s.night ? 'on' : '')}</div>
 ${button('start', 'Start race &nbsp; ››', 'primary')}
 </footer>`;
  }
  function show(name, g) {
    modal.hidden = !name;
    if (!name) {
      modal.innerHTML = '';
      return;
    }
    const back = button('close', 'Back');
    const best = s.records[s.level];
    const c = cars[s.type];
    let html = '';
    if (name === 'specs')
      html = '<h2>' + c.name + '</h2>' + panel.querySelector('.specs').innerHTML + back;
    if (name === 'levels')
      html =
        '<h2>Race level</h2>' +
        levels
          .map((l, i) =>
            button(
              'level' + i,
              `0${i + 1} &nbsp; ${l.name} · ${l.grade} · ${l.length / 1000} km ${s.records[i] ? '✓' : ''}`,
              i === s.level ? 'on' : '',
            ),
          )
          .join('') +
        back;
    if (name === 'settings')
      html =
        '<h2>Settings</h2>' +
        [
          ['audio', 'Sound'],
          ['shake', 'Impact shake'],
          ['quality', 'High resolution & shadows'],
        ]
          .map(([k, v]) => button(k, row(v, s[k] ? 'On' : 'Off')))
          .join('') +
        back;
    if (name === 'controls')
      html =
        '<h2>Controls</h2>' +
        [
          ['Accelerate', 'W / ↑'],
          ['Brake', 'S / ↓'],
          ['Steer', 'A D / ← →'],
          ['Handbrake', 'Space'],
          ['Nitro', 'Shift / Ctrl'],
          ['Camera', 'C'],
          ['Reset vehicle', 'R'],
          ['Pause', 'Esc / P'],
          ['Day / night', 'N'],
        ]
          .map((v) => row(...v))
          .join('') +
        back;
    if (name === 'records')
      html =
        '<h2>Best records</h2><small>Level &nbsp; / &nbsp; Best time · High score</small>' +
        levels
          .map((l, i) => {
            const r = s.records[i];
            return row(l.name, r ? clock(r.time) + ' · ' + formatNumber(r.score) : '—');
          })
          .join('') +
        row('All-time high score', formatNumber(loadHighScore())) +
        back;
    if (name === 'pause')
      html =
        '<h2>Paused</h2>' +
        button('resume', 'Resume', 'primary') +
        button('start', 'Restart race') +
        button('settings', 'Settings') +
        button('lobby', 'Back to lobby');
    if (name === 'finish')
      html = `<small>${g.record ? '★ New record · ' : ''}${c.name} / LV 0${s.level + 1} · ${g.level.grade}</small><h2>Race completed</h2>
 ${row('Race time', clock(g.time))}${row('Total score', formatNumber(g.score))}
 ${row('Distance', g.distance / 1000 + ' km')}${row('Peak / average', Math.round(g.top * 3.6) + ' / ' + Math.round((g.distance / g.time) * 3.6) + ' km/h')}
 ${row('Overtakes / collisions', g.passes + ' / ' + g.hits)}${row('Coins', g.pickups)}
 ${row('Personal best', clock(best.time) + ' · ' + formatNumber(best.score))}
 ${s.level === 2 ? '<small>Championship completed</small>' + button('again', 'Play again', 'primary') : button('advance', 'Next level', 'primary')}
 ${button('start', 'Restart')}${button('lobby', 'Back to lobby')}`;
    modal.innerHTML = '<article>' + html + '</article>';
  }
  return {
    lobby,
    show,
    hide() {
      panel.hidden = true;
      show(null);
    },
  };
}
