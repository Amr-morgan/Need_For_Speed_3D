import * as THREE from 'three';
import { GAME_CONFIG } from '../config.js';

export const randomLane = () =>
  GAME_CONFIG.LANE_POSITIONS[Math.floor(Math.random() * GAME_CONFIG.LANE_POSITIONS.length)];

export const randomRange = (min, max) => min + Math.random() * (max - min);

export const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

export function shrinkBox(box, factor = GAME_CONFIG.COLLIDER_SHRINK_FACTOR) {
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3()).multiplyScalar(factor);
  return new THREE.Box3().setFromCenterAndSize(center, size);
}

export const formatNumber = (n) => Math.floor(n).toLocaleString('en-US');
