const KEY = 'nfs3d_highscore';

export function loadHighScore() {
  try {
    return Number(localStorage.getItem(KEY)) || 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score) {
  try {
    localStorage.setItem(KEY, String(Math.floor(score)));
  } catch {
    /* ignore */
  }
}
const key = 'redline-v1';
export function load() {
  const defaults = {
    type: 'sport',
    paint: '#ec3416',
    level: 0,
    night: false,
    audio: true,
    shake: true,
    quality: true,
    records: {},
  };
  try {
    return Object.assign(defaults, JSON.parse(localStorage.getItem(key)));
  } catch {
    return defaults;
  }
}
export function save(settings) {
  try {
    localStorage.setItem(key, JSON.stringify(settings));
  } catch {}
}
export function record(settings, g) {
  const best = settings.records[settings.level] ?? { score: 0, time: Infinity };
  const score = Math.floor(g.score);
  g.record = g.time < best.time || score > best.score;
  settings.records[settings.level] = {
    score: Math.max(best.score, score),
    time: Math.min(best.time, g.time),
  };
  if (score > loadHighScore()) saveHighScore(score);
  save(settings);
}
