import * as THREE from 'three';
import { GAME_CONFIG as C } from '../config.js';
import { randomLane } from '../core/utils.js';

const POOL_SIZE = 18;
const SPAWN_EVERY = 3; // seconds between coin lines

export function createCollectibles(scene) {
  const discGeo = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 24).rotateZ(Math.PI / 2);
  const rimGeo = new THREE.TorusGeometry(0.62, 0.07, 8, 24).rotateY(Math.PI / 2);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xffc400, emissive: 0xc77800, emissiveIntensity: 0.7, metalness: 0.7, roughness: 0.25,
  });
  const rim = new THREE.MeshStandardMaterial({
    color: 0xffe066, emissive: 0xd99100, emissiveIntensity: 0.6, metalness: 0.8, roughness: 0.2,
  });

  const pool = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(discGeo, gold), new THREE.Mesh(rimGeo, rim));
    mesh.visible = false;
    scene.add(mesh);
    pool.push({ mesh, active: false, box: new THREE.Box3() });
  }

  let timer = 0;

  function spawnLine() {
    const x = randomLane();
    const count = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < count; i++) {
      const coin = pool.find((c) => !c.active);
      if (!coin) return;
      coin.mesh.position.set(x, C.COIN_HEIGHT, C.SPAWN_Z - i * 4);
      coin.mesh.visible = true;
      coin.active = true;
    }
  }

  return {
    updateCollectibles(dt, playerBounds, state, onCollect) {
      timer += dt;
      if (timer >= SPAWN_EVERY) { timer = 0; spawnLine(); }

      for (const c of pool) {
        if (!c.active) continue;
        c.mesh.position.z += state.currentSpeed * dt;
        c.mesh.rotation.y += 4 * dt;
        c.mesh.updateMatrixWorld(true);
        c.box.setFromObject(c.mesh);
        if (playerBounds.intersectsBox(c.box)) {
          c.active = false; c.mesh.visible = false;
          onCollect?.();
        } else if (c.mesh.position.z > C.DESPAWN_Z) {
          c.active = false; c.mesh.visible = false;
        }
      }
    },
    resetCollectibles() {
      timer = 0;
      pool.forEach((c) => { c.active = false; c.mesh.visible = false; });
    },
  };
}
