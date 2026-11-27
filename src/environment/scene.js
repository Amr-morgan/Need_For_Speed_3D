import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export function createScene(renderer) {
  const scene = new THREE.Scene();

  // 1. Atmospheric Horizon Haze
  scene.fog = new THREE.FogExp2(0xc9dff2, 0.0035);

  // 2. Image-Based Lighting (IBL) so metallic guardrails & cars reflect the sky
  if (renderer) {
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environmentIntensity = 0.45;
  }

  // 3. Golden-Hour / Sunset-Tinted Sky Dome Shader
  const skyGeo = new THREE.SphereGeometry(550, 32, 16);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x163d6e) },
      horizonColor: { value: new THREE.Color(0xe6eef8) },
      sunGlowColor: { value: new THREE.Color(0xffe5b4) },
      bottomColor: { value: new THREE.Color(0x3a4d39) },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 horizonColor;
      uniform vec3 sunGlowColor;
      uniform vec3 bottomColor;
      varying vec3 vWorldPosition;
      void main() {
        vec3 dir = normalize(vWorldPosition);
        float h = dir.y;
        vec3 col = mix(horizonColor, topColor, pow(max(h, 0.0), 0.5));
        float horizonBand = 1.0 - smoothstep(0.0, 0.18, abs(h));
        col = mix(col, sunGlowColor, horizonBand * 0.35);
        col = mix(bottomColor, col, smoothstep(-0.08, 0.01, h));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  scene.add(new THREE.Mesh(skyGeo, skyMat));
  return scene;
}