import * as THREE from 'three';

function createSkyscraperFacade(wallHex, litWindowHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = wallHex;
  ctx.fillRect(0, 0, 128, 256);

  for (let y = 10; y < 246; y += 16) {
    for (let x = 10; x < 118; x += 18) {
      ctx.fillStyle = Math.random() < 0.42 ? litWindowHex : '#141b24';
      ctx.fillRect(x, y, 10, 9);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createEnvironmentObjects(scene, trackLength = 900, roadWidth = 18) {
  const propsGroup = new THREE.Group();
  propsGroup.name = 'EnvironmentObjects';

  const towerMaterials = [
    new THREE.MeshStandardMaterial({
      map: createSkyscraperFacade('#1e293b', '#ffe8a3'),
      emissiveMap: createSkyscraperFacade('#000000', '#ffd166'),
      emissive: 0xffd166,
      emissiveIntensity: 0.65,
      roughness: 0.35,
      metalness: 0.6,
    }),
    new THREE.MeshStandardMaterial({
      map: createSkyscraperFacade('#2b3440', '#fff3b0'),
      emissiveMap: createSkyscraperFacade('#000000', '#ffe082'),
      emissive: 0xffe082,
      emissiveIntensity: 0.55,
      roughness: 0.45,
      metalness: 0.45,
    }),
  ];

  const poleMat = new THREE.MeshStandardMaterial({ color: 0x4a5568, metalness: 0.85, roughness: 0.25 });
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xfff3b0,
    emissive: 0xffb703,
    emissiveIntensity: 2.0,
  });

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d2817, roughness: 0.95 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x1f3d28, roughness: 0.9 });

  for (let z = 15; z > -trackLength + 30; z -= 14) {
    // 1. Highway Streetlights along the right shoulder every 42 units
    if (Math.abs(z - 15) % 42 === 0) {
      const lamp = new THREE.Group();
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.14, 7.6, 8), poleMat);
      pole.position.y = 3.8;
      pole.castShadow = true;

      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.08, 0.08), poleMat);
      arm.position.set(-1.2, 7.55, 0);

      const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.12, 0.24), bulbMat);
      bulb.position.set(-2.2, 7.48, 0);

      lamp.add(pole, arm, bulb);
      lamp.position.set(roadWidth / 2 + 1.8, 0.2, z);
      propsGroup.add(lamp);
    }

    // 2. Dense Pine Tree Line on both sides
    [-1, 1].forEach((side) => {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.35, 2.5, 7), trunkMat);
      trunk.position.y = 1.25;
      tree.add(trunk);

      [
        { r: 2.1, h: 3.2, y: 3.0 },
        { r: 1.65, h: 2.8, y: 4.8 },
        { r: 1.15, h: 2.4, y: 6.4 },
      ].forEach((tier) => {
        const cone = new THREE.Mesh(new THREE.ConeGeometry(tier.r, tier.h, 8), foliageMat);
        cone.position.y = tier.y;
        cone.castShadow = true;
        tree.add(cone);
      });

      const scale = 0.95 + Math.random() * 0.55;
      tree.scale.setScalar(scale);
      tree.position.set(
        side * (roadWidth / 2 + 4.2 + Math.random() * 3.5),
        0,
        z + (Math.random() * 4 - 2)
      );
      propsGroup.add(tree);
    });

    // 3. Illuminated Downtown Skyscrapers behind the left tree line
    if (Math.abs(z - 15) % 28 === 0) {
      const width = 10 + Math.random() * 6;
      const height = 22 + Math.random() * 28;
      const depth = 11 + Math.random() * 6;
      const mat = towerMaterials[Math.floor(Math.random() * towerMaterials.length)];

      const tower = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), mat);
      tower.position.set(
        -(roadWidth / 2 + 14 + Math.random() * 12),
        height / 2,
        z
      );
      tower.castShadow = true;
      propsGroup.add(tower);
    }
  }

  scene.add(propsGroup);
  return propsGroup;
}