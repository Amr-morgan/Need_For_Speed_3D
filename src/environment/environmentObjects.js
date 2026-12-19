import * as THREE from 'three';
import { GAME_CONFIG } from '../config.js';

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

const sharedLightPoolTex = createLightPoolTexture();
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
  const pole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.16, poleHeight, 8),
    poleMat
  );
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
    opacity: 0.55,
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
      ctx.fillRect(
        padX + c * (winW + padX),
        padY + r * (winH + padY),
        winW,
        winH
      );
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}

export function createEnvironmentObjects(scene) {
  const roadWidth = GAME_CONFIG.ROAD_WIDTH ?? 18.0;
  const trackLength = GAME_CONFIG.TRACK_LENGTH ?? 1400;

  const envGroup = new THREE.Group();
  scene.add(envGroup);

  const streetLamps = [];

  // 1. Street Lamps every 38 units along both sides
  const lampSpacing = 38;
  for (let z = 20; z >= -trackLength; z -= lampSpacing) {
    [-1, 1].forEach((side) => {
      const lamp = createStreetLamp(side, roadWidth);
      lamp.group.position.z = z;
      envGroup.add(lamp.group);
      streetLamps.push(lamp);
    });
  }

  // 2. Roadside Trees (mix of pine & rounded low-poly)
  const treeSpacing = 22;
  for (let z = 30; z >= -trackLength; z -= treeSpacing) {
    [-1, 1].forEach((side, idx) => {
      const isPine = (Math.abs(Math.floor(z / treeSpacing)) + idx) % 2 === 0;
      const tree = isPine ? createPineTree() : createRoundedTree();
      const offsetX = roadWidth / 2 + 5.2 + Math.random() * 6.0;
      tree.position.set(side * offsetX, 0, z + (Math.random() * 6 - 3));
      const scale = 0.85 + Math.random() * 0.45;
      tree.scale.setScalar(scale);
      envGroup.add(tree);
    });
  }

  // 3. Background City Skyline Buildings
  const buildingSpacing = 45;
  const sharedTex = createBuildingTexture();
  const buildingMat = new THREE.MeshStandardMaterial({
    map: sharedTex,
    roughness: 0.85,
  });

  for (let z = -20; z >= -trackLength - 80; z -= buildingSpacing) {
    [-1, 1].forEach((side) => {
      const w = 12 + Math.random() * 14;
      const h = 22 + Math.random() * 48;
      const d = 12 + Math.random() * 14;
      const building = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), buildingMat);
      const offsetX = roadWidth / 2 + 24 + Math.random() * 20;
      building.position.set(side * offsetX, h / 2 - 0.1, z);
      envGroup.add(building);
    });
  }

  return {
    streetLamps,
    updateEnvObjects(dt, speed) {
      // Static props for v2.0 (true forward car movement along -Z)
    },
  };
}