import * as THREE from 'three';

export function setupLighting(scene) {
  // 1. Hemisphere Light (Sky & Ground bounce fill)
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 0.85);
  scene.add(hemiLight);

  // 2. Main Directional Sun / Moon Light with crisp Shadows
  const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.45);
  sunLight.position.set(25, 45, 25);
  sunLight.castShadow = true;

  // Shadow map quality & orthographic frustum matching the 4-lane highway
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 220;
  sunLight.shadow.camera.left = -28;
  sunLight.shadow.camera.right = 28;
  sunLight.shadow.camera.top = 28;
  sunLight.shadow.camera.bottom = -28;
  sunLight.shadow.bias = -0.0005;

  sunLight.shadow.normalBias = 0.035;
  scene.add(sunLight, sunLight.target);

  // 3. Subtle cool rim/back light so the player car's silhouette pops in NIGHT mode
  const rimLight = new THREE.DirectionalLight(0x60a5fa, 0.45);
  rimLight.position.set(-15, 18, -30);
  scene.add(rimLight);

  function updateLightingMode(mode) {
    if (mode === 'DAY') {
      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0x4b5563);
      hemiLight.intensity = 1.0;

      sunLight.color.setHex(0xfff5d6);
      sunLight.intensity = 2.25;
      sunLight.position.set(25, 50, 25);

      rimLight.intensity = 0.25;
    } else {
      // NIGHT mode
      hemiLight.color.setHex(0x94a3b8);
      hemiLight.groundColor.setHex(0x334155);
      hemiLight.intensity = 1.25;

      sunLight.color.setHex(0xb8d4ff);
      sunLight.intensity = 0.64;
      sunLight.position.set(-15, 45, 20);

      rimLight.intensity = 0.55;
    }
  }

  return { sunLight, hemiLight, rimLight, updateLightingMode };
}
