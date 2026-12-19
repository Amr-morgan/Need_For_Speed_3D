import { clamp, damp } from '../core/utils.js';
import { laneX } from '../config.js';

export function createPlayer(level, spec, size) {
  return {
    spec,
    s: 0,
    x: laneX(level, 2),
    v: 0,
    yaw: 0,
    steer: 0,
    travel: 0,
    roll: 0,
    acc: 0,
    wall: 0,
    w: size.x / 2 + 0.04,
    l: size.z / 2 + 0.09,
    boost: false,
    braking: false,
    nitro: 100,
  };
}
// Project the oriented chassis onto the road tangent and normal.
export function bounds(p) {
  const a = Math.abs(Math.sin(p.yaw)),
    b = Math.cos(p.yaw);
  p.rx = p.w * b + p.l * a + 0.04;
  p.rs = p.l * b + p.w * a;
}
export function drive(p, input, track, dt, impact) {
  const c = p.spec,
    old = p.v;
  p.braking = input.brake || input.hand;
  p.boost = input.nitro && !p.braking && p.v > 2 && p.nitro > (p.boost ? 0 : 20);
  p.nitro = clamp(p.nitro + dt * (p.boost ? -28 : 4), 0, 100);
  const top = (c.top / 3.6) * (p.boost ? 1.22 : 1);
  const axis = Number(input.right) - Number(input.left);
  p.steer += ((p.wall && axis === p.wall ? 0 : axis) - p.steer) * damp(11, dt);
  const pushing = p.wall && axis === p.wall;
  let force = -1.65 - 0.00135 * old * old;
  if (p.braking) force = -(input.hand ? 22 : c.brake);
  else if (!pushing && (input.accelerate || p.boost) && old < top)
    force = c.power * (p.boost ? 1.85 : 1) * (1 - (old / top) ** 2);
  p.v = Math.max(0, old + force * dt);
  p.acc += ((p.v - old) / dt - p.acc) * damp(6, dt);
  // Bicycle steering relative to a lane-following baseline, with grip-limited yaw.
  const v = p.v,
    angle = (p.steer * 0.48) / (1 + v * 0.018);
  const rate = Math.min((v * Math.tan(Math.abs(angle))) / 2.85, c.grip / Math.max(v, 1));
  const target = Math.sign(angle) * Math.min(0.56, rate * c.handling * 0.055);
  p.yaw += (target - p.yaw) * damp(Math.min(9, v * 1.7), dt);
  p.roll += (p.steer * Math.min(0.048, v * 0.003) - p.roll) * damp(7, dt);
  const ds = (v * Math.cos(p.yaw) * dt) / (1 - track.curvature(p.s) * p.x);
  p.s += ds;
  p.x += v * Math.sin(p.yaw) * dt;
  bounds(p);
  const limit = track.level.width / 2 - p.rx;
  if (Math.abs(p.x) >= limit) {
    const side = Math.sign(p.x);
    p.x = side * limit;
    if (p.yaw * side > 0) {
      const normal = Math.sin(Math.abs(p.yaw)) * v;
      if (!p.wall && normal > 0.35) {
        impact(normal);
        p.v *= normal > 5.7 || Math.abs(p.yaw) > 0.48 ? 0 : Math.max(0.35, 0.94 - normal * 0.08);
      }
      p.wall = side;
      p.yaw = 0;
      p.steer = 0;
      bounds(p);
    }
  } else if (axis !== p.wall || Math.abs(p.x) < limit - 1.3) p.wall = 0;
}
