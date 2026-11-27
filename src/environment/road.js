import * as THREE from 'three';

function createFinalAsphaltMaps() {
  const w = 512;
  const h = 512;
  const colorCanvas = document.createElement('canvas');
  const roughCanvas = document.createElement('canvas');
  colorCanvas.width = roughCanvas.width = w;
  colorCanvas.height = roughCanvas.height = h;

  const ctx = colorCanvas.getContext('2d');
  const rCtx = roughCanvas.getContext('2d');

  // Base dark tarmac
  ctx.fillStyle = '#1f2124';
  ctx.fillRect(0, 0, w, h);

  // Base roughness (matte dry asphalt)
  rCtx.fillStyle = 'rgb(215, 215, 215)';
  rCtx.fillRect(0, 0, w, h);

  // Damp/oil sheen patches (darker roughness = glossy sky reflection)
  for (let i = 0; i < 18; i++) {
    const px = Math.random() * w;
    const py = Math.random() * h;
    const rad = 40 + Math.random() * 90;
    const grad = rCtx.createRadialGradient(px, py, 5, px, py, rad);
    grad.addColorStop(0, 'rgba(65, 65, 65, 0.75)');
    grad.addColorStop(1, 'rgba(215, 215, 215, 0)');
    rCtx.fillStyle = grad;
    rCtx.fillRect(0, 0, w, h);
  }

  // Micro-stone aggregate grain
  for (let i = 0; i < 20000; i++) {
    const x = Math.random() * w;
    const y = Math.random() * h;
    ctx.fillStyle = Math.random() > 0.5 ? '#2a2d32' : '#151618';
    ctx.fillRect(x, y, 2, 2);
  }

  // Solid yellow outer shoulder lines + dashed white lane dividers
  ctx.fillStyle = '#e5a900';
  ctx.fillRect(18, 0, 9, h);
  ctx.fillRect(w - 27, 0, 9, h);

  ctx.fillStyle = '#f1f3f5';
  [175, 337].forEach((lx) => {
    ctx.fillRect(lx - 4, 24, 8, 175);
    ctx.fillRect(lx - 4, 280, 8, 175);
  });

  const map = new THREE.CanvasTexture(colorCanvas);
  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  [map, roughnessMap].forEach((t) => {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(1, 70);
    t.anisotropy = 16;
  });
  map.colorSpace = THREE.SRGBColorSpace;

  return { map, roughnessMap };
}

function createHighwaySignTexture(text) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#0b5d3b';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRoad(scene, trackLength = 900, roadWidth = 18) {
  const roadGroup = new THREE.Group();
  roadGroup.name = 'RoadGroup';

  // 1. Damp/Dry PBR Asphalt Road
  const { map, roughnessMap } = createFinalAsphaltMaps();
  const roadMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(roadWidth, trackLength),
    new THREE.MeshStandardMaterial({
      map,
      roughnessMap,
      bumpMap: roughnessMap,
      bumpScale: 0.03,
      roughness: 0.85,
      metalness: 0.12,
    })
  );
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, -trackLength / 2 + 20);
  roadMesh.receiveShadow = true;
  roadGroup.add(roadMesh);

  // 2. Reflective Cat's-Eye Road Studs along lane lines (InstancedMesh for 60 FPS)
  const studGeo = new THREE.BoxGeometry(0.18, 0.05, 0.25);
  const studMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffd166,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  const studCount = Math.floor(trackLength / 10) * 2;
  const studs = new THREE.InstancedMesh(studGeo, studMat, studCount);
  const dummy = new THREE.Object3D();
  let sIdx = 0;
  for (let z = 15; z > -trackLength + 25; z -= 10) {
    [-roadWidth / 6, roadWidth / 6].forEach((lx) => {
      dummy.position.set(lx, 0.025, z);
      dummy.updateMatrix();
      studs.setMatrixAt(sIdx++, dummy.matrix);
    });
  }
  roadGroup.add(studs);

  // 3. Concrete Sidewalks & Grass Verge
  const walkGeo = new THREE.BoxGeometry(3.4, 0.2, trackLength);
  const walkMat = new THREE.MeshStandardMaterial({ color: 0x8a9199, roughness: 0.88 });
  [-1, 1].forEach((side) => {
    const walk = new THREE.Mesh(walkGeo, walkMat);
    walk.position.set(side * (roadWidth / 2 + 1.7), 0.1, -trackLength / 2 + 20);
    walk.receiveShadow = true;
    roadGroup.add(walk);
  });

  const groundMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(1100, trackLength + 400),
    new THREE.MeshStandardMaterial({ color: 0x344e41, roughness: 0.98 })
  );
  groundMesh.rotation.x = -Math.PI / 2;
  groundMesh.position.set(0, -0.02, -trackLength / 2 + 20);
  groundMesh.receiveShadow = true;
  roadGroup.add(groundMesh);

  // 4. Metallic W-Beam Guardrails + Instanced Support Posts
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xd8e2dc,
    metalness: 0.85,
    roughness: 0.25,
  });
  const railGeo = new THREE.BoxGeometry(0.18, 0.36, trackLength);
  const postGeo = new THREE.BoxGeometry(0.16, 0.85, 0.16);
  const postCount = Math.floor(trackLength / 6);
  const posts = new THREE.InstancedMesh(postGeo, railMat, postCount * 2);
  posts.castShadow = true;

  let pIdx = 0;
  [-1, 1].forEach((side) => {
    const xPos = side * (roadWidth / 2 + 0.35);
    const beam = new THREE.Mesh(railGeo, railMat);
    beam.position.set(xPos, 0.62, -trackLength / 2 + 20);
    beam.castShadow = true;
    roadGroup.add(beam);

    for (let i = 0; i < postCount; i++) {
      dummy.position.set(xPos + side * 0.12, 0.42, 18 - i * 6);
      dummy.updateMatrix();
      posts.setMatrixAt(pIdx++, dummy.matrix);
    }
  });
  roadGroup.add(posts);

  // 5. Overhead Highway Sign Gantries along the route
  const gantryPositions = [-220, -520];
  const gantryLabels = ['DOWNTOWN EXPRESSWAY  |  2 KM', 'FINISH LINE AHEAD  |  500 M'];
  gantryPositions.forEach((gz, i) => {
    const gantry = createHighwayGantry(roadWidth, gantryLabels[i], railMat);
    gantry.position.set(0, 0, gz);
    roadGroup.add(gantry);
  });

  // 6. Illuminated Steel Truss Finish Line Arch
  const finishZ = -trackLength + 60;
  const archGroup = createSteelTrussFinishArch(roadWidth, railMat);
  archGroup.position.set(0, 0, finishZ);
  roadGroup.add(archGroup);

  scene.add(roadGroup);
  return { roadGroup, finishZ, roadWidth, trackLength };
}

function createHighwayGantry(roadWidth, labelText, steelMat) {
  const gantry = new THREE.Group();
  const pillarGeo = new THREE.CylinderGeometry(0.22, 0.28, 7.2, 12);

  [-1, 1].forEach((side) => {
    const pillar = new THREE.Mesh(pillarGeo, steelMat);
    pillar.position.set(side * (roadWidth / 2 + 0.6), 3.6, 0);
    pillar.castShadow = true;
    gantry.add(pillar);
  });

  const beam = new THREE.Mesh(new THREE.BoxGeometry(roadWidth + 1.6, 0.35, 0.35), steelMat);
  beam.position.set(0, 6.8, 0);
  gantry.add(beam);

  const signBoard = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth * 0.65, 1.5, 0.15),
    new THREE.MeshStandardMaterial({
      map: createHighwaySignTexture(labelText),
      roughness: 0.35,
    })
  );
  signBoard.position.set(0, 6.8, 0.22);
  gantry.add(signBoard);

  return gantry;
}

function createSteelTrussFinishArch(roadWidth, steelMat) {
  const arch = new THREE.Group();
  const height = 7.6;
  const span = roadWidth + 1.8;

  // Left & right open-truss support towers
  const chordGeo = new THREE.CylinderGeometry(0.1, 0.1, height, 8);
  [-1, 1].forEach((side) => {
    const baseX = side * (span / 2);
    [-0.45, 0.45].forEach((offsetX) => {
      [-0.45, 0.45].forEach((offsetZ) => {
        const leg = new THREE.Mesh(chordGeo, steelMat);
        leg.position.set(baseX + offsetX, height / 2, offsetZ);
        leg.castShadow = true;
        arch.add(leg);
      });
    });
  });

  // Top horizontal truss chords
  const topChordGeo = new THREE.BoxGeometry(span + 1.0, 0.16, 0.16);
  [height - 1.2, height].forEach((y) => {
    [-0.45, 0.45].forEach((z) => {
      const chord = new THREE.Mesh(topChordGeo, steelMat);
      chord.position.set(0, y, z);
      chord.castShadow = true;
      arch.add(chord);
    });
  });

  // Glowing LED "FINISH" Center Display Board
  const signCanvas = document.createElement('canvas');
  signCanvas.width = 512;
  signCanvas.height = 128;
  const ctx = signCanvas.getContext('2d');
  ctx.fillStyle = '#0d1117';
  ctx.fillRect(0, 0, 512, 128);

  const sq = 16;
  for (let y = 16; y < 112; y += sq) {
    for (let x = 20; x < 116; x += sq) {
      ctx.fillStyle = ((x + y) / sq) % 2 === 0 ? '#ffffff' : '#111111';
      ctx.fillRect(x, y, sq, sq);
      ctx.fillRect(x + 376, y, sq, sq);
    }
  }

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 58px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('FINISH', 256, 66);

  const ledTex = new THREE.CanvasTexture(signCanvas);
  ledTex.colorSpace = THREE.SRGBColorSpace;

  const ledBoard = new THREE.Mesh(
    new THREE.BoxGeometry(roadWidth * 0.55, 1.35, 0.95),
    new THREE.MeshStandardMaterial({
      map: ledTex,
      emissiveMap: ledTex,
      emissive: 0xffffff,
      emissiveIntensity: 1.1,
      roughness: 0.2,
    })
  );
  ledBoard.position.set(0, height - 0.6, 0);
  arch.add(ledBoard);

  return arch;
}