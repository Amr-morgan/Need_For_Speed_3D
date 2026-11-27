import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { createScene } from './environment/scene.js';
import { createRoad } from './environment/road.js';
import { createEnvironmentObjects } from './environment/environmentObjects.js';

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.appendChild(renderer.domElement);

const scene = createScene(renderer);

const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 650);
camera.position.set(0, 4.5, 16);

// Golden-hour directional sun + hemisphere fill
const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x3a4d39, 0.7);
const sunLight = new THREE.DirectionalLight(0xffdfb0, 1.8);
sunLight.position.set(35, 28, -40);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
scene.add(hemiLight, sunLight);

// Build road & cityscape environment
const { roadWidth, trackLength } = createRoad(scene, 900, 18);
createEnvironmentObjects(scene, trackLength, roadWidth);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 2.5, -25);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function animate() {
  requestAnimationFrame(animate);
  controls.update();
  renderer.render(scene, camera);
}
animate();