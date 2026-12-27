// Våben og ting på jorden, bygget af kasser og rør. Løbet peger mod +z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const box = (w, h, d, x, y, z, c, rx = 0) => [new THREE.BoxGeometry(w, h, d).rotateX(rx).translate(x, y, z), c],
  pipe = (r, l, x, y, z, c, r2 = r, n = 12) => [new THREE.CylinderGeometry(r2, r, l, n).rotateX(Math.PI / 2).translate(x, y, z), c],
  D = '#22313a',
  S = '#8fa3ab';
const make = {
  pistol: () => [box(0.07, 0.1, 0.32, 0, 0.03, 0.08, S), box(0.06, 0.19, 0.09, 0, -0.08, -0.03, D, 0.25)],
  smg: () => [box(0.09, 0.14, 0.42, 0, 0, 0.05, '#ff7a2f'), box(0.06, 0.26, 0.08, 0, -0.18, 0.1, D), box(0.06, 0.16, 0.08, 0, -0.13, -0.1, D, 0.3), pipe(0.025, 0.2, 0, 0.02, 0.34, D), box(0.05, 0.05, 0.2, 0, 0.02, -0.25, D)],
  shotgun: () => [pipe(0.038, 0.7, -0.03, 0.03, 0.3, D), pipe(0.038, 0.7, 0.03, 0.03, 0.3, D), box(0.11, 0.09, 0.24, 0, -0.03, 0.32, '#b65a3c'), box(0.09, 0.13, 0.42, 0, -0.03, -0.18, '#b65a3c', 0.14)],
  rifle: () => [box(0.09, 0.14, 0.56, 0, 0, 0.02, '#2f8a6a'), pipe(0.026, 0.4, 0, 0.02, 0.48, D), box(0.06, 0.22, 0.1, 0, -0.16, 0.1, D, -0.25), box(0.06, 0.16, 0.07, 0, -0.13, -0.12, D, 0.3), box(0.07, 0.12, 0.24, 0, -0.02, -0.36, '#2f8a6a'), box(0.04, 0.05, 0.16, 0, 0.1, 0.02, D)],
  sniper: () => [box(0.08, 0.12, 0.6, 0, 0, -0.06, '#3a5fd9'), pipe(0.022, 0.8, 0, 0.02, 0.62, D), pipe(0.036, 0.1, 0, 0.02, 1.02, D), pipe(0.045, 0.3, 0, 0.13, 0.02, D, 0.055), box(0.07, 0.17, 0.26, 0, -0.04, -0.46, '#3a5fd9'), box(0.05, 0.14, 0.07, 0, -0.12, -0.12, D, 0.3)],
  rocket: () => [pipe(0.12, 0.95, 0, 0.05, 0.05, '#5c6f4a', 0.12, 16), pipe(0.16, 0.14, 0, 0.05, -0.46, D, 0.12, 16), pipe(0.09, 0.22, 0, 0.05, 0.62, '#e5383b', 0.01), box(0.06, 0.18, 0.08, 0, -0.14, 0.05, D, 0.2), box(0.05, 0.12, 0.05, 0.13, 0.17, 0.12, D)],
  medkit: () => [box(0.55, 0.4, 0.26, 0, 0, 0, '#f2f6f5'), box(0.12, 0.28, 0.28, 0, 0, 0, '#e5383b'), box(0.28, 0.12, 0.28, 0, 0, 0, '#e5383b'), box(0.2, 0.05, 0.06, 0, 0.23, 0, D)],
  ammo: () => [box(0.5, 0.3, 0.34, 0, -0.04, 0, '#5c6f4a'), box(0.54, 0.06, 0.38, 0, 0.13, 0, D), ...[-0.14, 0, 0.14].map((x) => [new THREE.CylinderGeometry(0.04, 0.04, 0.16, 10).translate(x, 0.22, 0), '#ffc61a'])],
};
const done = {},
  mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15 });
export function gun(id) {
  done[id] ||= mergeGeometries(
    make[id]().map(([g, c]) => {
      g = g.toNonIndexed();
      const k = new THREE.Color(c),
        a = new Float32Array(g.attributes.position.count * 3);
      for (let i = 0; i < a.length; i += 3) k.toArray(a, i);
      return g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    }),
  );
  const m = new THREE.Mesh(done[id], mat);
  m.castShadow = true;
  m.userData.shared = true;
  return m;
}
