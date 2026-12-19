import test from 'node:test';
import assert from 'node:assert/strict';
import { levels, cars, step, laneX } from '../src/config.js';
import { createGameManager } from '../src/game/gameManager.js';
import { createTrack } from '../src/environment/track.js';
import { Object3D } from 'three';
const idle = { left: false, right: false },
  gas = { ...idle, accelerate: true };
const run = (g, n, keys = gas) => {
  for (let i = 0; i < n; i++) g.tick(keys);
};
function race(i = 0, traffic = false) {
  const g = createGameManager(createTrack(levels[i]), cars.sport, { x: 2, z: 4.46 });
  if (!traffic) g.traffic = [];
  run(g, 359);
  assert.equal(g.p.v, 0);
  assert.equal(g.time, 0);
  run(g, 1);
  assert.equal(g.status, 'RACING');
  return g;
}
test('rest, acceleration, coast, braking and pause', () => {
  const g = race();
  run(g, 600, { ...idle, right: true });
  assert.equal(g.p.v + g.p.s + g.score + g.p.yaw, 0);
  run(g, 300);
  const speed = g.p.v;
  assert.ok(speed > 20 && speed < 25);
  run(g, 120, idle);
  assert.ok(g.p.v < speed && g.p.v > speed - 4);
  run(g, 3000, idle);
  assert.equal(g.p.v, 0);
  const s = g.p.s,
    score = g.score;
  run(g, 120, idle);
  assert.equal(g.p.s, s);
  assert.equal(g.score, score);
  run(g, 300);
  run(g, 180, { ...idle, brake: true });
  assert.equal(g.p.v, 0);
  g.status = 'PAUSED';
  const frozen = JSON.stringify(g);
  run(g, 120);
  assert.equal(JSON.stringify(g), frozen);
});
test('fixed world and identical 30, 60, 120 FPS input traces', () => {
  let baseline;
  for (const hz of [30, 60, 120]) {
    const g = race(),
      marker = new Object3D(),
      car = new Object3D();
    g.track.place(marker, 100);
    const before = marker.position.clone();
    let buffer = 0;
    for (let i = 0; i < 10 * hz; i++) {
      buffer += 1 / hz;
      while (buffer + 1e-10 >= step) {
        g.tick({ ...gas, right: i < hz / 2 });
        buffer -= step;
      }
    }
    g.track.place(car, g.p.s, g.p.x);
    assert.ok(car.position.z < -300 && car.position.x > 5);
    assert.deepEqual(g.track.place(marker, 100).position, before);
    const result = [g.distance, g.score, g.p.x, g.p.v, g.time];
    if (baseline) assert.deepEqual(result, baseline);
    baseline = result;
  }
});
test('wall limits, impact speed loss, steering away', () => {
  const g = race();
  run(g, 400);
  const v = g.p.v;
  for (let i = 0; i < 300 && !g.p.wall; i++) run(g, 1, { ...gas, right: true });
  assert.ok(g.hits && g.p.v < v);
  run(g, 250, { ...gas, right: true });
  assert.ok(g.p.x + g.p.rx <= 10.001);
  const x = g.p.x;
  run(g, 100, { ...gas, left: true });
  assert.ok(g.p.x < x);
});
test('rear impact and clean pass are each counted once', () => {
  for (const crash of [true, false]) {
    const g = race(0, true);
    g.traffic.length = 1;
    const o = g.traffic[0];
    o.s = 20;
    o.lane = o.goal = crash ? 2 : 1;
    o.x = laneX(g.level, o.lane);
    o.v = o.cruise = 15;
    g.p.v = 80;
    run(g, 180);
    assert.equal(g.hits, Number(crash));
    assert.equal(g.passes, Number(!crash));
    if (crash) assert.ok(g.p.s + g.p.rs <= o.s - o.rs + 0.001);
  }
});
for (const [i, l] of levels.entries())
  test(l.name + ' full race and finish lock', () => {
    const g = race(i, true);
    assert.equal(g.traffic.length, l.count);
    assert.ok(g.traffic.every((o) => o.v * 3.6 >= l.min && o.v * 3.6 <= l.max));
    for (let n = 0; n < 72000 && g.status === 'RACING'; n++) {
      g.tick(gas);
      assert.ok(
        g.p.s >= 0 && g.p.x + g.p.rx <= l.width / 2 + 0.001 && g.p.x - g.p.rx >= -l.width / 2 - 0.001,
      );
    }
    assert.equal(g.distance, l.length);
    assert.equal(g.status, 'FINISHED');
    const final = [g.time, g.distance, g.score];
    run(g, 1200);
    assert.deepEqual([g.time, g.distance, g.score], final);
    assert.equal(g.p.v, 0);
  });
test('stationary wait and pool recycling preserve clearance', () => {
  const g = race(2, true);
  for (let i = 0; i < 5400; i++) {
    g.tick(idle);
    if (i % 6) continue;
    for (let j = 0; j < g.traffic.length; j++) {
      const a = g.traffic[j];
      for (let k = 0; k < j; k++) {
        const b = g.traffic[k];
        assert.ok(Math.abs(a.x - b.x) >= a.rx + b.rx || Math.abs(a.s - b.s) >= a.rs + b.rs);
      }
    }
  }
  assert.equal(g.score, 0);
  assert.equal(g.distance, 0);
});
test('nitro, handbrake and reset do not grant distance or duplicate points', () => {
  const g = race();
  run(g, 300, { ...gas, nitro: true });
  assert.ok(g.p.nitro < 100 && g.p.boost);
  const speed = g.p.v;
  run(g, 60, { ...idle, hand: true });
  assert.ok(g.p.v < speed - 10);
  const distance = g.distance,
    score = g.score;
  g.reset();
  run(g, 60, idle);
  assert.equal(g.p.v, 0);
  assert.equal(g.score, score);
  assert.equal(g.distance, distance);
});
