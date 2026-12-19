import * as THREE from 'three';
import { GAME_CONFIG as C } from './config.js';
import { createScene } from './environment/scene.js';
import { createRoad } from './environment/road.js';
import { createEnvironmentObjects } from './environment/environmentObjects.js';
import { createPlayer } from './player/player.js';
import { createTrafficSystem } from './game/traffic.js';
import { createCollectibles } from './game/collectibles.js';
import { createGameManager } from './game/gameManager.js';
import { createHUD } from './ui/hud.js';
import { createMenu } from './ui/menu.js';

// 1. Scene & Renderer (scene.js creates renderer, fog, lights & Day/Night control)
const sceneController = createScene();
const { scene, renderer } = sceneController;

// 2. Camera
const camera = new THREE.PerspectiveCamera(
  C.CAMERA_FOV_BASE,
  window.innerWidth / window.innerHeight,
  0.1,
  650
);

// 3. Environment (Road + Props + Volumetric Streetlamps)
const road = createRoad(scene);
const envObjects = createEnvironmentObjects(scene);
sceneController.registerStreetLamps(envObjects.streetLamps);

// 4. Player (4 equal lanes matching config.js, car stays at z = 0 while world scrolls)
const player = createPlayer(scene, camera, {
  laneCount: C.LANE_POSITIONS.length,
  laneWidth: C.LANE_WIDTH,
  startLane: C.DEFAULT_LANE_INDEX,
  moveForward: false,
  maxSpeed: C.MAX_SPEED,
  cruiseSpeed: C.BASE_SPEED,
  camera: {
    baseFov: C.CAMERA_FOV_BASE,
    offset: new THREE.Vector3(C.CAMERA_OFFSET.x, C.CAMERA_OFFSET.y, C.CAMERA_OFFSET.z),
    lookAhead: new THREE.Vector3(
      C.CAMERA_LOOK_OFFSET.x,
      C.CAMERA_LOOK_OFFSET.y,
      C.CAMERA_LOOK_OFFSET.z
    ),
  },
});
player.setEnabled(false);

// 5. Traffic & Collectibles
const traffic = createTrafficSystem(scene);
const collectibles = createCollectibles(scene);

// 6. UI (HUD & Menu)
const hud = createHUD();
let menu;

const game = createGameManager({
  onStart() {
    traffic.resetTraffic();
    collectibles.resetCollectibles();
    player.reset();
    player.setEnabled(true);
    menu.showScreen('HUD');
  },
  onPause() {
    player.setEnabled(false);
    menu.showScreen('PAUSE');
  },
  onResume() {
    player.setEnabled(true);
    menu.showScreen('HUD');
  },
  onGameOver(state) {
    player.setEnabled(false);
    menu.showScreen('GAMEOVER', state);
  },
});

menu = createMenu({
  onPlayClick: () => game.startGame(),
  onResumeClick: () => game.resumeGame(),
  onRestartClick: () => game.restartGame(),
});
menu.showScreen('MENU');

// 7. Keyboard shortcuts (Esc to pause/resume, N to toggle Day/Night)
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape') {
    if (game.state.status === 'PLAYING') game.pauseGame();
    else if (game.state.status === 'PAUSED') game.resumeGame();
  } else if (e.code === 'KeyN') {
    const nextMode = sceneController.getTimeOfDay() === 'NIGHT' ? 'DAY' : 'NIGHT';
    sceneController.setTimeOfDay(nextMode);
  }
});

// 8. Responsive Resize
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// 9. Main Game Loop
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (game.state.status === 'PLAYING') {
    game.update(dt);
    player.setNitroAvailable(game.state.nitro > 0);
    player.update(dt);

    const playerBounds = player.getBoundingBox();

    traffic.updateTraffic(dt, game.state);
    if (traffic.checkTrafficCollision(playerBounds)) {
      game.endGame();
    }

    collectibles.updateCollectibles(dt, playerBounds, game.state, () => {
      game.collectCoin();
    });

    road.updateRoad(dt, game.state.currentSpeed);
    envObjects.updateEnvObjects(dt, game.state.currentSpeed);
    hud.updateHUD(game.state);
  }

  renderer.render(scene, camera);
}

animate();