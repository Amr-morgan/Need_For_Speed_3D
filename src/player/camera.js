import { clamp, damp } from '../core/utils.js';
import { Vector3, PerspectiveCamera, WebGLRenderTarget } from 'three';
export const VIEWS = ['CHASE', 'COCKPIT', 'FAR'];
export function createFollowCamera(camera, target, canvas) {
  const look = new Vector3();
  const rear = new PerspectiveCamera(31, 4, 0.15, 230);
  const mirror = new WebGLRenderTarget(384, 96);
  mirror.texture.repeat.x = -1;
  mirror.texture.offset.x = 1;
  function rearView(world, car) {
    if (garage || view !== 1) return;
    const { renderer, scene } = world;
    if (car.mirror.material.map !== mirror.texture) {
      car.mirror.material.map = mirror.texture;
      car.mirror.material.color.setHex(0xffffff);
      car.mirror.material.needsUpdate = true;
    }
    rear.position.copy(target.position);
    rear.position.y = 1.55;
    rear.rotation.set(-0.08, target.rotation.y + Math.PI, 0, 'YXZ');
    target.visible = false;
    renderer.setRenderTarget(mirror);
    renderer.render(scene, rear);
    renderer.setRenderTarget(null);
    target.visible = true;
  }
  let view = 0,
    garage = true,
    angle,
    height,
    radius,
    a,
    h,
    r,
    drag,
    heading = 0,
    pull = 0;
  function reset() {
    a = angle = 2.28;
    h = height = 1.88;
    r = radius = 8.05;
  }
  reset();
  canvas.onpointerdown = (e) => {
    if (!garage) return;
    canvas.setPointerCapture(e.pointerId);
    drag = [e.clientX, e.clientY];
  };
  canvas.onpointermove = (e) => {
    if (!drag || !garage) return;
    angle -= (e.clientX - drag[0]) * 0.009;
    height = clamp(height + (e.clientY - drag[1]) * 0.019, 0.48, 5);
    drag[0] = e.clientX;
    drag[1] = e.clientY;
  };
  canvas.onlostpointercapture = () => (drag = null);
  canvas.onwheel = (e) => {
    if (garage) radius = clamp(radius + e.deltaY * 0.005, 5, 11);
  };
  function sync() {
    target.userData.setCockpit(!garage && view === 1);
    camera.near = view === 1 && !garage ? 0.035 : 0.1;
  }
  function update(dt, g, shake) {
    camera.clearViewOffset();
    const pos = target.position;
    if (garage) {
      const k = damp(14, dt);
      a += (angle - a) * k;
      h += (height - h) * k;
      r += (radius - r) * k;
      const narrow = innerWidth < 780 || camera.aspect < 1.1;
      const scale = Math.max(1, (narrow ? 1.09 : 1.63) / camera.aspect);
      const dist = r * Math.min(1.32, scale);
      camera.position.set(Math.sin(a) * dist, h, Math.cos(a) * dist);
      camera.lookAt(0, 0.7, 0);
      camera.fov =
        (360 / Math.PI) * Math.atan(Math.tan((17 * Math.PI) / 180) * Math.max(1, scale / 1.32));
      camera.setViewOffset(
        innerWidth,
        innerHeight,
        narrow ? 0 : innerWidth * 0.16,
        innerHeight * (narrow ? 0.15 : 0.018),
        innerWidth,
        innerHeight,
      );
    } else {
      const { p, track } = g;
      const road = track.heading(p.s),
        speed = p.v / 85;
      heading += (road + p.yaw * 0.65 - heading) * damp(9, dt);
      pull += (speed * 0.88 + p.acc * 0.024 + (p.boost ? 0.48 : 0) - pull) * damp(4, dt);
      const far = view === 2,
        inside = view === 1;
      const distance = (far ? 10 : 6.9) + pull;
      const swing = clamp(
        Math.sin(heading - road) * distance,
        p.x - g.level.width / 2 + 0.7,
        p.x + g.level.width / 2 - 0.7,
      );
      track.place(camera, p.s - distance, p.x - swing, far ? 4.88 : 2.82 + speed * 0.28);
      look.set(pos.x + Math.sin(heading) * 11, far ? 0.2 : 1.03, pos.z - Math.cos(heading) * 11);
      if (inside) {
        target.updateMatrix();
        const eye = target.userData.eyeHeight;
        camera.position.set(-0.29, eye, 0.38).applyMatrix4(target.matrix);
        look.set(-0.29, eye - 2.32, -15).applyMatrix4(target.matrix);
      }
      if (shake) camera.position.y += g.shake * Math.sin(g.time * 99) * 0.085;
      camera.lookAt(look);
      const fov = inside ? 69 + speed * 4 : 59 + speed * 11 + (p.boost ? 5 : 0);
      camera.fov += (fov - camera.fov) * damp(5, dt);
    }
    camera.updateProjectionMatrix();
  }
  return {
    rearView,
    get settled() {
      return Math.abs(angle - a) + Math.abs(height - h) + Math.abs(radius - r) < 0.0001;
    },
    get cockpit() {
      return !garage && view === 1;
    },
    update,
    reset,
    cycleView() {
      view = (view + 1) % 3;
      sync();
    },
    mode(lobby) {
      garage = lobby;
      view = heading = pull = 0;
      sync();
      camera.fov = 59;
      reset();
    },
  };
}
