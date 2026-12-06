// src/player/carModel.js
// Builds the player car from basic Three.js shapes (no external assets needed)
// and animates the wheels. Car faces -Z, origin sits on the ground at its center.
//
// Usage:
//   const car = createCarModel({ color: 0xe10600, scale: 1 });
//   scene.add(car.group);
//   car.update(dt, speed, steerAmount);

import * as THREE from 'three';

const WHEEL_RADIUS = 0.38;

export function createCarModel({ color = 0xe10600, scale = 1 } = {}) {
  const group = new THREE.Group();

  const bodyMat = new THREE.MeshStandardMaterial({ color, metalness: 0.6, roughness: 0.35 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.9, roughness: 0.1 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.8 });
  const lightMat = new THREE.MeshStandardMaterial({
    color: 0xffffcc,
    emissive: 0xffffaa,
    emissiveIntensity: 1.2,
  });
  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xff2222,
    emissive: 0xff0000,
    emissiveIntensity: 0.8,
  });

  // Lower body
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.5, 4), bodyMat);
  body.position.y = 0.55;
  group.add(body);

  // Cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.5, 1.9), glassMat);
  cabin.position.set(0, 1.05, 0.2);
  group.add(cabin);

  // Roof
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.08, 1.5), bodyMat);
  roof.position.set(0, 1.33, 0.2);
  group.add(roof);

  // Spoiler
  const spoiler = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.35), darkMat);
  spoiler.position.set(0, 1.05, 1.85);
  group.add(spoiler);

  // Headlights (front = -Z) and taillights (rear = +Z)
  for (const x of [-0.6, 0.6]) {
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.08), lightMat);
    head.position.set(x, 0.6, -2.02);
    group.add(head);

    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.15, 0.08), brakeMat);
    tail.position.set(x, 0.6, 2.02);
    group.add(tail);
  }

  // Wheels: each has a pivot (for steering) containing a spinning mesh.
  const wheelGeo = new THREE.CylinderGeometry(WHEEL_RADIUS, WHEEL_RADIUS, 0.3, 20);
  wheelGeo.rotateZ(Math.PI / 2); // axle along X
  const wheelPositions = [
    { x: -0.95, z: -1.3, front: true },
    { x: 0.95, z: -1.3, front: true },
    { x: -0.95, z: 1.3, front: false },
    { x: 0.95, z: 1.3, front: false },
  ];

  const wheels = wheelPositions.map(({ x, z, front }) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, WHEEL_RADIUS, z);

    const tire = new THREE.Mesh(wheelGeo, darkMat);
    // Rim stripe so rotation is visible
    const rim = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, WHEEL_RADIUS * 1.2, 0.08),
      new THREE.MeshStandardMaterial({ color: 0xcccccc, metalness: 0.8, roughness: 0.3 })
    );
    tire.add(rim);

    pivot.add(tire);
    group.add(pivot);
    return { pivot, tire, front };
  });

  group.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = true;
      o.receiveShadow = true;
    }
  });

  group.scale.setScalar(scale);

  return {
    group,
    wheels,
    // Approximate size in world units (after scaling), used for collision bounds.
    size: new THREE.Vector3(1.8 * scale, 1.4 * scale, 4 * scale),

    /**
     * @param {number} dt seconds
     * @param {number} speed forward speed in world units/sec
     * @param {number} steer -1 (left) .. +1 (right), turns the front wheels
     */
    update(dt, speed = 0, steer = 0) {
      const spin = (speed / (WHEEL_RADIUS * scale)) * dt;
      for (const w of wheels) {
        w.tire.rotation.x -= spin; // negative = rolling toward -Z
        if (w.front) {
          w.pivot.rotation.y += (-steer * 0.45 - w.pivot.rotation.y) * Math.min(1, dt * 10);
        }
      }
    },
  };
}