import * as THREE from 'three';
import { GAME_CONFIG } from '../config.js';

export function createRoad(scene) {
  const geo = new THREE.PlaneGeometry(GAME_CONFIG.ROAD_WIDTH, 240);
  const mat = new THREE.MeshStandardMaterial({ color: 0x334155 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.rotation.x = -Math.PI / 2;
  scene.add(mesh);
  return { updateRoad(dt, speed) {} };
}