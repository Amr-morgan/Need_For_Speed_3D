// src/player/camera.js
// Third-person follow camera with frame-rate independent smoothing.
//
// Assumes the car drives toward -Z, so the camera sits behind it (+Z).
//
// Usage:
//   const follow = createFollowCamera(camera, playerMesh);
//   // each frame:
//   follow.update(deltaSeconds, currentSpeed, isNitroActive);

import * as THREE from 'three';

const DEFAULTS = {
  offset: new THREE.Vector3(0, 3.5, 8), // behind and above the car
  lookAhead: new THREE.Vector3(0, 1, -12), // point ahead of the car to look at
  positionSmoothing: 5, // higher = snappier
  lookSmoothing: 8,
  baseFov: 65,
  maxFovBoost: 12, // extra FOV at max speed
  nitroFovBoost: 10, // extra FOV while nitro is active
  maxSpeed: 60, // speed that gives the full FOV boost
  fovSmoothing: 4,
};

export function createFollowCamera(camera, target, options = {}) {
  const cfg = { ...DEFAULTS, ...options };

  const desiredPos = new THREE.Vector3();
  const desiredLook = new THREE.Vector3();
  const currentLook = new THREE.Vector3();

  // Snap to the starting position so the first frame doesn't swoop in.
  desiredPos.copy(target.position).add(cfg.offset);
  camera.position.copy(desiredPos);
  currentLook.copy(target.position).add(cfg.lookAhead);
  camera.lookAt(currentLook);

  // Frame-rate independent damping factor.
  const damp = (rate, dt) => 1 - Math.exp(-rate * dt);

  return {
    update(dt, speed = 0, nitroActive = false) {
      // Position: follow the car, smoothing mostly on the X axis so lane
      // changes feel gentle while forward motion stays locked in.
      desiredPos.copy(target.position).add(cfg.offset);
      camera.position.x += (desiredPos.x - camera.position.x) * damp(cfg.positionSmoothing, dt);
      camera.position.y += (desiredPos.y - camera.position.y) * damp(cfg.positionSmoothing, dt);
      camera.position.z = desiredPos.z; // no lag on forward axis

      // Look target: smoothed so the view doesn't snap sideways.
      desiredLook.copy(target.position).add(cfg.lookAhead);
      currentLook.lerp(desiredLook, damp(cfg.lookSmoothing, dt));
      camera.lookAt(currentLook);

      // FOV: widens with speed and nitro for a sense of acceleration.
      const speedRatio = Math.min(Math.max(speed / cfg.maxSpeed, 0), 1);
      const targetFov =
        cfg.baseFov + speedRatio * cfg.maxFovBoost + (nitroActive ? cfg.nitroFovBoost : 0);
      camera.fov += (targetFov - camera.fov) * damp(cfg.fovSmoothing, dt);
      camera.updateProjectionMatrix();
    },

    /** Swap the object being followed (e.g. after restart). */
    setTarget(newTarget) {
      target = newTarget;
    },
  };
}