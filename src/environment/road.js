import * as THREE from 'three';

function createArchway(labelText, zPosition, roadWidth, isFinish = false) {
  const group = new THREE.Group();
  const halfWidth = roadWidth / 2 + 1.2;
  const pillarHeight = 6.5;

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
        ctx.fillStyle = (x / size + y / size) % 2 === 0 ? '#ffffff' : '#111827';
        ctx.fillRect(x, y, size, size);
      }
    }
    ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
    ctx.fillRect(96, 22, 320, 84);
  } else {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#ff5326';
    ctx.lineWidth = 8;
    ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);
  }

  ctx.fillStyle = isFinish ? '#facc15' : '#ffffff';
  ctx.font = 'bold 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(labelText, canvas.width / 2, canvas.height / 2 + 2);

  const bannerTex = new THREE.CanvasTexture(canvas);
  bannerTex.colorSpace = THREE.SRGBColorSpace;
  const bannerGeo = new THREE.BoxGeometry(halfWidth * 2 + 0.9, 2.2, 0.7);
  const bannerMat = new THREE.MeshStandardMaterial({
    map: bannerTex,
    roughness: 0.4,
    emissiveMap: bannerTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.65,
  });

  const banner = new THREE.Mesh(bannerGeo, bannerMat);
  banner.position.set(0, pillarHeight - 0.6, 0);
  banner.castShadow = true;
  group.add(banner);

  group.position.z = zPosition;
  return group;
}

import { laneX } from '../config.js';
export function batch(parent, template, poses, track) {
  const dummy = new THREE.Object3D(),
    matrix = new THREE.Matrix4();
  template.updateMatrixWorld(true);
  template.traverse((node) => {
    if (!node.isMesh) return;
    const inst = new THREE.InstancedMesh(node.geometry, node.material, poses.length);
    inst.castShadow = node.castShadow;
    for (let i = 0; i < poses.length; i++) {
      const [s, x, y = 0, w = 1, h = w, d = w] = poses[i];
      track.place(dummy, s, x, y);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      inst.setMatrixAt(i, matrix.multiplyMatrices(dummy.matrix, node.matrixWorld));
    }
    parent.add(inst);
  });
}
function asphalt() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const c = canvas.getContext('2d'),
    image = c.createImageData(1024, 1024);
  for (let i = 0; i < image.data.length; i += 4) {
    const n = 63 + Math.random() * 33 + 5 * Math.sin((i % 4096) * 0.013);
    image.data[i] = n;
    image.data[i + 1] = n + 3;
    image.data[i + 2] = n + 9;
    image.data[i + 3] = 255;
  }
  c.putImageData(image, 0, 0);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
export function createRoad(scene, track) {
  const { width, length } = track.level;
  const road = new THREE.PlaneGeometry(width, length + 720, 1, (length + 720) / 2);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < road.attributes.position.count; i++) {
    const s = length + 660 - 2 * Math.floor(i / 2);
    track.place(dummy, s, ((i % 2) - 0.5) * width);
    road.attributes.position.setXYZ(i, ...dummy.position.toArray());
    road.attributes.uv.setXY(i, i % 2, s / 16);
  }
  road.computeVertexNormals();
  const surface = new THREE.Mesh(
    road,
    new THREE.MeshStandardMaterial({ map: asphalt(), roughness: 0.76 }),
  );
  surface.receiveShadow = true;
  scene.add(surface);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(1200, length + 1200),
    new THREE.MeshStandardMaterial({ color: 0x4a6442 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(0, -0.06, -length / 2);
  ground.receiveShadow = true;
  scene.add(ground);
  const white = new THREE.MeshBasicMaterial({ color: 0xeeeeea });
  const unit = new THREE.BoxGeometry();
  const line = new THREE.Mesh(unit, white);
  const stripes = [],
    rails = [[], []],
    yellow = [];
  for (let s = -54; s < length + 640; s += 2) {
    for (const side of [-1, 1]) {
      yellow.push([s, side * (width / 2 - 0.5), 0.014, 0.16, 0.017, 2.14]);
      if (s % 4 === 0)
        rails[Math.abs(s / 4) % 2].push([s, side * (width / 2 + 0.29), 0.48, 0.58, 0.96, 3.99]);
    }
    if (s % 10 === 0)
      for (let k = -1; k <= 1; k++) stripes.push([s, (k * (width - 1)) / 4, 0.018, 0.18, 0.016, 4.2]);
  }
  for (let i = 0; i < 4; i++) {
    const x = laneX(track.level, i);
    for (let s = -22; s < 4; s += 7) {
      stripes.push([s + 3, x, 0.02, 3, 0.025, 0.15]);
      for (const a of [-1.5, 1.5]) stripes.push([s + 2.4, x + a, 0.02, 0.13, 0.025, 1.3]);
    }
  }
  stripes.push([9, 0, 0.025, width, 0.02, 0.5]);
  const checks = [[], []];
  for (let i = 0; i < 32; i++)
    for (let j = -1; j <= 1; j++)
      checks[(i + j + 1) % 2].push([
        length + j * 0.6,
        ((i + 0.5) / 32 - 0.5) * width,
        0.03,
        width / 32,
        0.03,
        0.6,
      ]);
  batch(scene, line, stripes.concat(checks[0]), track);
  batch(scene, new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color: 0x13151a })), checks[1], track);
  batch(scene, new THREE.Mesh(unit, new THREE.MeshBasicMaterial({ color: 0xffbd44 })), yellow, track);
  rails.forEach((poses, i) =>
    batch(
      scene,
      new THREE.Mesh(unit, new THREE.MeshStandardMaterial({ color: i ? 0xd63c22 : 0xdfdfdf })),
      poses,
      track,
    ),
  );
  // Distance boards are fixed to the outer shoulder every half kilometre.
  const post = new THREE.MeshStandardMaterial({ color: 0x657384 });
  for (let s = 500; s < length; s += 500) {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 96;
    const c = canvas.getContext('2d');
    c.fillStyle = '#094a46';
    c.fillRect(0, 0, 256, 96);
    c.strokeStyle = 'white';
    c.lineWidth = 5;
    c.strokeRect(4, 4, 248, 88);
    c.font = 'bold 44px sans-serif';
    c.textAlign = 'center';
    c.fillStyle = 'white';
    c.fillText((length - s) / 1000 + ' KM', 128, 63);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    const board = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 1.2),
      new THREE.MeshBasicMaterial({ map }),
    );
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 3, 0.14), post);
    scene.add(track.place(board, s, width / 2 + 2, 3), track.place(pole, s + 0.1, width / 2 + 2, 1.5));
  }
  scene.add(
    track.place(createArchway('START', 0, width), 9),
    track.place(createArchway('FINISH', 0, width, true), length),
  );
}
