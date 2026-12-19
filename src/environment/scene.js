import * as T from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { setupLighting } from './lighting.js';
import { createRoad } from './road.js';
import { createEnvironmentObjects, sharedLightPoolTex } from './environmentObjects.js';

function sky(night) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d'),
    g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, night ? '#060919' : '#2489dc');
  g.addColorStop(0.46, night ? '#142241' : '#b6dcff');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);
  if (night)
    for (let i = 0; i < 260; i++) {
      ctx.fillStyle = 'rgba(211,233,255,' + Math.random() * 0.75 + ')';
      ctx.fillRect(Math.random() * 1024, Math.random() * 162, 1, 1);
    }
  const tex = new T.CanvasTexture(c);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}
function studio() {
  const room = new T.Group();
  const floor = new T.Mesh(
    new T.CircleGeometry(28, 96),
    new T.MeshStandardMaterial({ color: 0x21232b, roughness: 0.65, metalness: 0.48 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  room.add(floor);
  const wall = new T.Mesh(
    new T.CylinderGeometry(17, 17, 16, 128, 1, true),
    new T.MeshStandardMaterial({ color: 0x171b23, side: T.BackSide }),
  );
  room.add(wall);
  for (const r of [3.6, 3.68, 5.8, 10, 16.5]) {
    const mesh = new T.Mesh(
      new T.RingGeometry(r, r + 0.018, 128),
      new T.MeshBasicMaterial({ color: r === 3.6 ? 0xff5324 : 0x434750 }),
    );
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.y = 0.004;
    room.add(mesh);
  }
  for (let i = 0; i < 80; i++) {
    const a = (i * Math.PI) / 40;
    const lit = i % 10 < 3;
    const bar = new T.Mesh(
      new T.BoxGeometry(lit ? 0.19 : 0.06, 8, 0.12),
      new T.MeshBasicMaterial({ color: lit ? 0xff5121 : 0x272b34 }),
    );
    bar.position.set(16.7 * Math.sin(a), 4, 16.7 * Math.cos(a));
    bar.rotation.set(0, a, -0.28, 'YXZ');
    room.add(bar);
  }
  const rim = new T.DirectionalLight(0xff703c, 1.3);
  rim.position.set(-4, 2, 5);
  room.add(rim);
  return room;
}
function disposeWorld(root) {
  const resources = new Set();
  root.traverse((o) => {
    if (o.isInstancedMesh) resources.add(o);
    if (o.geometry) resources.add(o.geometry);
    if (o.material) {
      resources.add(o.material);
      if (o.material.map && o.material.blending !== T.AdditiveBlending) resources.add(o.material.map);
    }
  });
  for (const r of resources) r.dispose();
  root.removeFromParent();
}
export function createScene(car) {
  const scene = new T.Scene(),
    renderer = new T.WebGLRenderer({ antialias: true });
  document.body.appendChild(renderer.domElement);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFShadowMap;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  const pm = new T.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  scene.environment = pm.fromScene(room, 0.04).texture;
  room.dispose();
  pm.dispose();
  const studioRoom = studio(),
    race = new T.Group();
  scene.add(car.group, race, studioRoom);
  const { sunLight: sun, hemiLight, updateLightingMode } = setupLighting(scene);
  const head = new T.SpotLight(0xfff6dc, 750, 65, 0.43, 0.7, 1.5);
  head.position.set(0, 0.85, -2);
  head.target.position.set(0, 0, -17);
  car.group.add(head, head.target);
  const beam = new T.Mesh(
    new T.PlaneGeometry(6, 19),
    new T.MeshBasicMaterial({
      map: sharedLightPoolTex,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  beam.rotation.x = -Math.PI / 2;
  beam.position.set(0, 0.04, -9);
  const shadow = new T.Mesh(
    new T.PlaneGeometry(4.5, 8),
    new T.MeshBasicMaterial({
      map: sharedLightPoolTex,
      color: 0,
      transparent: true,
      opacity: 2.1,
      depthWrite: false,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.025;
  car.group.add(shadow);
  const skies = [sky(false), sky(true)];
  let world, env, active;
  function mode(track, night) {
    if (track && track !== active) {
      if (world) disposeWorld(world);
      world = new T.Group();
      race.add(world);
      createRoad(world, track);
      env = createEnvironmentObjects(world, track);
      active = track;
    }
    race.visible = !!track;
    studioRoom.visible = !track;
    head.visible = !!track && night;
    updateLightingMode(head.visible ? 'NIGHT' : 'DAY');
    env?.mode(night);
    const color = track ? (night ? 0x142241 : 0xb6dcff) : 0x101218;
    scene.background = track ? skies[Number(night)] : new T.Color(color);
    scene.fog = new T.FogExp2(color, track ? 0.0056 : 0.042);
    scene.environmentIntensity = track ? (night ? 0.19 : 0.64) : 1.1;
    if (!track) hemiLight.intensity = 1.7;
    const extent = track ? 28 : 5;
    Object.assign(sun.shadow.camera, { left: -extent, right: extent, top: extent, bottom: -extent });
    sun.shadow.camera.updateProjectionMatrix();
  }
  function update(s, night) {
    const pos = car.group.position;
    sun.target.position.copy(pos);
    sun.target.position.z -= race.visible ? 13 : 0;
    sun.position.set(race.visible && night ? -19 : 24, 42, 17).add(sun.target.position);
    if (race.visible) env.update(s);
  }
  return { scene, race, renderer, beam, mode, update };
}
