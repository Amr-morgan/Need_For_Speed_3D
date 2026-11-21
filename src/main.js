import * as THREE from 'three';
import { GAME_CONFIG } from './config.js';
import { createScene } from './environment/scene.js';
import { setupLighting } from './environment/lighting.js';
import { createRoad } from './environment/road.js';
import { createEnvironmentObjects } from './environment/environmentObjects.js';
import { createPlayer } from './player/player.js';
import { createControls } from './player/controls.js';
import { createFollowCamera } from './player/camera.js';
import { createTrafficSystem } from './game/traffic.js';
import { createCollectibles } from './game/collectibles.js';
import { createGameManager } from './game/gameManager.js';
import { createHUD } from './ui/hud.js';
import { createMenu } from './ui/menu.js';

const { scene, renderer } = createScene();
const camera = new THREE.PerspectiveCamera(
  GAME_CONFIG.CAMERA_FOV_BASE,
  window.innerWidth / window.innerHeight,
  0.1,
  300
);
setupLighting(scene);

const road = createRoad(scene);
const envObjects = createEnvironmentObjects(scene);
const player = createPlayer(scene);
const controls = createControls();
const followCam = createFollowCamera(camera, player.mesh);
const traffic = createTrafficSystem(scene);
const collectibles = createCollectibles(scene);
const hud = createHUD();

const gameManager = createGameManager({
  onStart: () => {
    player.resetPlayer();
    traffic.resetTraffic();
    collectibles.resetCollectibles();
    menu.showScreen('HUD');
  },
  onPause: () => menu.showScreen('PAUSE'),
  onResume: () => menu.showScreen('HUD'),
  onGameOver: (stats) => menu.showScreen('GAMEOVER', stats),
});

const menu = createMenu({
  onPlayClick: () => gameManager.startGame(),
  onResumeClick: () => gameManager.resumeGame(),
  onRestartClick: () => gameManager.restartGame(),
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (gameManager.state.status === 'PLAYING') gameManager.pauseGame();
    else if (gameManager.state.status === 'PAUSED') gameManager.resumeGame();
  } else if (e.code === 'KeyC') {
    followCam.toggleCameraMode();
  }
});

const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const deltaTime = Math.min(clock.getDelta(), 0.05);

  if (gameManager.state.status === 'PLAYING') {
    player.updatePlayer(deltaTime, controls.input, gameManager.state);
    controls.resetTriggers();
    gameManager.update(deltaTime);
    const activeSpeed = gameManager.state.currentSpeed;

    road.updateRoad(deltaTime, activeSpeed);
    envObjects.updateEnvObjects(deltaTime, activeSpeed);

    traffic.updateTraffic(deltaTime, gameManager.state);
    const playerBounds = player.getPlayerBounds();
    if (traffic.checkTrafficCollision(playerBounds)) {
      gameManager.endGame();
    }

    collectibles.updateCollectibles(deltaTime, playerBounds, gameManager.state, () => {
      gameManager.collectCoin();
    });

    followCam.updateCamera(deltaTime, player.mesh, gameManager.state.isNitroActive);
    hud.updateHUD(gameManager.state);
  } else if (gameManager.state.status === 'MENU') {
    road.updateRoad(deltaTime, 12);
    envObjects.updateEnvObjects(deltaTime, 12);
    followCam.updateCamera(deltaTime, player.mesh, false);
  }

  renderer.render(scene, camera);
}

menu.showScreen('MENU');
animate();