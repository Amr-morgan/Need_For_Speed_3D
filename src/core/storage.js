const KEY = 'nfs3d_highscore';

export function loadHighScore() {
  try { return Number(localStorage.getItem(KEY)) || 0; } catch { return 0; }
}

export function saveHighScore(score) {
  try { localStorage.setItem(KEY, String(Math.floor(score))); } catch { /* ignore */ }
}
