// src/player/player.js
// Player controller: lane switching, smooth movement, acceleration/braking,
// nitro movement, collision bounds, and wiring of model + controls + camera.
//
// Usage (in main.js, by Amr):
//   import { createPlayer } from './player/player.js';
//   const player = createPlayer(scene, camera, config.player);
//   // each frame:
//   player.update(dt);
//
// Interface for other modules (Adham's gameplay code):
//   player.mesh                  THREE.Group (position = car position)
//   player.speed                 current forward speed (units/sec)
//   player.getBoundingBox()      THREE.Box3 for collision tests
//   player.isNitroActive()       boolean
//   player.setNitroAvailable(b)  Adham calls this based on nitro energy
//   player.setEnabled(b)         pause / game over
//   player.reset()               restart
//   player.dispose()

import * as THREE from 'three';
import { createCarModel } from './carModel.js';
import { createControls } from './controls.js';
import { createFollowCamera } from './camera.js';

const DEFAULTS = {
  laneCount: 3,
  laneWidth: 3.5, // distance between lane centers
  laneChangeSpeed: 10, // higher = faster lane snap
  startLane: 1, // 0-based index (1 = middle of 3)
  minSpeed: 20,
  maxSpeed: 60,
  cruiseSpeed: 35, // speed when no key is held
  acceleration: 25, // units/sec^2
  braking: 45,
  drag: 12, // pull back toward cruise speed
  nitroSpeed: 90, // top speed while nitro is active
  nitroAcceleration: 60,
  carColor: 0xe10600,
  carScale: 1,
  moveForward: false, // true: car moves in -Z. false: world scrolls past the car.
  tiltAmount: 0.08, // body roll when changing lanes
};

export function createPlayer(scene, camera, options = {}) {
  const cfg = { ...DEFAULTS, ...options };

  const car = createCarModel({ color: cfg.carColor, scale: cfg.carScale });
  const mesh = car.group;
  scene.add(mesh);

  const controls = createControls();
  const follow = createFollowCamera(camera, mesh, options.camera);

  // Lane helpers: lane 0 is leftmost, centered around x = 0.
  const laneToX = (lane) => (lane - (cfg.laneCount - 1) / 2) * cfg.laneWidth;
  const minX = laneToX(0);
  const maxX = laneToX(cfg.laneCount - 1);

  let lane = cfg.startLane;
  let targetX = laneToX(lane);
  let speed = cfg.cruiseSpeed;
  let enabled = true;
  let nitroAvailable = true;
  let nitroActive = false;
  let prevX = targetX;

  const box = new THREE.Box3();
  const boxSize = car.size.clone();

  mesh.position.set(targetX, 0, 0);

  function update(dt) {
    // Clamp dt so a tab-switch hiccup doesn't teleport the car.
    dt = Math.min(dt, 0.05);
    const input = controls.state;

    // --- Lane switching ---
    if (enabled) {
      const change = controls.consumeLaneChange();
      if (change !== 0) {
        lane = THREE.MathUtils.clamp(lane + change, 0, cfg.laneCount - 1);
        targetX = laneToX(lane);
      }
    }

    // --- Speed: accelerate / brake / nitro ---
    nitroActive = enabled && input.nitro && nitroAvailable;

    if (nitroActive) {
      speed = Math.min(cfg.nitroSpeed, speed + cfg.nitroAcceleration * dt);
    } else {
      let goal = cfg.cruiseSpeed;
      if (enabled && input.accelerate) goal = cfg.maxSpeed;
      if (enabled && input.brake) goal = cfg.minSpeed;

      if (speed < goal) {
        speed = Math.min(goal, speed + (input.accelerate ? cfg.acceleration : cfg.drag) * dt);
      } else if (speed > goal) {
        const rate = input.brake ? cfg.braking : cfg.drag;
        speed = Math.max(goal, speed - rate * dt);
      }
    }

    // --- Smooth lateral movement (frame-rate independent) ---
    const k = 1 - Math.exp(-cfg.laneChangeSpeed * dt);
    mesh.position.x += (targetX - mesh.position.x) * k;
    mesh.position.x = THREE.MathUtils.clamp(mesh.position.x, minX, maxX); // road boundary

    if (cfg.moveForward) mesh.position.z -= speed * dt;

    // --- Visual feedback: steer wheels and roll body toward the turn ---
    const lateralVel = dt > 0 ? (mesh.position.x - prevX) / dt : 0;
    prevX = mesh.position.x;
    const steer = THREE.MathUtils.clamp(lateralVel / (cfg.laneWidth * 3), -1, 1);
    mesh.rotation.z += (-steer * cfg.tiltAmount - mesh.rotation.z) * Math.min(1, dt * 8);
    mesh.rotation.y += (-steer * 0.12 - mesh.rotation.y) * Math.min(1, dt * 8);

    car.update(dt, speed, steer);
    follow.update(dt, speed, nitroActive);
  }

  return {
    mesh,
    controls,
    update,

    get speed() {
      return speed;
    },
    get lane() {
      return lane;
    },

    isNitroActive: () => nitroActive,
    setNitroAvailable: (value) => {
      nitroAvailable = !!value;
    },

    /** World-space collision box (slightly shrunk so near-misses feel fair). */
    getBoundingBox() {
      box.setFromCenterAndSize(
        new THREE.Vector3(mesh.position.x, boxSize.y / 2, mesh.position.z),
        new THREE.Vector3(boxSize.x * 0.9, boxSize.y, boxSize.z * 0.9)
      );
      return box;
    },

    setEnabled(value) {
      enabled = !!value;
      controls.setEnabled(enabled);
    },

    reset() {
      lane = cfg.startLane;
      targetX = laneToX(lane);
      speed = cfg.cruiseSpeed;
      nitroActive = false;
      mesh.position.set(targetX, 0, 0);
      mesh.rotation.set(0, 0, 0);
      prevX = targetX;
      enabled = true;
      controls.setEnabled(true);
    },

    dispose() {
      controls.dispose();
      scene.remove(mesh);
    },
  };
}