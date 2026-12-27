// Bygger en bots krop i Three.js ud fra dens design. Designet er kun en liste af former og tal, aldrig kode.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RULES } from '../rules.js';
const RAD = Math.PI / 180,
  V = (p) => new THREE.Vector3(...p);
const crystal = { 4: THREE.TetrahedronGeometry, 8: THREE.OctahedronGeometry, 12: THREE.DodecahedronGeometry, 20: THREE.IcosahedronGeometry };
const shape = {
  box: (p) => (p.round > 0.002 ? new RoundedBoxGeometry(...p.size, 3, Math.min(p.round, Math.min(...p.size) / 2 - 0.001)) : new THREE.BoxGeometry(...p.size)),
  ball: (p) => new THREE.SphereGeometry(p.r, 24, 16),
  cylinder: (p) => new THREE.CylinderGeometry(p.top, p.r, p.h, p.sides),
  cone: (p) => new THREE.ConeGeometry(p.r, p.h, p.sides),
  capsule: (p) => new THREE.CapsuleGeometry(p.r, p.h, 6, 14),
  ring: (p) => new THREE.TorusGeometry(p.r, p.thick, 10, 36, p.arc * RAD),
  crystal: (p) => new crystal[p.faces](p.r),
  lathe: (p) => new THREE.LatheGeometry(p.points.map(([x, y]) => new THREE.Vector2(x, y)), 28),
  plate: (p) => {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape(p.points.map(([x, y]) => new THREE.Vector2(x, y))), {
      depth: p.thick,
      bevelEnabled: p.round > 0,
      bevelSize: p.round,
      bevelThickness: p.round,
      bevelSegments: 3,
    });
    return g.translate(0, 0, -p.thick / 2);
  },
  tube: (p) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p.points.map(V)), 20, p.r, 8),
};
const PLAIN = { parts: [{ s: 'box', size: [0.9, 1.6, 0.7], round: 0.1, at: [0, 0.8, 0], turn: [0, 0, 0], color: '#9fb4bd', metal: 0, rough: 0.6, glow: 0, clear: 0 }] };

export function makeBody(spec) {
  const parts = spec.parts?.length ? spec.parts : PLAIN.parts,
    root = new THREE.Group(),
    fit = new THREE.Group(),
    mats = [],
    live = [],
    asked = new Set(parts.map((p) => p.in).filter((i) => i !== undefined)),
    nodes = [],
    piles = new Map();
  root.add(fit);
  const pile = (parent, p, m) => {
    let g;
    try {
      g = shape[p.s](p);
    } catch {
      return;
    }
    if (g.index) g = g.toNonIndexed();
    g.deleteAttribute('uv');
    if (m) g.applyMatrix4(m);
    const c = new THREE.Color(p.color),
      n = g.attributes.position.count,
      a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    const key = [parent.id, p.metal, p.rough, p.clear, p.glow, p.glow ? p.color : ''].join('|');
    if (!piles.has(key)) piles.set(key, { parent, p, L: [] });
    piles.get(key).L.push(g);
  };
  parts.forEach((p, i) => {
    const parent = nodes[p.in] || fit,
      place = new THREE.Object3D();
    place.position.set(...p.at);
    place.rotation.set(...p.turn.map((v) => v * RAD));
    if (p.stretch) place.scale.set(...p.stretch);
    if (p.s === 'group' || asked.has(i) || p.spin || p.swing || p.bob) {
      const n = (nodes[i] = new THREE.Group());
      n.position.copy(place.position);
      n.rotation.copy(place.rotation);
      n.scale.copy(place.scale);
      parent.add(n);
      if (p.spin || p.swing || p.bob) live.push({ n, p, turn: 0, base: n.rotation.clone(), y: n.position.y });
      if (p.s !== 'group') pile(n, p);
    } else {
      place.updateMatrix();
      pile(parent, p, place.matrix);
    }
  });
  for (const { parent, p, L } of piles.values()) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: p.metal, roughness: p.rough, side: THREE.DoubleSide });
    if (p.glow) {
      m.emissive.set(p.color);
      m.emissiveIntensity = p.glow;
    }
    if (p.clear) {
      m.transparent = true;
      m.opacity = 1 - p.clear;
    }
    const q = new THREE.Mesh(mergeGeometries(L), m);
    q.castShadow = q.receiveShadow = true;
    mats.push(m);
    parent.add(q);
    L.forEach((g) => g.dispose());
  }
  const move = (t, dt, walk) => {
    for (const o of live) {
      const { p, n } = o,
        on = (q) => (q.when === 'walk' ? walk : 1),
        wave = (q) => Math.sin(t * q.speed * Math.PI * 2 + q.phase);
      if (p.spin) n.rotation[p.spin.axis] = o.base[p.spin.axis] + (o.turn += p.spin.speed * dt * on(p.spin));
      if (p.swing) n.rotation[p.swing.axis] = (p.spin?.axis === p.swing.axis ? n.rotation[p.swing.axis] : o.base[p.swing.axis]) + p.swing.deg * RAD * wave(p.swing) * on(p.swing);
      if (p.bob) n.position.y = o.y + p.bob.by * wave(p.bob) * on(p.bob);
    }
  };
  // alle kroppe bliver strakt til præcis samme højde og bredde, så ingen er større eller mindre end andre
  // målt punkt for punkt, også mens delene bevæger sig, så en arm eller en boble ikke gør nogen højere
  const box = new THREE.Box3();
  for (let i = 0; i < (live.length ? 16 : 1); i++) {
    move(i * 0.19, 0.19, 1);
    box.union(new THREE.Box3().setFromObject(fit, true));
  }
  const
    size = box.getSize(new THREE.Vector3()),
    mid = box.getCenter(new THREE.Vector3()),
    { high, wide } = RULES.size,
    kx = wide / Math.max(size.x, size.z, 0.01),
    ky = high / Math.max(size.y, 0.01);
  fit.scale.set(kx, ky, kx);
  fit.position.set(-mid.x * kx, -box.min.y * ky, -mid.z * kx);
  const hand = new THREE.Group();
  hand.position.set(...(spec.hand || [0.45, 0.95, 0.3]));
  fit.add(hand);
  return {
    root,
    hand,
    height: high,
    colors: [...new Set(parts.map((p) => p.color).filter(Boolean))],
    move,
    free() {
      root.removeFromParent();
      root.traverse((o) => {
        if (o.isMesh && !o.userData.shared) o.geometry.dispose();
      });
      mats.forEach((m) => m.dispose());
    },
  };
}
