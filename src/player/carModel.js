// Sculpted longitudinal body sections. Local forward is -Z.
import * as THREE from 'three';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Batch rigid parts by material, keeping wheel pivots and flames independent.
function batchParts(root, deep = false) {
  const buckets = new Map();
  root.updateWorldMatrix(true, true);
  const inverse = root.matrixWorld.clone().invert();
  function collect(m) {
    if (!m.isMesh || m.material.transparent) return;
    if (!buckets.has(m.material)) buckets.set(m.material, []);
    buckets.get(m.material).push(m);
  }
  if (deep) root.traverse(collect);
  else root.children.forEach(collect);
  for (const [mat, list] of buckets) {
    if (list.length < 2) continue;
    const parts = list.map((m) => {
      const geometry = m.geometry;
      geometry.deleteAttribute('uv');
      geometry.applyMatrix4(inverse.clone().multiply(m.matrixWorld));
      m.removeFromParent();
      return geometry;
    });
    const merged = mergeGeometries(parts);
    root.add(new THREE.Mesh(merged, mat));
    parts.forEach((g) => g.dispose());
  }
}

export const CAR_TYPES = ['sport', 'muscle', 'super', 'rally', 'suv'];
const PAINT = { sport: 0xbb051d, muscle: 0xff680a, super: 0x00998d, rally: 0x1955cb, suv: 0xb2bdaf };
// Half width, half length, axle, tire radius, nose/belt/tail heights,
// windshield base, roof start/end, rear glass base, roof height, spokes.
const SPECS = {
  sport: [1.0, 2.23, 1.4, 0.365, 0.62, 0.84, 0.86, -1.01, -0.21, 0.54, 1.77, 1.3, 5],
  muscle: [1.06, 2.44, 1.53, 0.4, 0.87, 1.0, 0.99, -0.71, 0.05, 0.82, 1.86, 1.44, 6],
  super: [1.09, 2.37, 1.46, 0.38, 0.55, 0.78, 0.82, -1.13, -0.23, 0.48, 1.44, 1.17, 10],
  rally: [0.965, 2.04, 1.32, 0.38, 0.71, 0.94, 0.98, -1.04, -0.39, 1.12, 1.91, 1.51, 8],
  suv: [1.11, 2.49, 1.59, 0.47, 0.99, 1.13, 1.16, -1.21, -0.55, 1.77, 2.36, 1.84, 7],
};
const mix = THREE.MathUtils.lerp;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function part(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}
function box(parent, w, h, d, mat, x, y, z) {
  return part(parent, new THREE.BoxGeometry(w, h, d), mat, x, y, z);
}
function line(root, points, r, mat) {
  const path = new THREE.CatmullRomCurve3(points.map((p) => V(...p)));
  return part(root, new THREE.TubeGeometry(path, Math.max(4, points.length * 2), r, 8, false), mat);
}
function sheet(root, rows, mat) {
  const g = new THREE.BufferGeometry(),
    n = rows[0].length,
    indices = [];
  g.setAttribute('position', new THREE.Float32BufferAttribute(rows.flat(2), 3));
  for (let i = 0; i < rows.length - 1; i++)
    for (let j = 0; j < n - 1; j++) {
      const k = i * n + j;
      indices.push(k, k + n, k + 1, k + 1, k + n, k + n + 1);
    }
  g.setIndex(indices);
  g.computeVertexNormals();
  return part(root, g, mat);
}
// Glossy panels reflect a stylized horizon even on tracks without an environment map.
function finish(color, gloss = 0) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: gloss ? 0.38 : 0.16,
    roughness: gloss ? 0.26 : 0.6,
    side: THREE.DoubleSide,
  });
  if (gloss) {
    mat.customProgramCacheKey = () => 'redline' + gloss;
    mat.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
        vec3 ray = inverseTransformDirection(reflect(-normalize(vViewPosition),normal),viewMatrix);
        // Broad overhead softboxes and narrow vertical reflections on the coat.
        float edge=pow(1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.),3.);
        float upper=smoothstep(-.12,.06,ray.y);
        float side=pow(abs(cos(atan(ray.z,ray.x)*4.+.25)),100.)*smoothstep(-.08,.24,ray.y)*(1.-smoothstep(.34,.65,ray.y));
        float strip=exp(-abs(ray.y-.21)*54.)*(.45+.4*cos(ray.x*5.));
        float roof=exp(-pow(abs(abs(ray.x)-.46)*15.,2.))*smoothstep(.45,.78,ray.y);
        float panel=smoothstep(.52,.63,ray.y)*(1.-smoothstep(.79,.87,ray.y))*(.5+.44*cos(ray.z*6.));
        float environment=upper*(.027+.065*ray.y)+.32*side+strip*.47+.54*roof+.21*panel;
        float gloss=${gloss.toFixed(2)};
        outgoingLight *= (.54+.46*upper)*(.68+.32*smoothstep(-.4,.4,ray.y));
        outgoingLight += vec3(.81,.91,1.)*gloss*(.66+edge*2.)*environment;
        #include <opaque_fragment>`,
      );
    };
  }
  return mat;
}
function buildFlame(parent, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);

  const mk = (radius, color, opacity) => {
    const geo = new THREE.ConeGeometry(radius, 1, 12);
    geo.translate(0, 0.5, 0); // base at origin, tip at +1
    geo.rotateX(Math.PI / 2); // tip now points +Z (backward)
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    return new THREE.Mesh(geo, mat);
  };

  const outer = mk(0.13, 0xff7a00, 0.85);
  const inner = mk(0.07, 0xbfe6ff, 0.95);
  inner.scale.set(1, 1, 0.65);
  group.add(outer, inner);
  group.visible = false;
  parent.add(group);
  return { group, outer, inner };
}

function disposeTree(root) {
  root.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => m.dispose());
    }
  });
  while (root.children.length) root.remove(root.children[0]);
}

// ---------- vehicle builder ----------
function buildVehicle(root, type, color) {
  const [W, L, A, R, N, B, T, f, a, b, h, H, spokes] = SPECS[type];
  const suv = type === 'suv',
    rally = type === 'rally',
    supercar = type === 'super',
    muscle = type === 'muscle',
    sport = type === 'sport';
  const bodyMat = finish(color, 0.76),
    glass = finish(0x02060a, 0.64),
    black = finish(0x090d14),
    rubber = finish(0x111217);
  const alloy = finish(rally ? 0xd39a38 : 0x797f86, 0.86),
    silver = finish(0xc4cfdb, 0.52);
  const stripeMat = finish(new THREE.Color(color).getHSL({}).l < 0.12 ? 0xeeeeee : 0x10161c, 0.22),
    caliper = finish(0xfa2910);
  const head = new THREE.MeshBasicMaterial({ color: 0xecffff });
  const tailMat = finish(0xb00012);
  tailMat.emissive.setHex(0xff0313);
  const sides = [-1, 1],
    wheels = [],
    flames = [];
  const samples = (lo, hi, n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(mix(lo, hi, i / n)));
  const base = suv ? 0.29 : rally ? 0.2 : 0.13;
  const arch = R + 0.046;
  const gap = (z) => Math.abs(Math.abs(z) - A);
  const width = (z) =>
    W *
    (0.935 +
      0.065 * Math.exp(-Math.pow(gap(z) / 0.51, 2)) -
      (suv ? 0.055 : muscle ? 0.076 : 0.109) * Math.pow(Math.abs(z) / L, 9));
  const belt = (z) => {
    const t = z < f ? (f - z) / (f + L) : z > h ? (z - h) / (L - h) : 0;
    return B + ((z < f ? N : T) - B) * Math.pow(t, 1.58);
  };
  const shoulder = (z) =>
    Math.max(
      belt(z) - 0.036 + 0.109 * Math.exp(-Math.pow(gap(z) / 0.53, 2)),
      R + arch + 0.043 - 1.18 * gap(z) ** 2,
    );
  const row = (z) => {
    const w = width(z),
      y = shoulder(z),
      t = belt(z);
    const bottom = gap(z) < arch ? R + Math.sqrt(arch ** 2 - gap(z) ** 2) : base;
    const half = [
      [0, t + 0.018, z],
      [w * 0.4, t + 0.007, z],
      [w * 0.57, t - 0.018, z],
      [w * 0.76, mix(t, y, 0.73), z],
      [w * 0.879, y + 0.024, z],
      [w * 0.964, y + 0.009, z],
      [w, y - 0.035, z],
      [w * 0.999, mix(y - 0.035, bottom, 0.11), z],
      [w * 0.99, mix(y - 0.035, bottom, 0.155), z],
      [w * 0.987, mix(y - 0.035, bottom, 0.235), z],
      [w * 0.975, mix(y - 0.035, bottom, 0.45), z],
      [w * 0.943, mix(y - 0.035, bottom, 0.73), z],
      [w * 0.959, mix(y - 0.035, bottom, 0.83), z],
      [w * 0.965, bottom + 0.011, z],
      [w * 0.69, bottom, z],
    ];
    return [
      ...half
        .slice(1)
        .reverse()
        .map(([x, y, z]) => [-x, y, z]),
      ...half,
    ];
  };
  const zs = samples(-L, L, 144, (z) => z);
  for (const side of sides)
    for (const dir of sides) for (const d of [-0.001, 0.001]) zs.push(side * A + dir * (arch + d));
  sheet(root, zs.sort((a, b) => a - b).map(row), bodyMat);
  box(root, W * 1.42, base + 0.14, 2 * L - 0.15, black, 0, base + 0.035, 0);
  for (const side of sides) {
    const z = side * L,
      w = width(z),
      y = belt(z);
    const outline = row(z).slice(7, -7);
    sheet(
      root,
      samples(0, 1, 16, (t) => outline.map(([x, y0]) => [x * (1 - 0.035 * t), mix(y0, base, t), z])),
      bodyMat,
    );
    box(root, w * 1.91, 0.075, 0.19, black, 0, base + 0.018, z);
    for (const d of sides) {
      const corner = samples(0, 0.44, 20, (t) => [
        d * width(z - side * t) * 0.977,
        base + 0.045,
        z - side * t,
      ]);
      line(root, corner, 0.045, black);
      line(
        root,
        [
          [d * w * 0.57, base + 0.063, z + side * 0.063],
          [d * w * 0.92, base + 0.062, z + side * 0.057],
          ...corner,
        ],
        0.029,
        bodyMat,
      );
    }
    box(root, 0.12, 0.095, (A - arch) * 2, black, side * W * 0.928, base + 0.012, 0);
    line(
      root,
      samples(-A + arch, A - arch, 10, (z) => [side * width(z) * 0.98, base + 0.085, z]),
      0.021,
      bodyMat,
    );
  }
  // Curved windshield, roof, side windows and swept rear pillars.
  function cabin(z) {
    const u = z < a ? (z - f) / (a - f) : z > b ? (h - z) / (h - b) : 1;
    const q = Math.max(0, u);
    const high =
      B +
      (H - B) * (q + 0.272 * Math.sin(q * Math.PI)) +
      0.036 * Math.sin(((z - f) / (h - f)) * Math.PI);
    const edge = width(z) * 0.879;
    const top = edge * (1 - (suv ? 0.125 : 0.208) * q);
    return { high, top, edge };
  }
  function cap(z, t, dy = 0) {
    const { high, top } = cabin(z);
    return [
      top * t,
      high + 0.027 - 0.046 * t * t + dy,
      z + 0.071 * (1 - t * t) * Math.sin(((z - f) / (h - f)) * Math.PI * 2) * -1,
    ];
  }
  for (const [start, end, mat] of [
    [f, a, glass],
    [a, b, bodyMat],
    [b, h, glass],
  ]) {
    sheet(
      root,
      samples(start, end, 22, (z) => samples(-1, 1, 16, (t) => cap(z, t))),
      mat,
    );
  }
  for (const side of sides) {
    const edgeAt = (z) => [side * cabin(z).edge, B - 0.012, z];
    sheet(
      root,
      samples(f, h, 60, (z) =>
        samples(0, 1, 9, (t) => {
          const p = edgeAt(z),
            q = cap(z, side);
          return [mix(p[0], q[0], t) + side * 0.021 * Math.sin(t * Math.PI), mix(p[1], q[1], t), z];
        }),
      ),
      glass,
    );
    line(root, samples(f, h, 36, edgeAt), 0.021, black);
    line(
      root,
      samples(f, h, 48, (z) => cap(z, side)),
      0.028,
      bodyMat,
    );
    line(
      root,
      samples(f, h, 48, (z) => [side * (cabin(z).top + 0.012), cabin(z).high - 0.047, z]),
      0.009,
      black,
    );
    line(
      root,
      samples(f, h, 48, (z) => [side * (cabin(z).edge + 0.018), B + 0.002, z]),
      0.006,
      silver,
    );
    const pillar = a + (b - a) * 0.68;
    line(root, [edgeAt(pillar + 0.09), cap(pillar, side)], 0.042, black);
    sheet(
      root,
      samples(b, h, 24, (z) => [
        [side * (cabin(z).top + 0.015), cabin(z).high - 0.018, z],
        [side * (cabin(z).edge + 0.045), B - 0.01, mix(b + 0.195, h, (z - b) / (h - b))],
      ]),
      bodyMat,
    );
    const mx = side * W,
      mz = f + 0.25;
    line(
      root,
      [
        [mx * 0.82, B + 0.055, mz],
        [mx * 1.066, B + 0.154, mz],
      ],
      0.037,
      black,
    );
    part(root, new THREE.SphereGeometry(1, 20, 12), bodyMat, mx * 1.074, B + 0.158, mz).scale.set(
      0.142,
      0.067,
      0.103,
    );
    part(root, new THREE.SphereGeometry(1, 16, 8), glass, mx * 1.074, B + 0.158, mz + 0.062).scale.set(
      0.115,
      0.05,
      0.055,
    );
    const rearDoor = suv || rally;
    const doorEnd = rearDoor ? 0.092 : 0.61;
    for (const end of rearDoor ? [doorEnd, A - arch - 0.067] : [doorEnd]) {
      const z = end - 0.127;
      const p = width(z);
      const handle = part(
        root,
        new THREE.SphereGeometry(1, 20, 10),
        black,
        side * 0.993 * p,
        B - 0.155,
        z,
      );
      handle.scale.set(0.019, 0.03, 0.106);
      box(root, 0.026, 0.024, 0.18, suv ? silver : bodyMat, side * 1.007 * p, B - 0.149, z);
      const edge = samples(0.018, 0.99, 42, (t) => {
        const z0 = end - 0.065 * (1 - t),
          section = row(z0).slice(-9, -1);
        const pt = t * (section.length - 1),
          lo = Math.floor(pt),
          u = pt - lo;
        return [
          side * (mix(section[lo][0], section[lo + 1][0], u) + 0.002),
          mix(section[lo][1], section[lo + 1][1], u),
          z0,
        ];
      });
      line(root, edge, 0.004, black);
    }
    if (supercar) {
      const profile = [
        [0.27, 0.205],
        [0.69, 0.575],
        [0.893, 0.62],
        [0.866, 0.209],
        [0.27, 0.205],
      ];
      const contour = profile.map(([z, y]) => [side * (width(z) * 0.992), y, z]);
      line(root, contour, 0.019, bodyMat);
      sheet(
        root,
        [
          [contour[0], contour[1]],
          [contour[3], contour[2]],
        ],
        black,
      );
    }
    if (sport || supercar) {
      line(
        root,
        samples(-L + 0.07, f - 0.065, 31, (z) => [side * width(z) * 0.4, belt(z) + 0.008, z]),
        0.004,
        black,
      );
      line(
        root,
        samples(-L + 0.17, f - 0.08, 28, (z) => [side * width(z) * 0.444, belt(z) + 0.006, z]),
        0.009,
        bodyMat,
      );
    }
    if (muscle || rally) {
      const bounds = rally ? [0.26, 0.36] : [0.036, 0.255];
      for (const [lo, hi] of [
        [-L, f],
        [h, L],
      ])
        sheet(
          root,
          samples(lo, hi, 24, (z) => bounds.map((x) => [side * x, belt(z) + 0.022, z])),
          stripeMat,
        );
      sheet(
        root,
        samples(a, b, 14, (z) => bounds.map((x) => cap(z, (side * x) / cabin(z).top, 0.006))),
        stripeMat,
      );
    }
    if (suv)
      line(
        root,
        samples(a, b, 18, (z) => cap(z, side * 0.84, 0.063)),
        0.037,
        black,
      );
  }
  // Wheel wells, radiused sidewalls, vented discs, split spokes and fixed calipers.
  for (const s of sides)
    for (const d of sides) {
      const z = d * A,
        x = s * (W - 0.174),
        depth = suv ? 0.32 : 0.287;
      const pivot = new THREE.Group(),
        tire = new THREE.Group();
      pivot.position.set(x, R, z);
      root.add(pivot);
      pivot.add(tire);
      wheels.push({ pivot, tire, front: d < 0 });
      const lip = samples(0, Math.PI, 34, (t) => {
        const p = z + arch * Math.cos(t);
        return [s * width(p) * 0.995, R + arch * Math.sin(t), p];
      });
      line(root, lip, suv || rally ? 0.036 : 0.019, suv || rally ? black : bodyMat);
      const cyl = (parent, r, len, mat, offset) =>
        (part(parent, new THREE.CylinderGeometry(r, r, len, 48), mat, s * offset, 0, 0).rotation.z =
          Math.PI / 2);
      const face = depth / 2;
      cyl(tire, R * 0.97, depth - 0.044, rubber, 0);
      const ring = (radius, tube, offset, mat) => {
        part(tire, new THREE.TorusGeometry(radius, tube, 7, 36), mat, s * offset, 0, 0).rotation.y =
          Math.PI / 2;
      };
      ring(R - 0.04, 0.04, face - 0.039, rubber);
      const rim = R * (suv ? 0.65 : rally ? 0.695 : 0.765);
      cyl(tire, R * 0.906, 0.032, rubber, face - 0.016);
      cyl(tire, rim, 0.016, black, face + 0.001);
      ring(rim, 0.014, face + 0.038, alloy);
      ring(rim + 0.014, 0.003, face + 0.036, silver);
      ring(R * 0.918, 0.003, face + 0.001, black);
      ring(R * 0.853, 0.003, face + 0.001, black);
      cyl(tire, rim * 0.79, 0.012, finish(0x464953), face + 0.014);
      cyl(tire, rim * 0.47, 0.02, black, face + 0.019);
      box(pivot, 0.02, rim * 0.66, 0.082, caliper, s * (face + 0.03), 0, -rim * 0.58);
      for (let j = 0; j < spokes; j++) {
        const branch = new THREE.Group();
        branch.rotation.x = (j * 2 * Math.PI) / spokes;
        tire.add(branch);
        for (const k of sport || muscle || suv ? sides : [1]) {
          const blade = box(
            branch,
            0.023,
            rim * 0.79,
            muscle ? 0.045 : 0.025,
            alloy,
            s * (face + 0.043),
            rim * 0.535,
            k * 0.027,
          );
          blade.rotation.x = k * 0.185;
        }
      }
      cyl(tire, rim * 0.268, 0.038, alloy, face + 0.052);
      for (let j = 0; j < 5; j++) {
        const t = (j * 2 * Math.PI) / 5;
        part(
          tire,
          new THREE.CylinderGeometry(0.011, 0.011, 0.015, 6),
          silver,
          s * (face + 0.073),
          rim * 0.211 * Math.cos(t),
          rim * 0.211 * Math.sin(t),
        ).rotation.z = Math.PI / 2;
      }
      ring(rim * 0.138, 0.004, face + 0.079, alloy);
      cyl(tire, rim * 0.17, 0.012, black, face + 0.073);
    }
  // Front fascia and light signatures.
  const fw = width(-L),
    tw = width(L);
  // Radiused apertures have a painted lip and a recessed lattice.
  function aperture(x, y, w, h, depth, mat, taper = 0.14) {
    const rows = samples(-1, 1, 24, (t) => {
      const half = 0.5 * w * (1 + t * taper - 0.18 * Math.pow(Math.abs(t), 6));
      return samples(-1, 1, 20, (u) => [x + u * half, y + h * 0.5 * t, depth]);
    });
    sheet(root, rows, mat);
    const edge = [
      ...rows[0],
      ...rows.slice(1).map((r) => r.at(-1)),
      ...rows.at(-1).slice(0, -1).reverse(),
      ...rows
        .slice(0, -1)
        .reverse()
        .map((r) => r[0]),
    ];
    line(root, edge, 0.011, black);
  }
  const gy = base + N * 0.235;
  aperture(0, gy, fw * (suv ? 1.59 : 1.05), N * 0.372, -L - 0.019, black, suv ? 0 : -0.1);
  for (let k = -5; k <= 5; k++) {
    const x = k * fw * (suv ? 0.126 : 0.077);
    line(
      root,
      [
        [x, gy - N * 0.154, -L - 0.032],
        [x, gy + N * 0.154, -L - 0.032],
      ],
      suv ? 0.013 : 0.006,
      suv ? silver : rubber,
    );
  }
  for (let i = -3; i <= 3; i++) {
    const y = gy + i * N * 0.043,
      w = fw * (suv ? 0.76 : 0.485) * (1 - i * 0.032);
    line(
      root,
      samples(-w, w, 18, (x) => [x, y, -L - 0.028]),
      0.005,
      finish(0x20242a),
    );
  }
  if (!suv)
    for (const side of sides) {
      const x = side * fw * 0.76;
      aperture(x, gy, fw * 0.333, N * 0.31, -L - 0.029, black);
      for (let i = -1; i <= 1; i++)
        line(
          root,
          [
            [x - 0.103, gy + 0.039 * i, -L - 0.043],
            [x + 0.103, gy + 0.039 * i, -L - 0.043],
          ],
          0.009,
          glass,
        );
    }
  aperture(0, T - 0.15, tw * 1.87, 0.214, L + 0.027, black, 0.018);
  aperture(0, base + 0.12, tw * 1.81, 0.193, L + 0.034, black, -0.085);
  for (let j = -2; j <= 2; j++)
    box(root, 0.022, 0.147, 0.224, black, j * 0.116, base + 0.063, L + 0.025).rotation.x = -0.24;
  const disc = (x, y, z, r, mat) =>
    (part(root, new THREE.CylinderGeometry(r, r, 0.05, 32), mat, x, y, z).rotation.x = Math.PI / 2);
  for (const s of sides) {
    const sign = (pts, r, mat) =>
      line(
        root,
        pts.map(([x, y, z]) => [s * x, y, z]),
        r,
        mat,
      );
    if (muscle || rally) {
      aperture(s * fw * 0.634, N - 0.126, 0.484, 0.205, -L - 0.026, black, 0);
      for (const i of [0, 1]) {
        const x = s * (fw * 0.634 + (i - 0.5) * 0.205);
        disc(x, N - 0.126, -L - 0.041, 0.089, glass);
        part(root, new THREE.TorusGeometry(0.071, 0.009, 10, 44), head, x, N - 0.126, -L - 0.073);
        disc(x, N - 0.126, -L - 0.056, 0.038, silver);
      }
    } else {
      const lampRow = (t) => {
        const x = fw * (0.285 + 0.657 * t),
          y = N - 0.112 + 0.051 * t;
        const height = (suv ? 0.073 : 0.057) * (0.45 + 0.55 * Math.sin(Math.PI * t));
        return [
          [s * x, y - height, -L - 0.035],
          [s * x, y + height, -L - 0.035],
        ];
      };
      sheet(root, samples(0, 1, 36, lampRow), glass);
      line(
        root,
        samples(0, 1, 32, (t) => lampRow(t)[1]),
        0.012,
        black,
      );
      line(
        root,
        samples(0, 1, 32, (t) => lampRow(t)[0]),
        0.012,
        black,
      );
      line(
        root,
        samples(0.02, 0.99, 32, (t) => {
          const [x, y, z] = lampRow(t)[1];
          return [x, y - 0.009, z - 0.012];
        }),
        0.009,
        head,
      );
      for (let j = 0; j < 3; j++) {
        const t = 0.35 + j * 0.168,
          x = s * fw * (0.285 + 0.657 * t),
          y = N - 0.12 + 0.051 * t;
        disc(x, y, -L - 0.029, 0.032, silver);
        disc(x, y, -L - 0.035, 0.021, head);
      }
      sign(
        [
          [fw * 0.32, N - 0.099, -L - 0.048],
          [fw * 0.38, N - 0.154, -L - 0.048],
          [fw * 0.65, N - 0.151, -L - 0.048],
        ],
        0.009,
        head,
      );
      sign(
        [
          [fw * 0.885, N - 0.036, -L - 0.035],
          [fw * 0.94, N - 0.036, -L - 0.021],
          [width(-L + 0.12) * 0.978, shoulder(-L + 0.12), -L + 0.12],
        ],
        0.014,
        black,
      );
    }
    if (rally) {
      for (const x of [0.128, 0.385]) {
        disc(s * x, 0.454, -L - 0.107, 0.122, black);
        disc(s * x, 0.454, -L - 0.139, 0.1, head);
      }
      box(root, 0.25, 0.24, 0.035, caliper, s * 0.86, 0.164, A + 0.407);
    }
    if (sport) {
      for (const x of [0.462, 0.702]) {
        part(root, new THREE.TorusGeometry(0.073, 0.021, 10, 40), tailMat, s * x, T - 0.145, L + 0.055);
        disc(s * x, T - 0.145, L + 0.029, 0.043, glass);
      }
    } else if (muscle) {
      for (let j = 0; j < 3; j++)
        box(root, 0.07, 0.151, 0.035, tailMat, s * (0.437 + 0.14 * j), T - 0.145, L + 0.061).rotation.z =
          -s * 0.29;
    } else if (rally) {
      sign(
        [
          [0.39, T - 0.14, L + 0.064],
          [0.684, T - 0.14, L + 0.064],
          [0.696, T - 0.03, L + 0.043],
          [0.66, T + 0.144, h - 0.083],
        ],
        0.041,
        tailMat,
      );
    } else {
      sign(
        [
          [0.005, T - 0.131, L + 0.064],
          [0.344, T - 0.131, L + 0.064],
          [0.56, T - 0.163, L + 0.064],
          [tw * 0.88, T - 0.088, L + 0.064],
        ],
        0.022,
        tailMat,
      );
      sign(
        [
          [0.52, T - 0.212, L + 0.064],
          [tw * 0.84, T - 0.158, L + 0.064],
        ],
        0.014,
        tailMat,
      );
    }
    const ex = s * (supercar ? 0.185 : tw * 0.687),
      ey = base + (supercar ? 0.193 : 0.118);
    disc(ex, ey, L + 0.084, 0.089, silver);
    disc(ex, ey, L + 0.095, 0.07, black);
    flames.push(buildFlame(root, ex, ey, L + 0.124));
    if (muscle || sport) {
      disc(ex - s * 0.186, ey, L + 0.084, 0.082, silver);
      disc(ex - s * 0.186, ey, L + 0.095, 0.064, black);
    }
    if (supercar || rally) {
      const y = rally ? H : T + 0.225,
        z = rally ? b + 0.17 : L - 0.195;
      box(root, 0.037, 0.25, 0.107, black, s * 0.52, y + 0.054, z);
      box(root, 0.045, 0.132, 0.33, bodyMat, s * W * 0.935, y + 0.171, z);
    }
    if (supercar) {
      for (let j = 0; j < 6; j++)
        box(
          root,
          0.365,
          0.019,
          0.056,
          black,
          s * 0.421,
          belt(h + 0.086 + j * 0.094) + 0.024,
          h + 0.086 + j * 0.094,
        );
    }
  }
  if (supercar || rally) {
    box(
      root,
      W * 1.87,
      0.052,
      0.303,
      black,
      0,
      rally ? H + 0.179 : T + 0.405,
      rally ? b + 0.17 : L - 0.195,
    ).rotation.x = -0.12;
  } else if (!suv) {
    line(
      root,
      [
        [-tw * 0.958, T + 0.02, L - 0.071],
        [-0.52, T + 0.078, L - 0.03],
        [0, T + 0.072, L - 0.019],
        [0.52, T + 0.078, L - 0.03],
        [tw * 0.958, T + 0.02, L - 0.071],
      ],
      0.04,
      muscle ? black : bodyMat,
    );
  }
  if (muscle || rally) {
    const z = muscle ? -1.15 : (a + b) / 2;
    const y = muscle ? belt(z) : H + 0.05;
    box(root, 0.5, 0.097, 0.48, bodyMat, 0, y + 0.041, z).rotation.x = -0.08;
    box(root, 0.43, 0.051, 0.02, black, 0, y + 0.038, z - 0.24);
  }
  box(root, 0.32, 0.083, 0.02, silver, 0, T - 0.312, L + 0.024);
  box(root, 0.286, 0.064, 0.022, black, 0, T - 0.312, L + 0.03);
  for (let i = -2; i <= 2; i++)
    box(root, 0.021, 0.032, 0.012, silver, i * 0.043, T - 0.312, L + 0.043).rotation.z = -0.26;
  // Wrap the fascia around each corner and roll the upper body into both bumpers.
  root.updateMatrixWorld(true);
  const inverse = root.matrixWorld.clone().invert(),
    temp = V(0, 0, 0);
  const done = new Set();
  root.traverse((m) => {
    if (!m.isMesh || m.material.transparent || done.has(m.geometry)) return;
    const g = m.geometry,
      pos = g.attributes.position;
    done.add(g);
    const local = inverse.clone().multiply(m.matrixWorld),
      back = local.clone().invert();
    let changed = false;
    for (let i = 0; i < pos.count; i++) {
      temp.fromBufferAttribute(pos, i).applyMatrix4(local);
      const { x, y, z } = temp,
        d = Math.abs(z);
      if (d < L - 0.36) continue;
      const t = THREE.MathUtils.smoothstep(d, L - 0.36, L);
      const top = z < 0 ? N : T;
      const curve = (suv || muscle ? 0.11 : 0.19) * (x / W) ** 2 + 0.064 * Math.pow(Math.abs(x) / W, 6);
      const lip = 0.061 * Math.pow(Math.max(0, (y - top + 0.14) / 0.163), 2);
      temp.z -=
        Math.sign(z) *
        t *
        (curve + Math.min(0.064, lip) + 0.047 * Math.exp(-Math.pow((y - base) / 0.115, 2)));
      temp.applyMatrix4(back);
      pos.setXYZ(i, temp.x, temp.y, temp.z);
      changed = true;
    }
    if (changed) {
      g.computeVertexNormals();
      g.computeBoundingSphere();
    }
  });

  batchParts(root);
  for (const w of wheels) batchParts(w.tire, true);
  root.traverse((m) => {
    if (m.isMesh) m.castShadow = m.receiveShadow = !m.material.transparent;
  });
  return {
    bodyMat,
    stripeMat,
    wheels,
    flames,
    tailMat,
    wheelRadius: R,
    dims: V(W * 2, H + 0.07, L * 2),
  };
}
// The instrument faces use the same speed and boost state as the vehicle.
function buildCockpit(root, type, hood) {
  const index = CAR_TYPES.indexOf(type);
  const [sport, muscle, supercar, rally, suv] = CAR_TYPES.map((t) => t === type);
  const color = ['#ff4145', '#ffae54', '#70f6e5', '#e1fc44', '#8acfff'][index];
  const name = ['GT  /  SPORT', 'V8  /  CLASSIC', 'S  /  CORSA', 'R  /  STAGE', 'X  /  TOUR'][index];
  const leather = finish(suv ? 0x392d29 : 0x17191e),
    dark = finish(0x080a0e),
    steel = finish(0x94969b, 0.28);
  const accent = new THREE.MeshBasicMaterial({ color });
  const trim = finish([0x9d1024, 0x76452b, 0x096962, 0x203766, 0x945836][index]);
  const hub = finish(0x22262c);
  const sides = [-1, 1];
  const oval = (parent, x, y, z, w, h, d, mat) => {
    const m = part(parent, new THREE.SphereGeometry(1, 32, 18), mat, x, y, z);
    m.scale.set(w, h, d);
    return m;
  };
  const ring = (parent, x, y, z, r, t, mat) =>
    part(parent, new THREE.TorusGeometry(r, t, 12, 64), mat, x, y, z);
  const dial = (parent, x, y, z, r, mat) => {
    const m = part(parent, new THREE.CylinderGeometry(r, r, 0.013, 48), mat, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  // Rounded bezels, console, leather pads and multifunction switches.
  function pad(parent, x, y, z, w, h, d, r, mat) {
    const s = new THREE.Shape(),
      a = w / 2,
      b = h / 2;
    s.moveTo(-a + r, -b);
    s.lineTo(a - r, -b);
    s.quadraticCurveTo(a, -b, a, -b + r);
    s.lineTo(a, b - r);
    s.quadraticCurveTo(a, b, a - r, b);
    s.lineTo(-a + r, b);
    s.quadraticCurveTo(-a, b, -a, b - r);
    s.lineTo(-a, -b + r);
    s.quadraticCurveTo(-a, -b, -a + r, -b);
    return part(
      parent,
      new THREE.ExtrudeGeometry(s, {
        depth: d,
        bevelSize: 0.002,
        bevelThickness: 0.002,
        bevelSegments: 3,
      }),
      mat,
      x,
      y,
      z - d,
    );
  }
  const textures = [];
  // Fine-grained vinyl, brushed wood and woven racing trim.
  function surface(mat, kind, tint) {
    if (typeof document === 'undefined') return;
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 256;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = tint;
    ctx.fillRect(0, 0, 256, 256);
    const pixels = ctx.getImageData(0, 0, 256, 256);
    let seed = 36;
    for (let y = 0; y < 256; y++)
      for (let x = 0; x < 256; x++) {
        seed = (seed * 16807) % 2147483647;
        const noise = seed / 2147483647;
        const weave = (Math.floor((x + y) / 6) + Math.floor((x - y) / 10)) % 2;
        const q =
          kind === 'wood'
            ? Math.sin(y * 1.4 + 3 * Math.sin(x * 0.038 + y * 0.041)) + noise
            : kind === 'carbon'
              ? (weave === 0 ? 0.54 : -0.62) + noise * 0.6
              : noise - 0.48;
        const a = Math.abs(q) * (kind === 'vinyl' ? 0.105 : 0.09);
        for (let c = 0; c < 3; c++) {
          const offset = 4 * (y * 256 + x) + c;
          pixels.data[offset] = pixels.data[offset] * (1 - a) + (q > 0 ? 255 : 0) * a;
        }
      }
    ctx.putImageData(pixels, 0, 0);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(2, 3);
    tex.anisotropy = 4;
    mat.color.set(0xffffff);
    mat.map = tex;
    textures.push(tex);
  }
  surface(leather, 'vinyl', suv ? '#453832' : '#1d2025');
  if (muscle || suv) surface(trim, 'wood', muscle ? '#73452a' : '#69422f');
  if (supercar || rally) surface(trim, 'carbon', supercar ? '#171d22' : '#18293d');
  function display(x, y, z, w, h, res = 1024) {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = res;
    canvas.height = Math.round((res * h) / w);
    const ctx = canvas.getContext('2d');
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    textures.push(map);
    part(
      root,
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map, toneMapped: false }),
      x,
      y,
      z,
    );
    return { ctx, map, w: canvas.width, h: canvas.height };
  }
  // A sculpted cowl and two raised fenders, seen over the dash.
  const seq = (n, fn) => Array.from({ length: n + 1 }, (_, i) => fn(i / n));
  sheet(
    root,
    seq(28, (u) =>
      seq(38, (v) => {
        const t = v * 2 - 1;
        return [
          t * (0.92 - 0.11 * u),
          -0.318 - 0.13 * u * u + 0.065 * Math.exp(-((Math.abs(t) - 0.8) ** 2) / 0.022),
          -0.55 - u * (muscle ? 1.67 : 1.38),
        ];
      }),
    ),
    hood,
  );
  if (muscle) pad(root, 0, -0.308, -1.14, 0.47, 0.096, 0.38, 0.025, hood);
  for (const s of sides) {
    line(
      root,
      [
        [s * 0.98, -0.48, -0.19],
        [s * 0.86, -0.19, -0.31],
        [s * 0.685, 0.32, -0.14],
      ],
      0.055,
      leather,
    );
    line(
      root,
      [
        [s * 0.916, -0.48, -0.19],
        [s * 0.8, -0.19, -0.31],
        [s * 0.63, 0.32, -0.14],
      ],
      0.012,
      dark,
    );
    line(
      root,
      [
        [s * 0.91, -0.21, -0.33],
        [s * 0.872, -0.159, 0.06],
        [s * 0.85, -0.155, 0.45],
      ],
      0.046,
      leather,
    );
    if (rally)
      line(
        root,
        [
          [s * 0.82, -0.35, -0.25],
          [s * 0.715, 0.25, -0.13],
        ],
        0.025,
        trim,
      );
  }
  pad(root, 0, 0.366, -0.105, 2.3, 0.39, 0.26, 0.05, leather);
  // This surface can be connected to a rear-facing camera by the host.
  box(root, 0.032, 0.084, 0.032, dark, 0.029, 0.218, -0.235);
  pad(root, 0.029, 0.132, -0.198, 0.323, 0.101, 0.029, 0.026, dark);
  const mirror = part(
    root,
    new THREE.PlaneGeometry(0.299, 0.079),
    new THREE.MeshBasicMaterial({ color: 0x8a9cac }),
    0.029,
    0.132,
    -0.193,
  );
  mirror.name = 'rearView';
  box(root, 0.018, 0.003, 0.004, accent, 0.03, 0.087, -0.192);
  pad(root, 0, -0.49, -0.299, 2.04, 0.51, 0.45, 0.064, leather);
  oval(root, 0, -0.264, -0.514, 1.06, 0.075, 0.253, leather);
  pad(root, 0, -0.361, -0.267, 1.95, 0.125, 0.085, 0.032, trim);
  for (const y of [-0.299, -0.411])
    line(
      root,
      [
        [-0.94, y, -0.276],
        [-0.41, y, -0.253],
        [0.15, y, -0.251],
        [0.91, y, -0.271],
      ],
      0.004,
      steel,
    );
  line(
    root,
    [
      [-0.91, -0.314, -0.261],
      [-0.32, -0.314, -0.252],
      [0.15, -0.314, -0.249],
      [0.89, -0.314, -0.265],
    ],
    0.0028,
    accent,
  );
  // Instrument binnacle, with separate gauge hoods on the V8.
  const dx = -0.29;
  for (let j = 0; j < 54; j++) {
    const x = 0.284 + j * 0.009;
    box(root, 0.005, 0.0015, 0.003, steel, x, -0.338, -0.262);
  }
  oval(root, dx, -0.276, -0.41, 0.296, 0.126, 0.155, dark);
  if (muscle)
    for (const s of sides) oval(root, dx + s * 0.131, -0.24, -0.39, 0.132, 0.119, 0.13, leather);
  pad(root, dx, -0.253, -0.262, 0.493, 0.194, 0.085, 0.049, leather);
  pad(root, dx, -0.253, -0.256, 0.472, 0.179, 0.021, 0.032, steel);
  pad(root, dx, -0.253, -0.251, 0.466, 0.173, 0.021, 0.03, dark);
  const cluster = display(dx, -0.253, -0.245, 0.439, 0.15);
  function vent(x, y) {
    if (sport || muscle) {
      dial(root, x, y, -0.232, 0.063, dark);
      ring(root, x, y, -0.22, 0.06, 0.006, steel);
      for (let j = -2; j <= 2; j++)
        box(root, 0.1 - 0.008 * j * j, 0.006, 0.014, hub, x, y + 0.018 * j, -0.217);
      box(root, 0.032, 0.01, 0.011, steel, x, y, -0.206);
    } else {
      pad(root, x, y, -0.235, 0.151, 0.085, 0.054, 0.016, steel);
      pad(root, x, y, -0.229, 0.144, 0.078, 0.042, 0.014, dark);
      for (let j = -2; j <= 2; j++) box(root, 0.129, 0.004, 0.013, hub, x, y + 0.013 * j, -0.219);
      box(root, 0.026, 0.009, 0.012, steel, x, y, -0.212);
    }
  }
  vent(-0.659, -0.282);
  vent(0.432, -0.288);
  const cx = suv ? 0.145 : 0.112,
    cy = suv ? -0.244 : -0.283;
  const width = suv ? 0.386 : 0.304;
  let consoleFace;
  if (muscle) {
    pad(root, cx, cy, -0.231, 0.304, 0.153, 0.06, 0.015, steel);
    pad(root, cx, cy, -0.224, 0.293, 0.14, 0.06, 0.013, dark);
    const radio = display(cx, cy + 0.024, -0.22, 0.255, 0.056, 640);
    if (radio) {
      const c = radio.ctx;
      c.fillStyle = '#271b0d';
      c.fillRect(0, 0, 640, 141);
      for (let i = 0; i <= 50; i++) {
        c.fillStyle = '#ffdc9e';
        c.fillRect(19 + i * 12, 23, 2, i % 5 === 0 ? 41 : 20);
        if (i % 5 === 0) label(c, 88 + i * 0.4, 20 + i * 12, 96, 23, '#ffdb93');
      }
      c.fillStyle = '#fa3d13';
      c.fillRect(325, 6, 6, 119);
    }
    for (let j = -2; j <= 2; j++)
      pad(root, cx + j * 0.031, cy - 0.034, -0.209, 0.024, 0.023, 0.018, 0.003, steel);
    for (const s of sides) {
      dial(root, cx + s * 0.112, cy - 0.034, -0.212, 0.024, steel);
      dial(root, cx + s * 0.112, cy - 0.034, -0.2, 0.018, dark);
    }
  } else if (rally) {
    pad(root, cx, cy, -0.226, 0.299, 0.188, 0.062, 0.018, trim);
    for (let j = -1; j <= 1; j++) {
      const x = cx + j * 0.089;
      dial(root, x, cy + 0.038, -0.21, 0.039, dark);
      ring(root, x, cy + 0.038, -0.201, 0.038, 0.0028, steel);
      for (let k = 0; k <= 8; k++) {
        const a = 2.45 - k * 0.6;
        box(
          root,
          0.002,
          0.006,
          0.003,
          steel,
          x + 0.031 * Math.sin(a),
          cy + 0.038 + 0.031 * Math.cos(a),
          -0.199,
        ).rotation.z = -a;
      }
      line(
        root,
        [
          [x, cy + 0.038, -0.197],
          [x + 0.028 * Math.sin(j + 0.3), cy + 0.038 + 0.028 * Math.cos(j + 0.3), -0.197],
        ],
        0.0019,
        accent,
      );
    }
    for (let i = -2; i <= 2; i++) {
      const x = cx + i * 0.046;
      dial(root, x, cy - 0.043, -0.211, 0.014, steel);
      box(root, 0.007, 0.026, 0.009, steel, x, cy - 0.041, -0.197).rotation.x = 0.7;
      dial(root, x, cy - 0.061, -0.208, 0.004, i === 2 ? dark : accent);
    }
  } else {
    pad(root, cx, cy, -0.236, width, 0.19, 0.076, 0.021, steel);
    pad(root, cx, cy, -0.229, width - 0.007, 0.183, 0.055, 0.018, dark);
    consoleFace = display(cx, cy, -0.222, width - 0.03, 0.159, 768);
  }
  for (const s of sides) {
    dial(root, cx + s * 0.103, cy - 0.125, -0.221, 0.03, steel);
    dial(root, cx + s * 0.103, cy - 0.125, -0.211, 0.026, dark);
    box(root, 0.003, 0.01, 0.005, accent, cx + s * 0.103, cy - 0.107, -0.201);
  }
  for (let j = -2; j <= 2; j++)
    pad(root, cx + j * 0.03, cy - 0.125, -0.207, 0.023, 0.018, 0.021, 0.004, j === 0 ? trim : hub);
  // Tilted wheel with leather grips, shifter paddles, spokes and center badge.
  const wheel = new THREE.Group();
  root.add(wheel);
  wheel.position.set(dx, -0.322, -0.128);
  const radius = supercar ? 0.162 : suv ? 0.186 : 0.178;
  const rimPoints = seq(96, (t) => {
    const q = supercar ? 2.53 + t * 4.365 : t * 2 * Math.PI;
    return [
      Math.cos(q) * radius,
      Math.min(supercar ? 0.73 : 1, Math.max(supercar ? -0.71 : sport ? -0.86 : -1, Math.sin(q))) *
        radius,
      0,
    ];
  });
  line(wheel, rimPoints, muscle ? 0.014 : 0.019, muscle ? trim : dark);
  line(
    wheel,
    rimPoints.map(([x, y]) => [x * 0.927, y * 0.927, 0.012]),
    0.0019,
    suv ? steel : trim,
  );
  for (const s of sides) {
    const x = s * radius;
    oval(wheel, x * 0.964, 0.001, 0, 0.024, 0.065, 0.023, leather);
    pad(root, dx + s * 0.152, -0.298, -0.163, 0.028, 0.105, 0.017, 0.009, steel);
    const spoke = pad(wheel, s * 0.104, -0.006, -0.003, 0.13, 0.05, 0.023, 0.017, muscle ? steel : hub);
    spoke.rotation.z = s * 0.14;
    if (!rally) {
      pad(wheel, s * 0.104, -0.004, 0.005, 0.06, 0.036, 0.008, 0.008, dark);
      for (let i = -1; i <= 1; i++)
        box(wheel, 0.009, 0.003, 0.002, steel, s * 0.105 + i * 0.015, 0.002, 0.009);
      box(wheel, 0.026, 0.004, 0.002, accent, s * 0.104, -0.011, 0.01);
    } else dial(wheel, s * 0.11, 0, 0.01, 0.013, s === 1 ? accent : trim);
    line(
      wheel,
      [
        [s * 0.024, -0.036, 0],
        [s * 0.032, -0.092, -0.009],
        [s * 0.038, supercar ? -0.11 : -0.15, 0],
      ],
      0.012,
      steel,
    );
  }
  if (!suv && !muscle && !supercar) line(wheel, rimPoints.slice(23, 26), 0.0205, accent);
  const lamps = [];
  if (supercar) {
    for (const pt of [rimPoints[0], rimPoints.at(-1)]) oval(wheel, ...pt, 0.019, 0.019, 0.019, dark);
    for (let j = -5; j <= 5; j++) lamps.push(dial(wheel, j * 0.011, 0.041, 0.017, 0.0036, accent));
  }
  if (muscle || rally) dial(wheel, 0, 0, 0.009, 0.063, leather);
  else pad(wheel, 0, -0.009, 0.016, 0.151, 0.111, 0.045, 0.041, leather);
  ring(wheel, 0, 0, 0.021, 0.032, 0.003, steel);
  dial(wheel, 0, 0, 0.019, 0.03, dark);
  for (let i = -1; i <= 1; i++)
    box(wheel, 0.006, 0.026, 0.003, i === -1 ? accent : steel, i * 0.011, 0, 0.028).rotation.z = -0.31;
  function label(c, t, x, y, size, fill = '#edf4fa', align = 'center') {
    c.fillStyle = fill;
    c.font = 'bold ' + size + 'px Arial';
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(t, x, y);
  }
  function arc(c, x, y, r, a, b, col, width) {
    c.beginPath();
    c.arc(x, y, r, a, b);
    c.strokeStyle = col;
    c.lineWidth = width;
    c.stroke();
  }
  function gauge(c, x, y, r, fraction, limit, unit) {
    const start = 2.33,
      span = 4.76;
    arc(c, x, y, r, 0, Math.PI * 2, '#566370', 5);
    arc(c, x, y, r - 10, start, start + span, '#303d48', 10);
    arc(c, x, y, r - 10, start, start + span * fraction, color, 9);
    for (let i = 0; i <= 40; i++) {
      const angle = start + (span * i) / 40,
        major = i % 5 === 0;
      arc(c, x, y, r - 23, angle - 0.012, angle + 0.012, major ? 'white' : '#94a5ae', major ? 16 : 7);
      if (major)
        label(
          c,
          Math.round((limit * i) / 40),
          x + Math.cos(angle) * (r - 47),
          y + Math.sin(angle) * (r - 47),
          23,
        );
    }
    c.save();
    c.translate(x, y);
    c.rotate(start + span * fraction);
    c.fillStyle = color;
    c.fillRect(-15, -3, r - 11, 6);
    c.restore();
    arc(c, x, y, 10, 0, 6.29, '#abb8c0', 10);
    label(c, unit, x, y + 40, 20);
  }
  let last = '';
  function update(speed, steer, nitro, brake) {
    wheel.rotation.z = -steer * 1.24;
    if (!cluster || !root.visible) return;
    const k = Math.round(speed * 3.6);
    const key = [k, nitro, brake].join('.');
    if (key === last) return;
    last = key;
    const gear = Math.min(7, Math.floor(k / 49) + 1),
      rpm = Math.min(0.995, 0.108 + (k - (gear - 1) * 49) * 0.016);
    lamps.forEach((lamp, j) => (lamp.material = j < rpm * 11 ? accent : hub));
    const { ctx: c, w, h } = cluster;
    c.fillStyle = '#05090e';
    c.fillRect(0, 0, w, h);
    if (supercar || rally) {
      for (let j = 0; j < 32; j++) {
        c.fillStyle = j / 32 < rpm ? (j > 26 ? '#ff4137' : color) : '#23313d';
        c.fillRect(249 + j * 16.4, 86, 13, 16 + j * 0.5);
      }
      label(c, 'G' + gear, 290, 191, 106, color);
      label(c, 'RPM', 735, 153, 29);
      label(c, Math.round(rpm * 8000), 735, 211, 52, color);
    } else {
      gauge(c, 273, 188, 110, rpm, 8, '×1000');
      gauge(c, 751, 188, 110, k / 360, 360, 'KM/H');
      label(c, 'D' + gear, 512, 91, 36, color);
    }
    label(c, k, 512, 171, 111);
    label(c, 'KM/H', 512, 249, 27);
    label(c, brake ? 'BRAKE' : nitro ? 'NITRO' : name, 512, 287, 29, brake ? '#ff413a' : color);
    cluster.map.needsUpdate = true;
    if (!consoleFace) return;
    const { ctx: d, w: dw, h: dh } = consoleFace;
    d.fillStyle = '#0c131d';
    d.fillRect(0, 0, dw, dh);
    d.setTransform(1, 0, 0, dh / 445, 0, 0);
    label(d, name, 40, 55, 38, color, 'left');
    label(d, 'D' + gear, 700, 55, 38);
    d.fillStyle = '#293645';
    d.fillRect(38, 95, 690, 3);
    if (suv || sport) {
      d.save();
      d.beginPath();
      d.rect(0, 100, dw, 264);
      d.clip();
      d.translate(380, 230);
      d.rotate(-0.29);
      for (let i = -7; i < 8; i++) {
        d.fillStyle = '#293744';
        d.fillRect(-500, i * 56, 1000, 7);
        d.fillRect(i * 92, -330, 8, 670);
      }
      d.fillStyle = color;
      d.fillRect(-8, -360, 16, 720);
      d.restore();
      label(d, '▲', 380, 239, 70);
      label(d, 'SALT FLATS', 538, 166, 26);
    } else {
      ['ROAD SPEED', 'ENGINE RPM', 'BOOST'].forEach((t, i) => {
        label(d, t, 40, 150 + i * 78, 28, '#bdc9d2', 'left');
        d.fillStyle = '#283744';
        d.fillRect(340, 135 + i * 78, 372, 26);
        d.fillStyle = color;
        d.fillRect(340, 135 + i * 78, 372 * [k / 360, rpm, Number(nitro)][i], 26);
      });
    }
    label(d, '21°       AUTO         A/C          21°', 384, 405, 32);
    consoleFace.map.needsUpdate = true;
  }
  return { update, mirror, dispose: () => textures.forEach((t) => t.dispose()) };
}

// ---------- public API ----------

export function createCarModel({ type = 'sport', color = undefined, scale = 1 } = {}) {
  const group = new THREE.Group();
  const vehicle = new THREE.Group();
  const paints = { ...PAINT };
  const interior = new THREE.Group();
  interior.visible = false;
  group.add(vehicle, interior);
  group.userData.setCockpit = (inside) => {
    vehicle.visible = !inside;
    interior.visible = inside;
  };
  let cockpit;
  const hood = finish(0xeeeeee, 0.45);
  group.scale.setScalar(scale);

  const api = {
    group,
    type,
    color,
    scale,
    wheels: [],
    flames: [],
    wheelRadius: 0.37,
    nitroLevel: 0,
    size: new THREE.Vector3(), // world-space size, used for collision bounds
    tailMat: null,
    tailGlow: 0.9,
  };

  api.setCarType = (newType = api.type, newColor = paints[newType]) => {
    if (!SPECS[newType]) {
      console.warn(`[carModel] Unknown type "${newType}". Use: ${CAR_TYPES.join(', ')}`);
      return api;
    }
    cockpit?.dispose();
    disposeTree(interior);
    disposeTree(vehicle);
    cockpit = buildCockpit(interior, newType, hood);
    api.mirror = cockpit.mirror;
    const built = buildVehicle(vehicle, newType, newColor);
    paints[newType] = newColor;
    api.bodyMat = built.bodyMat;
    api.stripeMat = built.stripeMat;
    hood.color.set(newColor);
    group.userData.eyeHeight = SPECS[newType][11] - 0.12;
    interior.position.y = group.userData.eyeHeight;
    api.type = newType;
    api.color = newColor;
    api.wheels = built.wheels;
    api.flames = built.flames;
    api.tailMat = built.tailMat;
    api.wheelRadius = built.wheelRadius;
    api.size.copy(built.dims).multiplyScalar(scale);
    api.nitroLevel = 0;
    return api;
  };

  /**
   * @param {number} dt seconds
   * @param {number} speed forward speed (world units/sec)
   * @param {number} steer -1 (left) .. +1 (right): turns the front wheels
   * @param {boolean} nitroActive shows and scales the exhaust flames
   * @param {boolean} braking brightens the taillights
   */
  api.update = (
    dt,
    speed = 0,
    steer = 0,
    nitroActive = false,
    braking = false,
    distance = speed * dt,
  ) => {
    cockpit.update(speed, steer, nitroActive, braking);
    const spin = distance / (api.wheelRadius * scale);
    for (const w of api.wheels) {
      w.tire.rotation.x -= spin;
      if (w.front) w.pivot.rotation.y += (-steer * 0.5 - w.pivot.rotation.y) * Math.min(1, dt * 10);
    }

    // Taillight glow brightens under braking
    const glowTarget = braking ? 3 : 0.9;
    api.tailGlow += (glowTarget - api.tailGlow) * Math.min(1, dt * 14);
    if (api.tailMat) api.tailMat.emissiveIntensity = api.tailGlow;

    // Nitro flames: fade in/out, then flicker in length and color while active
    api.nitroLevel += ((nitroActive ? 1 : 0) - api.nitroLevel) * Math.min(1, dt * 12);
    const lvl = api.nitroLevel;
    for (const f of api.flames) {
      f.group.visible = lvl > 0.03;
      if (!f.group.visible) continue;
      const flick = 1.7 + Math.random() * 0.9;
      f.group.scale.set(lvl, lvl, lvl * flick);
      f.outer.material.color.setHSL(0.05 + Math.random() * 0.05, 1, 0.5);
      f.inner.scale.z = 0.55 + Math.random() * 0.25;
    }
  };

  api.setColor = (value) => {
    api.color = paints[api.type] = new THREE.Color(value).getHex();
    hood.color.set(api.color);
    api.bodyMat.color.set(api.color);
    const { l } = hood.color.getHSL({});
    api.stripeMat.color.set(l < 0.12 ? 0xeeeeee : l > 0.75 ? 0x111111 : 0x10161c);
  };
  api.dispose = () => {
    cockpit.dispose();
    disposeTree(group);
  };
  api.setCarType(type, color);
  return api;
}

/** Functional form: swap the car's mesh live (e.g. in the lobby). */
export function setCarType(car, type, color) {
  return car.setCarType(type, color);
}
