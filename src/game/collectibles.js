import * as THREE from 'three';
import { laneX } from '../config.js';

const POOL_SIZE = 18;

export function createCollectibles(scene) {
  const discGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.14, 24).rotateZ(Math.PI / 2);
  const rimGeo = new THREE.TorusGeometry(0.4, 0.07, 8, 24).rotateY(Math.PI / 2);
  const gold = new THREE.MeshStandardMaterial({
    color: 0xffc400,
    emissive: 0xc77800,
    emissiveIntensity: 0.7,
    metalness: 0.7,
    roughness: 0.25,
  });
  const rim = new THREE.MeshStandardMaterial({
    color: 0xffe066,
    emissive: 0xd99100,
    emissiveIntensity: 0.6,
    metalness: 0.8,
    roughness: 0.2,
  });

  const pool = [];
  for (let i = 0; i < POOL_SIZE; i++) {
    const mesh = new THREE.Group();
    mesh.add(new THREE.Mesh(discGeo, gold), new THREE.Mesh(rimGeo, rim));
    mesh.visible = false;
    scene.add(mesh);
    pool.push(mesh);
  }

  return (g) => {
    for (let i = 0; i < pool.length; i++) {
      const mesh = pool[i],
        c = g.coins[g.coinIndex + i];
      mesh.visible = !!c && !c.taken && c.s < g.p.s + 300;
      if (mesh.visible) g.track.place(mesh, c.s, c.x, 1, g.time * 4);
    }
  };
}
export function coins(level) {
  const list = [];
  for (let s = 96, i = 0; s < level.length - 30; s += 125, i++) {
    for (let k = 0; k < 3; k++) list.push({ s: s + k * 6, x: laneX(level, [2, 0, 1, 3, 1][i % 5]) });
  }
  return list;
}
