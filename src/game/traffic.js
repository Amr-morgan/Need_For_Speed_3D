import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const CAR_COLORS = [0xd63c2f, 0x2f5fb8, 0xe9edf2, 0x8f98a3, 0xf08a24, 0x2e8b57];
const TRUCK_COLOR = 0xe8b923;

const glass = new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 0.2, metalness: 0.5 });
const tire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
const tail = new THREE.MeshStandardMaterial({
  color: 0xff2a2a,
  emissive: 0xff1010,
  emissiveIntensity: 1.4,
});
const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14).rotateZ(Math.PI / 2);
const tailGeo = new THREE.BoxGeometry(0.4, 0.14, 0.06);

function addWheels(g, x, zs, y = 0.34) {
  for (const z of zs)
    for (const s of [-1, 1]) {
      const w = new THREE.Mesh(wheelGeo, tire);
      w.name = 'wheel';
      w.position.set(s * x, y, z);
      g.add(w);
    }
}
function addTails(g, x, y, z) {
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(tailGeo, tail);
    t.name = 'tail';
    t.position.set(s * x, y, z);
    g.add(t);
  }
}

// Rear of every vehicle faces +z (towards the camera).
function buildCar(color) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.3 });
  const body = new THREE.Mesh(new RoundedBoxGeometry(1.92, 0.69, 4.2, 2, 0.16), paint);
  body.position.y = 0.62;
  const cabin = new THREE.Mesh(new RoundedBoxGeometry(1.67, 0.68, 2.49, 2, 0.19), glass);
  cabin.position.set(0, 1.18, 0.2);
  const roof = new THREE.Mesh(new RoundedBoxGeometry(1.52, 0.09, 1.96, 1, 0.04), paint);
  roof.position.set(0, 1.51, 0.2);
  const bumper = new THREE.Mesh(new RoundedBoxGeometry(1.8, 0.13, 0.2, 1, 0.045), tire);
  bumper.position.set(0, 0.38, 2.02);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.16, 0.03),
    new THREE.MeshStandardMaterial({ color: 0xd4d7df }),
  );
  plate.position.set(0, 0.62, 2.11);
  g.add(body, cabin, roof, bumper, plate);
  addWheels(g, 0.9, [-1.3, 1.3]);
  addTails(g, 0.6, 0.78, 2.11);
  return { group: g, length: 4.2 };
}

function buildTruck() {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color: TRUCK_COLOR, roughness: 0.6 });
  const cab = new THREE.MeshStandardMaterial({ color: 0xc9d1da, roughness: 0.5 });
  const cargo = new THREE.Mesh(new THREE.BoxGeometry(2.0, 2.3, 4.6), paint);
  cargo.position.set(0, 1.5, 0.6);
  const front = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.5, 1.5), cab);
  front.position.set(0, 1.0, -2.4);
  const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.3, 6.3), tire);
  chassis.position.set(0, 0.45, -0.1);
  g.add(cargo, front, chassis);
  addWheels(g, 0.95, [-2.4, 1.6, 2.4], 0.34);
  addTails(g, 0.7, 1.05, 2.94);
  return { group: g, length: 6.4 };
}

import { laneX } from '../config.js';
import { clamp } from '../core/utils.js';
import { bounds } from '../player/player.js';

const spawnLane = (i) => (i * 3 + Math.floor(i / 5)) % 4;
function spawn(car, s, level, i) {
  const lane = spawnLane(i);
  const cruise = (level.min + Math.random() * (level.max - level.min)) / 3.6;
  Object.assign(car, {
    s,
    x: laneX(level, lane),
    lane,
    goal: lane,
    v: cruise,
    cruise,
    wait: 2 + Math.random() * 4,
    passed: false,
    hit: false,
    spin: 0,
    yaw: 0,
    travel: 0,
  });
  bounds(car);
}
export function createTraffic(level) {
  return Array.from({ length: level.count }, (_, i) => {
    const truck = i % 5 === 3;
    const car = { truck, l: truck ? 3.25 : 2.18, w: truck ? 1.1 : 1.04 };
    spawn(car, 64 + (i * 420) / level.count, level, i);
    return car;
  });
}
export function moveTraffic(g, dt) {
  const { traffic, level, p } = g;
  for (const car of traffic) {
    if (car.s < p.s - 52 || car.s > p.s + 610) {
      // Pick the first clear slot beyond the visible road. Never recycle into
      // the path of a car already moving through the far end of the pool.
      let pos = p.s + 370 + (g.serial % 6) * 19;
      const id = ++g.serial;
      const lane = spawnLane(id);
      while (
        traffic.some(
          (o) => o !== car && (o.lane === lane || o.goal === lane) && Math.abs(o.s - pos) < 24,
        )
      )
        pos += 12;
      spawn(car, pos, level, id);
    }
    if ((car.wait -= dt) <= 0 && car.lane === car.goal) {
      car.wait = 1;
      if (Math.random() < level.change) {
        const next = car.lane + (Math.random() < 0.5 ? -1 : 1);
        if (
          next >= 0 &&
          next < 4 &&
          Math.abs(p.s - car.s) > 65 &&
          !traffic.some(
            (o) => o !== car && (o.lane === next || o.goal === next) && Math.abs(o.s - car.s) < 45,
          )
        )
          car.goal = next;
      }
    }
    const dx = laneX(level, car.goal) - car.x;
    let lateral = clamp(dx * 1.9, -2, 2) * Math.min(1, car.v / 10);
    let desired = car.cruise,
      room = Infinity;
    for (let j = 0; j <= traffic.length; j++) {
      const o = traffic[j] ?? p;
      if (car === o) continue;
      const gap = o.s - car.s,
        side = o.x - car.x;
      if (Math.abs(gap) < 10 && side * lateral > 0 && Math.abs(side) < o.rx + car.rx + 0.6) lateral = 0;
      if (gap <= 0 || (Math.abs(side) > o.rx + car.rx + 0.25 && (o === p || o.goal !== car.goal)))
        continue;
      const clearance = gap - car.rs - o.rs - 0.12;
      room = Math.min(room, Math.max(0, clearance));
      desired = Math.min(desired, Math.max(0, (clearance - 3) * 0.68 + o.v * 0.67));
    }
    const old = car.v;
    car.v = Math.min(room / dt, old + clamp(desired - old, -10 * dt, 3 * dt));
    car.braking = old > car.v + 0.01;
    car.s += car.v * dt;
    car.x += lateral * dt;
    car.yaw = Math.atan2(lateral, Math.max(car.v, 10));
    car.travel += Math.hypot(car.v, lateral) * dt;
    if (Math.abs(dx) < 0.015) {
      car.lane = car.goal;
      car.x = laneX(level, car.lane);
    }
    bounds(car);
  }
}
export function contacts(g, impact) {
  const { p, traffic, level } = g;
  for (const o of traffic) {
    const dz = o.s - p.s;
    if (Math.abs(dz) > 9) continue;
    const dx = p.x - o.x,
      side = p.rx + o.rx - Math.abs(dx),
      end = p.rs + o.rs - Math.abs(dz);
    if (side <= 0 || end <= 0) continue;
    const front = end <= side;
    const closing = front
      ? Math.abs(p.v * Math.cos(p.yaw) - o.v)
      : Math.abs(p.v * Math.sin(p.yaw) - o.v * Math.sin(o.yaw));
    if (!o.hit && closing > 0.25) impact(closing);
    o.hit = true;
    if (front) {
      if (dz >= 0) {
        p.s = Math.min(p.s, o.s - o.rs - p.rs - 0.01);
        p.v = Math.min(p.v, o.v) * 0.95;
      } else {
        o.s = p.s - o.rs - p.rs - 0.01;
        o.v = Math.min(o.v, p.v);
      }
    } else {
      const sign = Math.sign(dx) || 1;
      p.yaw = 0;
      p.steer = 0;
      bounds(p);
      p.x = clamp(o.x + sign * (p.rx + o.rx + 0.02), -level.width / 2 + p.rx, level.width / 2 - p.rx);
      if (Math.abs(p.x - o.x) < p.rx + o.rx) o.x = p.x - sign * (p.rx + o.rx + 0.01);
      p.v = Math.max(0, p.v - closing * 0.55);
    }
  }
}
export function createTrafficSystem(scene, beam) {
  const pool = Array.from({ length: 24 }, (_, i) => {
    const { group, length } = i % 5 === 3 ? buildTruck() : buildCar(CAR_COLORS[i % 6]);
    const wheels = [],
      lights = tail.clone();
    group.traverse((o) => {
      if (o.name === 'wheel') wheels.push(o);
      if (o.name === 'tail') o.material = lights;
      if (o.isMesh) o.castShadow = true;
    });
    const glow = beam.clone();
    group.add(glow);
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(tailGeo, new THREE.MeshBasicMaterial({ color: 0xfffbea }));
      lamp.position.set(0.64 * side, 0.8, -length / 2);
      group.add(lamp);
    }
    scene.add(group);
    return { group, wheels, lights, glow };
  });
  return (g, night, cockpit) => {
    for (let i = 0; i < pool.length; i++) {
      const car = g.traffic[i],
        { group, wheels, lights, glow } = pool[i];
      // Hide close trailing traffic inside the chase rig.
      group.visible =
        !!car &&
        car.s > g.p.s - 53 &&
        car.s < g.p.s + 360 &&
        (cockpit || !(car.s < g.p.s && Math.abs(car.x - g.p.x) < 2.6));
      if (!group.visible) continue;
      g.track.place(group, car.s, car.x, 0, car.yaw);
      lights.emissiveIntensity = car.braking ? 4 : 0.8;
      glow.visible = night;
      for (const w of wheels) w.rotation.x = -car.travel / 0.34;
    }
  };
}
