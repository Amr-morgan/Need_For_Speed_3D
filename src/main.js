import { PerspectiveCamera } from 'three';
import { levels, cars, step } from './config.js';
import { load, save, record } from './core/storage.js';
import { createAudio } from './core/audio.js';
import { createScene } from './environment/scene.js';
import { createTrack } from './environment/track.js';
import { createCarModel, CAR_TYPES } from './player/carModel.js';
import { createControls } from './player/controls.js';
import { createFollowCamera } from './player/camera.js';
import { createGameManager } from './game/gameManager.js';
import { createTrafficSystem } from './game/traffic.js';
import { createCollectibles } from './game/collectibles.js';
import { createMenu } from './ui/menu.js';
import { createHUD } from './ui/hud.js';

const settings = load(),
  audio = createAudio(settings);
const car = createCarModel({ type: settings.type, color: settings.paint });
const world = createScene(car);
const { scene, renderer } = world;
const camera = new PerspectiveCamera(59, innerWidth / innerHeight, 0.1, 650);
const follow = createFollowCamera(camera, car.group, renderer.domElement);
const traffic = createTrafficSystem(world.race, world.beam);
const coins = createCollectibles(world.race);
const hud = createHUD(),
  menu = createMenu(settings, action);
const controls = createControls(window, shortcut);
let dirty = true,
  g,
  track,
  dialog,
  previous,
  travel = 0,
  accumulator = 0,
  last = performance.now();
function resize() {
  dirty = true;
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, settings.quality ? 1.6 : 1));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = settings.quality;
}
function show(name) {
  dirty = true;
  dialog = name;
  menu.show(name, g);
  hud.root.hidden = !g || !!name;
}
function lobby() {
  g = null;
  controls.setEnabled(false);
  follow.mode(true);
  world.mode(null, false);
  car.group.position.set(0, 0, 0);
  car.group.rotation.set(0, 0, 0);
  car.update(0.25, 0, 0, false, false);
  menu.lobby();
  show(null);
  audio.update(null);
}
function event(name) {
  audio.event(name);
  if (name === 'finish') {
    record(settings, g);
    controls.setEnabled(false);
    show('finish');
  } else if (name === 'coin' || name === 'impact' || name === 'pass') {
    hud.flash({ coin: '+50  Nitro', impact: 'Impact', pass: 'Overtake' }[name], g.time);
  }
}
function start() {
  const level = levels[settings.level];
  if (track?.level !== level) track = createTrack(level);
  g = createGameManager(track, cars[settings.type], car.size, event);
  world.mode(track, settings.night);
  follow.mode(false);
  controls.releaseAll();
  controls.setEnabled(true);
  car.update(0.25, 0, 0, false, false);
  travel = accumulator = 0;
  menu.hide();
  show(null);
  hud.flash('', 0);
  audio.start();
  event('beep');
  last = performance.now();
}
function action(key, value) {
  dirty = true;
  if (key === 'start' || key === 'advance' || key === 'again') {
    if (key !== 'start') settings.level = key === 'again' ? 0 : settings.level + 1;
    save(settings);
    start();
    return;
  }
  if (key === 'lobby') return lobby();
  if (key === 'pause' && g && ['COUNTDOWN', 'RACING'].includes(g.status)) {
    previous = g.status;
    g.status = 'PAUSED';
    controls.setEnabled(false);
    audio.update(g);
    show('pause');
    return;
  }
  if (key === 'resume' && g?.status === 'PAUSED') {
    g.status = previous;
    controls.setEnabled(true);
    show(null);
    last = performance.now();
    return;
  }
  if (key === 'close') return show(g ? 'pause' : null);
  if (['levels', 'controls', 'settings', 'records', 'specs'].includes(key)) return show(key);
  if (['quality', 'shake', 'audio'].includes(key)) {
    settings[key] = !settings[key];
    resize();
    save(settings);
    if (key === 'audio') {
      audio.start();
      audio.event('beep');
    }
    return show('settings');
  }
  if (key === 'reset') return follow.reset();
  if (key === 'next' || key === 'prev' || key.startsWith('car')) {
    const index = CAR_TYPES.indexOf(settings.type);
    settings.type =
      CAR_TYPES[key.startsWith('car') ? Number(key.at(-1)) : (index + (key === 'next' ? 1 : 4)) % 5];
    car.setCarType(settings.type, settings.paint);
  } else if (key === 'custom' || key.startsWith('paint')) {
    settings.paint = value || key.slice(5);
    car.setColor(settings.paint);
    if (key === 'custom') {
      document.querySelector('#hex').textContent = value;
      document.querySelector('.selected')?.classList.remove('selected');
      save(settings);
      return;
    }
  } else if (key.startsWith('level')) {
    settings.level = Number(key.at(-1));
    show(null);
  } else if (key === 'day' || key === 'night') {
    settings.night = key === 'night';
    if (g) world.mode(track, settings.night);
  }
  save(settings);
  if (!g) menu.lobby();
}
function shortcut(code) {
  if (code === 'Escape' || code === 'KeyP') {
    if (dialog && dialog !== 'pause' && dialog !== 'finish') action('close');
    else if (g && g.status !== 'FINISHED') action(dialog === 'pause' ? 'resume' : 'pause');
  } else if (dialog) return false;
  else if (code === 'KeyN') action(settings.night ? 'day' : 'night');
  else if (g && code === 'KeyC') follow.cycleView();
  else if (g && code === 'KeyR') g.reset();
  else if (!g && /^Digit[1-5]$/.test(code)) action('car' + (Number(code.at(-1)) - 1));
  else return false;
  return true;
}
window.addEventListener('resize', resize);
window.addEventListener('blur', () => {
  if (g && !dialog) action('pause');
});
function animate(now) {
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000));
  last = now;
  // Skip redundant GPU work while UI panels are static.
  if (
    !dirty &&
    (g?.status === 'PAUSED' || (!g && follow.settled) || (g?.status === 'FINISHED' && g.p.v === 0))
  ) {
    requestAnimationFrame(animate);
    return;
  }
  dirty = false;
  if (g && g.status !== 'PAUSED') {
    accumulator += dt;
    while (accumulator + 1e-10 >= step) {
      g.tick(controls.state);
      accumulator -= step;
    }
    const p = g.p;
    track.place(car.group, p.s, p.x, 0, p.yaw);
    car.group.rotation.order = 'YXZ';
    car.group.rotation.z = p.roll;
    car.group.rotation.x = p.acc * 0.00078;
    car.update(dt, p.v, p.steer, p.boost, p.braking, p.travel - travel);
    travel = p.travel;
    traffic(g, settings.night, follow.cockpit);
    coins(g);
    hud.update(g, settings.level);
    audio.update(g);
  }
  if (g?.status !== 'PAUSED') follow.update(dt, g, settings.shake);
  world.update(g?.p.s || 0, settings.night);
  follow.rearView(world, car);
  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}
resize();
lobby();
requestAnimationFrame(animate);
