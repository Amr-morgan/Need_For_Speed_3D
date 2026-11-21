import * as THREE from 'three';
import { GAME_CONFIG } from '../config.js';

export function createPlayer(scene) {
  const geo = new THREE.BoxGeometry(
    GAME_CONFIG.PLAYER_SIZE.width,
    GAME_CONFIG.PLAYER_SIZE.height,
    GAME_CONFIG.PLAYER_SIZE.length
  );
  const mat = new THREE.MeshStandardMaterial({ color: 0x10b981 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, GAME_CONFIG.PLAYER_SIZE.height / 2, 0);
  scene.add(mesh);
  const bounds = new THREE.Box3();
  return {
    mesh,
    updatePlayer(dt, input, state) {},
    getPlayerBounds() { return bounds.setFromObject(mesh); },
    resetPlayer() { mesh.position.set(0, GAME_CONFIG.PLAYER_SIZE.height / 2, 0); }
  };
}