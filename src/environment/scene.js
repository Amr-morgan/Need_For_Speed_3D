import * as THREE from 'three';

export function createScene() {
  const scene = new THREE.Scene();

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  document.body.appendChild(renderer.domElement);

  // Atmospheric fog (hides spawn horizon smoothly)
  const fog = new THREE.FogExp2(0x9ec5e8, 0.0038);
  scene.fog = fog;

  // Base lights controlled by setTimeOfDay
  const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x334155, 1.0);
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff4d6, 1.5);
  sunLight.position.set(25, 45, 25);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 2048;
  sunLight.shadow.mapSize.height = 2048;
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 220;
  sunLight.shadow.camera.left = -28;
  sunLight.shadow.camera.right = 28;
  sunLight.shadow.camera.top = 28;
  sunLight.shadow.camera.bottom = -120;
  scene.add(sunLight);

  // References for streetlamps (registered from environmentObjects.js)
  const streetLampGroups = [];
  function registerStreetLamps(lamps) {
    streetLampGroups.push(...lamps);
    setTimeOfDay(currentMode);
  }

  let currentMode = 'NIGHT';

  function setTimeOfDay(mode) {
    const normalized = mode === 'DAY' ? 'DAY' : 'NIGHT';
    currentMode = normalized;

    if (normalized === 'DAY') {
      // Bright daytime sky & warm sun
      scene.background = new THREE.Color(0x87ceeb);
      fog.color.setHex(0x9ec5e8);
      fog.density = 0.0036;

      hemiLight.color.setHex(0xffffff);
      hemiLight.groundColor.setHex(0x4b5563);
      hemiLight.intensity = 1.1;

      sunLight.color.setHex(0xfff5d6);
      sunLight.intensity = 1.75;
      sunLight.position.set(25, 50, 25);

      renderer.toneMappingExposure = 1.08;
    } else {
      // Twilight / Night sky (bright enough so car details pop)
      scene.background = new THREE.Color(0x283552);
      fog.color.setHex(0x36415e);
      fog.density = 0.0038;

      hemiLight.color.setHex(0x94a3b8);
      hemiLight.groundColor.setHex(0x334155);
      hemiLight.intensity = 1.25;

      sunLight.color.setHex(0xb8d4ff);
      sunLight.intensity = 1.15;
      sunLight.position.set(-15, 45, 20);

      renderer.toneMappingExposure = 1.25;
    }

    // Toggle streetlamp emissive bulbs, volumetric beams, light pools & point lights
    const isNight = normalized === 'NIGHT';
    for (const lamp of streetLampGroups) {
      if (lamp.bulbMat) {
        lamp.bulbMat.emissiveIntensity = isNight ? 2.5 : 0.0;
      }
      if (lamp.light) {
        lamp.light.visible = isNight;
      }
      if (lamp.glowMesh) {
        lamp.glowMesh.visible = isNight;
      }
      if (lamp.beamMesh) {
        lamp.beamMesh.visible = isNight;
      }
    }
  }

  // Apply default mode on startup
  setTimeOfDay(currentMode);

  return {
    scene,
    renderer,
    setTimeOfDay,
    registerStreetLamps,
    getTimeOfDay: () => currentMode,
  };
}