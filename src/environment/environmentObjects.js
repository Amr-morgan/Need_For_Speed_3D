import * as THREE from 'three';

// Helper: Soft radial gradient texture for the road light pool
function createLightPoolTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255, 223, 158, 0.45)');
  grad.addColorStop(0.5, 'rgba(255, 210, 125, 0.14)');
  grad.addColorStop(1, 'rgba(255, 210, 125, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}

// Helper: Soft vertical gradient texture for the volumetric light cone
function createBeamTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255, 232, 175, 0.42)');
  grad.addColorStop(0.6, 'rgba(255, 218, 140, 0.12)');
  grad.addColorStop(1, 'rgba(255, 218, 140, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 128);
  return new THREE.CanvasTexture(canvas);
}

export const sharedLightPoolTex = createLightPoolTexture();
const sharedBeamTex = createBeamTexture();

function createPineTree() {
  const group = new THREE.Group();

  const trunkGeo = new THREE.CylinderGeometry(0.28, 0.38, 2.2, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.1;
  trunk.castShadow = true;
  group.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({
    color: 0x2f6b3c,
    roughness: 0.85,
    flatShading: true,
  });

  const tiers = [
    { radius: 2.1, height: 3.0, y: 3.2 },
    { radius: 1.6, height: 2.6, y: 4.9 },
    { radius: 1.1, height: 2.2, y: 6.4 },
  ];

  tiers.forEach((t) => {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(t.radius, t.height, 7), foliageMat);
    cone.position.y = t.y;
    cone.castShadow = true;
    group.add(cone);
  });

  return group;
}

function createRoundedTree() {
  const group = new THREE.Group();

  const trunkGeo = new THREE.CylinderGeometry(0.26, 0.36, 2.6, 6);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = 1.3;
  trunk.castShadow = true;
  group.add(trunk);

  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x4b8b3b,
    roughness: 0.85,
    flatShading: true,
  });

  const mainCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.9, 0), crownMat);
  mainCrown.position.y = 3.8;
  mainCrown.castShadow = true;
  group.add(mainCrown);

  const sideCrown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.25, 0), crownMat);
  sideCrown.position.set(1.1, 3.2, 0.4);
  sideCrown.castShadow = true;
  group.add(sideCrown);

  return group;
}

function createStreetLamp(side, roadWidth) {
  // side: -1 for left, +1 for right
  const group = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.6,
    roughness: 0.4,
  });

  const poleHeight = 8.4;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, poleHeight, 8), poleMat);
  pole.position.y = poleHeight / 2;
  pole.castShadow = true;
  group.add(pole);

  // Horizontal arm pointing inward toward the road
  const armLength = 2.8;
  const arm = new THREE.Mesh(new THREE.BoxGeometry(armLength, 0.16, 0.16), poleMat);
  arm.position.set(-side * (armLength / 2), poleHeight - 0.15, 0);
  group.add(arm);

  // Emissive bulb
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3c4,
    emissive: 0xffd27d,
    emissiveIntensity: 2.5,
    roughness: 0.2,
  });
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.18, 0.45), bulbMat);
  bulb.position.set(-side * armLength, poleHeight - 0.3, 0);
  group.add(bulb);

  // Volumetric light cone beam
  const beamHeight = poleHeight - 0.35;
  const beamGeo = new THREE.ConeGeometry(3.4, beamHeight, 16, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    map: sharedBeamTex,
    transparent: true,
    opacity: 0.19,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const beamMesh = new THREE.Mesh(beamGeo, beamMat);
  beamMesh.position.set(-side * armLength, beamHeight / 2, 0);
  group.add(beamMesh);

  // Soft radial light pool on the road surface
  const poolGeo = new THREE.PlaneGeometry(8.5, 8.5);
  const poolMat = new THREE.MeshBasicMaterial({
    map: sharedLightPoolTex,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const glowMesh = new THREE.Mesh(poolGeo, poolMat);
  glowMesh.rotation.x = -Math.PI / 2;
  glowMesh.position.set(-side * armLength, 0.03, 0);
  group.add(glowMesh);

  const lampX = side * (roadWidth / 2 + 1.5);
  group.position.set(lampX, 0, 0);

  return { group, bulbMat, glowMesh, beamMesh, light: null };
}

function createBuildingTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  const cols = 4;
  const rows = 10;
  const padX = 12;
  const padY = 10;
  const winW = (canvas.width - padX * (cols + 1)) / cols;
  const winH = (canvas.height - padY * (rows + 1)) / rows;

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const lit = Math.random() > 0.35;
      ctx.fillStyle = lit ? '#fde68a' : '#1e293b';
      ctx.fillRect(padX + c * (winW + padX), padY + r * (winH + padY), winW, winH);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

import { batch } from './road.js';
export function createEnvironmentObjects(scene, track) {
  const { width, length } = track.level;
  const trees = [createPineTree(), createRoundedTree()];
  const lamps = [createStreetLamp(-1, width), createStreetLamp(1, width)];
  const tex = createBuildingTexture();
  tex.colorSpace = THREE.SRGBColorSpace;
  const facade = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex });
  const building = new THREE.Mesh(new THREE.BoxGeometry(), facade);
  const peak = new THREE.Mesh(
    new THREE.ConeGeometry(1, 1, 8),
    new THREE.MeshStandardMaterial({ color: 0x536579, flatShading: true }),
  );
  const chunks = [];
  for (let start = -40; start < length + 600; start += 240) {
    const chunk = new THREE.Group();
    scene.add(chunk);
    chunks.push({ chunk, start });
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1,
        lights = [],
        plants = [],
        city = [],
        mountains = [];
      for (let j = 0; j < 6; j++) {
        const s = start + 40 * j + 20;
        lights.push([s, 0]);
        for (let k = 0; k < 3; k++)
          plants.push([
            s + k * 13,
            side * (width / 2 + 4 + Math.random() * 9),
            0,
            0.72 + Math.random() * 0.85,
          ]);
        if ((s % 800 < 320 || length === 4000) && j % 2 === 0) {
          const h = 20 + Math.random() * 53;
          city.push([s, side * (38 + Math.random() * 19), h / 2, 18, h, 24]);
        }
        if (j % 3 === 0) mountains.push([s, side * 155, 0, 88, 90 + Math.random() * 175, 95]);
      }
      batch(chunk, lamps[i].group, lights, track);
      batch(chunk, trees[i], plants, track);
      if (city.length) batch(chunk, building, city, track);
      batch(chunk, peak, mountains, track);
    }
  }
  return {
    mode(night) {
      facade.emissive.setHex(night ? 0xffcb88 : 0);
      for (const lamp of lamps) {
        lamp.bulbMat.emissiveIntensity = night ? 3 : 0;
        lamp.glowMesh.material.visible = lamp.beamMesh.material.visible = night;
      }
    },
    update(s) {
      for (const c of chunks) c.chunk.visible = c.start < s + 480 && c.start > s - 300;
    },
  };
}
