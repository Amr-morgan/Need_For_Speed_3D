import * as THREE from 'three';
import { GAME_CONFIG } from '../config.js';

function createArchway(labelText, zPosition, roadWidth, isFinish = false) {
  const group = new THREE.Group();
  const halfWidth = roadWidth / 2 + 1.2;
  const pillarHeight = 8.5;

  const pillarMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.6,
    metalness: 0.3,
  });

  // Left & Right Pillars
  const pillarGeo = new THREE.BoxGeometry(0.9, pillarHeight, 0.9);
  const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
  leftPillar.position.set(-halfWidth, pillarHeight / 2, 0);
  leftPillar.castShadow = true;
  leftPillar.receiveShadow = true;

  const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
  rightPillar.position.set(halfWidth, pillarHeight / 2, 0);
  rightPillar.castShadow = true;
  rightPillar.receiveShadow = true;

  group.add(leftPillar, rightPillar);

  // Banner Canvas Texture
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  if (isFinish) {
    // Checkered background for FINISH gate
    const size = 32;
    for (let y = 0; y < canvas.height; y += size) {
      for (let x = 0; x < canvas.width; x += size) {
        ctx.fillStyle = ((x / size + y / size) % 2 === 0) ? '#ffffff' : '#111827';
        ctx.fillRect(x, y, size, size);
      }
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(96, 22, 320, 84);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  }

  ctx.fillStyle = isFinish ? '#facc15' : '#ffffff';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, canvas.width / 2, canvas.height / 2 + 2);

  const bannerTex = new THREE.CanvasTexture(canvas);
  const bannerGeo = new THREE.BoxGeometry(halfWidth * 2 + 0.9, 2.2, 0.7);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.4,
    emissive: isFinish ? new THREE.Color(0x222200) : new THREE.Color(0x0b1f33),
  });

  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, pillarHeight - 0.6, 0);
  banner.castShadow = true;
  group.add(banner);

  group.position.z = zPosition;
  return group;
}

export function createRoad(scene) {
  const roadWidth = GAME_CONFIG.ROAD_WIDTH ?? 18.0;
  const trackLength = GAME_CONFIG.TRACK_LENGTH ?? 1400;
  const finishZ = -trackLength + 60;

  const roadGroup = new THREE.Group();
  scene.add(roadGroup);

  // Road Center Z spans from +120 behind start to -trackLength - 120 ahead
  const totalLength = trackLength + 240;
  const centerZ = -trackLength / 2;

  // 1. Main Asphalt Surface
  const roadGeo = new THREE.PlaneGeometry(roadWidth, totalLength);
  const roadMat = new THREE.MeshStandardMaterial({
    color: 0x3b4454,
    roughness: 0.85,
    metalness: 0.05,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, centerZ);
  roadMesh.receiveShadow = true;
  roadGroup.add(roadMesh);

  // 2. Roadside Grass Ground
  const groundGeo = new THREE.PlaneGeometry(240, totalLength + 100);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x3b5c34,
    roughness: 1.0,
  });
  const groundMesh = new THREE.Mesh(groundGeo, groundMat);
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(0, -0.04, centerZ);
  groundMesh.receiveShadow = true;
  roadGroup.add(groundMesh);

  // 3. Solid Yellow Outer Shoulder Lines (exact equal 4-lane math)
  const shoulderOffset = roadWidth / 2 - 0.4;
  const usableWidth = shoulderOffset * 2;
  const trueLaneWidth = usableWidth / 4;

  const yellowMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
  const shoulderGeo = new THREE.PlaneGeometry(0.24, totalLength);

  [-shoulderOffset, shoulderOffset].forEach((xPos) => {
    const line = new THREE.Mesh(shoulderGeo, yellowMat);
    line.rotation.x = -Math.PI / 2;
    line.position.set(xPos, 0.02, centerZ);
    roadGroup.add(line);
  });

  // 4. Three Dashed White Lane Dividers (100% Equal Lanes)
  const dividerXPositions = [-trueLaneWidth, 0, trueLaneWidth];
  const dashLength = 4.2;
  const dashGap = 4.8;
  const dashStep = dashLength + dashGap;
  const numDashes = Math.floor(totalLength / dashStep);

  const dashGeo = new THREE.PlaneGeometry(0.2, dashLength);
  const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });

  dividerXPositions.forEach((xPos) => {
    const instancedDashes = new THREE.InstancedMesh(dashGeo, whiteMat, numDashes);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < numDashes; i++) {
      const zPos = 100 - i * dashStep;
      dummy.position.set(xPos, 0.02, zPos);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.updateMatrix();
      instancedDashes.setMatrixAt(i, dummy.matrix);
    }
    instancedDashes.instanceMatrix.needsUpdate = true;
    roadGroup.add(instancedDashes);
  });

  // 5. Alternating Red & White Jersey Barriers along both edges
  const barrierLength = 4.0;
  const barrierCountPerSide = Math.ceil(totalLength / barrierLength);
  const barrierGeo = new THREE.BoxGeometry(0.65, 1.05, barrierLength - 0.08);
  const redMat = new THREE.MeshStandardMaterial({ color: 0xc93b3b, roughness: 0.75 });
  const whiteBarrierMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.75 });

  const barrierX = roadWidth / 2 + 0.45;
  const redInst = new THREE.InstancedMesh(barrierGeo, redMat, barrierCountPerSide);
  const whiteInst = new THREE.InstancedMesh(barrierGeo, whiteBarrierMat, barrierCountPerSide);
  const dummy = new THREE.Object3D();
  let rIdx = 0;
  let wIdx = 0;

  for (let i = 0; i < barrierCountPerSide; i++) {
    const zPos = 110 - i * barrierLength;
    const isRed = i % 2 === 0;

    [-barrierX, barrierX].forEach((xPos) => {
      dummy.position.set(xPos, 0.52, zPos);
      dummy.rotation.set(0, 0, 0);
      dummy.updateMatrix();
      if (isRed && rIdx < barrierCountPerSide) {
        redInst.setMatrixAt(rIdx++, dummy.matrix);
      } else if (!isRed && wIdx < barrierCountPerSide) {
        whiteInst.setMatrixAt(wIdx++, dummy.matrix);
      }
    });
  }
  redInst.instanceMatrix.needsUpdate = true;
  whiteInst.instanceMatrix.needsUpdate = true;
  roadGroup.add(redInst, whiteInst);

  // 6. START & FINISH Archways
  const startArch = createArchway('START', 0, roadWidth, false);
  const finishArch = createArchway('FINISH', finishZ, roadWidth, true);
  roadGroup.add(startArch, finishArch);

  return {
    finishZ,
    updateRoad(dt, speed) {
      // Static road mesh for v2.0 (true forward car movement along -Z)
    },
  };
}