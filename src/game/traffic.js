import * as THREE from 'three';
import { GAME_CONFIG as C } from '../config.js';
import { randomLane, shrinkBox } from '../core/utils.js';

const CAR_COLORS = [0xd63c2f, 0x2f5fb8, 0xe9edf2, 0x8f98a3, 0xf08a24, 0x2e8b57];
const TRUCK_COLOR = 0xe8b923;

const glass = new THREE.MeshStandardMaterial({ color: 0x1b2433, roughness: 0.2, metalness: 0.5 });
const tire = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 });
const tail = new THREE.MeshStandardMaterial({ color: 0xff2a2a, emissive: 0xff1010, emissiveIntensity: 1.4 });
const wheelGeo = new THREE.CylinderGeometry(0.34, 0.34, 0.26, 14).rotateZ(Math.PI / 2);
const tailGeo = new THREE.BoxGeometry(0.4, 0.14, 0.06);

function addWheels(g, x, zs, y = 0.34) {
  for (const z of zs) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(wheelGeo, tire);
    w.position.set(s * x, y, z);
    g.add(w);
  }
}
function addTails(g, x, y, z) {
  for (const s of [-1, 1]) {
    const t = new THREE.Mesh(tailGeo, tail);
    t.position.set(s * x, y, z);
    g.add(t);
  }
}

// Rear of every vehicle faces +z (towards the camera).
function buildCar(color) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.45, metalness: 0.3 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.65, 4.2), paint);
  body.position.y = 0.62;
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.52, 2.2), glass);
  cabin.position.set(0, 1.18, 0.2);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.06, 1.8), paint);
  roof.position.set(0, 1.46, 0.2);
  g.add(body, cabin, roof);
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
  addWheels(g, 0.95, [-2.4, 1.6, 2.4], 0.4);
  addTails(g, 0.7, 0.75, 3.18);
  return { group: g, length: 6.4 };
}

export function createTrafficSystem(scene) {
  const pool = [];
  for (let i = 0; i < C.TRAFFIC_POOL_SIZE; i++) {
    const { group, length } = i % 4 === 3 ? buildTruck() : buildCar(CAR_COLORS[i % CAR_COLORS.length]);
    group.visible = false;
    scene.add(group);
    pool.push({ mesh: group, length, active: false, box: new THREE.Box3() });
  }

  let timer = 0;

  function spawn() {
    const free = pool.find((c) => !c.active);
    if (!free) return;
    const x = randomLane();
    const blocked = pool.some(
      (c) => c.active && c.mesh.position.x === x &&
        Math.abs(c.mesh.position.z - C.SPAWN_Z) < (c.length + free.length) * 1.5
    );
    if (blocked) return;
    free.mesh.position.set(x, 0, C.SPAWN_Z);
    free.mesh.visible = true;
    free.active = true;
  }

  return {
    updateTraffic(dt, state) {
      const diff = clamp01((state.baseSpeed - C.BASE_SPEED) / (C.MAX_SPEED - C.BASE_SPEED));
      const interval = C.INITIAL_SPAWN_INTERVAL - (C.INITIAL_SPAWN_INTERVAL - C.MIN_SPAWN_INTERVAL) * diff;
      timer += dt;
      if (timer >= interval) { timer = 0; spawn(); }

      const relSpeed = Math.max(state.currentSpeed - C.TRAFFIC_BASE_SPEED, 4);
      for (const c of pool) {
        if (!c.active) continue;
        c.mesh.position.z += relSpeed * dt;
        if (c.mesh.position.z > C.DESPAWN_Z) { c.active = false; c.mesh.visible = false; }
      }
    },
    checkTrafficCollision(playerBounds) {
      const p = shrinkBox(playerBounds);
      for (const c of pool) {
        if (!c.active) continue;
        c.mesh.updateMatrixWorld(true);
        c.box.setFromObject(c.mesh);
        if (p.intersectsBox(shrinkBox(c.box))) return true;
      }
      return false;
    },
    resetTraffic() {
      timer = 0;
      pool.forEach((c) => { c.active = false; c.mesh.visible = false; });
    },
  };
}

const clamp01 = (v) => Math.min(1, Math.max(0, v));
