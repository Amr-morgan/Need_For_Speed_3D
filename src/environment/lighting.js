import * as THREE from 'three';

export function setupLighting(scene) {
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x334155, 1.0);
  scene.add(hemiLight);
  const sunLight = new THREE.DirectionalLight(0xffffff, 1.5);
  sunLight.position.set(20, 40, 20);
  scene.add(sunLight);
  return { sunLight, hemiLight };
}