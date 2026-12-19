export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const formatNumber = (n) => Math.floor(n).toLocaleString('en-US');
export const clock = (t) =>
  Math.floor(Math.round(t * 100) / 6000) +
  ':' +
  ((Math.round(t * 100) % 6000) / 100).toFixed(2).padStart(5, '0');
export const distance = (d) => (d >= 1000 ? (d / 1000).toFixed(2) + ' km' : Math.floor(d) + ' m');
