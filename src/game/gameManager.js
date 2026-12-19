import { step, laneX } from '../config.js';
import { createPlayer, bounds, drive } from '../player/player.js';
import { createTraffic, moveTraffic, contacts } from './traffic.js';
import { coins } from './collectibles.js';
const silent = () => {};
export function createGameManager(track, spec, size, event = () => {}) {
  const level = track.level,
    p = createPlayer(level, spec, size);
  bounds(p);
  const g = {
    track,
    level,
    p,
    traffic: createTraffic(level),
    serial: level.count,
    status: 'COUNTDOWN',
    ticks: 0,
    time: 0,
    count: 3,
    score: 0,
    distance: 0,
    top: 0,
    passes: 0,
    hits: 0,
    clean: 0,
    shake: 0,
    coins: coins(level),
    coinIndex: 0,
    pickups: 0,
  };
  function impact(speed) {
    g.shake = Math.min(1, 0.32 + speed / 24);
    g.hits++;
    g.clean = 0;
    g.score = Math.max(0, g.score - 100 - speed * 4);
    event('impact');
  }
  g.reset = () => {
    if (g.status !== 'RACING') return;
    for (const f of [2, 1, 3, 0]) {
      const x = laneX(level, f);
      if (g.traffic.every((o) => Math.abs(o.s - p.s) > 10 || Math.abs(o.x - x) > o.rx + p.w + 0.2)) {
        Object.assign(p, { x, v: 0, steer: 0, yaw: 0, roll: 0, wall: 0, boost: false });
        bounds(p);
        return;
      }
    }
  };
  g.tick = (input) => {
    if (g.status === 'COUNTDOWN') {
      if (++g.ticks % 120 === 0) {
        g.count--;
        event(g.count ? 'beep' : 'go');
      }
      if (!g.count) {
        g.status = 'RACING';
        g.ticks = 0;
      }
      return;
    }
    if (g.status === 'PAUSED') return;
    if (g.status === 'FINISHED') {
      if (p.v > 0) {
        p.v = Math.max(0, p.v - 14 * step);
        p.s += p.v * step;
        p.travel += p.v * step;
        moveTraffic(g, step);
        contacts(g, silent);
      }
      return;
    }
    g.time = ++g.ticks * step;
    g.shake = Math.max(0, g.shake - step * 3.5);
    const s = p.s,
      x = p.x;
    moveTraffic(g, step);
    drive(p, input, track, step, impact);
    contacts(g, impact);
    const progress = Math.min(level.length, p.s) - g.distance;
    p.travel += Math.min(p.v * step, Math.hypot((p.s - s) * (1 - track.curvature(s) * x), p.x - x));
    g.top = Math.max(g.top, p.v);
    if (progress <= 0) return;
    g.distance += progress;
    g.clean += progress;
    g.score += progress * (1 + p.v / 50 + Math.min(1, g.clean / 300) * 0.5);
    for (const o of g.traffic) {
      if (!o.passed && p.s > o.s + o.rs + p.rs) {
        o.passed = true;
        if (!o.hit) {
          g.passes++;
          g.score += Math.abs(p.x - o.x) < o.rx + p.rx + 0.85 ? 250 : 150;
          event('pass');
        }
      }
    }
    while (g.coins[g.coinIndex]?.s < p.s - 3) g.coinIndex++;
    const coin = g.coins[g.coinIndex];
    if (coin && !coin.taken && Math.abs(coin.s - p.s) < p.rs && Math.abs(coin.x - p.x) < p.rx + 0.35) {
      coin.taken = true;
      g.pickups++;
      p.nitro = Math.min(100, p.nitro + 12);
      g.score += 50;
      event('coin');
    }
    if (s < level.length && p.s >= level.length && g.distance >= level.length) {
      g.status = 'FINISHED';
      p.boost = false;
      p.braking = true;
      p.yaw = p.steer = p.roll = p.acc = g.shake = 0;
      event('finish');
    }
  };
  return g;
}
