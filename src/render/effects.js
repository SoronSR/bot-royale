// Skud, gnister, røg og alt det andet, der flyver rundt.
import * as THREE from 'three';
const M = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  P = new THREE.Vector3(),
  S = new THREE.Vector3(),
  C = new THREE.Color(),
  UP = new THREE.Vector3(0, 1, 0);
const TRACE = { pistol: ['#fff3c4', 0.8, 0.05], smg: ['#ffd27a', 0.9, 0.045], shotgun: ['#ffb36b', 0.5, 0.05], rifle: ['#c9ffd9', 1.6, 0.05], sniper: ['#bcd0ff', 5, 0.06], rocket: ['#ff5a3a', 0.6, 0.2] };

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.shots = new Map();
    this.bits = [];
    this.things = [];
    this.lines = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ toneMapped: false }), 500);
    this.dots = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ roughness: 0.5 }), 900);
    for (const m of [this.lines, this.dots]) {
      m.frustumCulled = false;
      m.count = 0;
      m.setColorAt(0, C.set('#fff'));
      scene.add(m);
    }
    this.dots.castShadow = true;
    this.flash = new THREE.PointLight('#ffb36b', 0, 22, 1.6);
    scene.add(this.flash);
  }
  clear() {
    this.shots.clear();
    this.bits = [];
    for (const q of this.things) this.drop(q);
    this.things = [];
  }
  drop(q) {
    q.o.removeFromParent();
    if (!q.keep) q.o.traverse((m) => (m.geometry?.dispose(), m.material?.dispose()));
  }
  shot(e, spec) {
    const [, id, a] = [0, ...e];
    this.shots.set(id, { ...spec, dx: Math.cos(a), dz: Math.sin(a) });
  }
  burst(x, y, z, colors, n, speed = 5, size = 0.12, life = 0.6) {
    for (let i = 0; i < n && this.bits.length < 880; i++) {
      const a = Math.random() * 6.28,
        u = Math.random();
      this.bits.push({
        x,
        y,
        z,
        vx: Math.cos(a) * speed * u,
        vy: speed * (0.3 + Math.random() * 0.9),
        vz: Math.sin(a) * speed * u,
        s: size * (0.5 + Math.random()),
        c: colors[i % colors.length],
        t: life * (0.6 + Math.random() * 0.6),
        spin: Math.random() * 9,
      });
    }
  }
  // noget, der lever et øjeblik: f(alder fra 0 til 1, objekt)
  thing(o, life, f, keep) {
    this.scene.add(o);
    const q = { o, life, age: 0, f, keep };
    f(0, o);
    this.things.push(q);
    return q;
  }
  ring(x, z, r, color, life = 0.6, y = 0.1) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
    m.position.set(x, y, z);
    this.thing(m, life, (k) => {
      m.scale.setScalar(Math.max(0.01, r * (1 - (1 - k) ** 2)));
      m.material.opacity = 1 - k;
    });
  }
  boom(x, z, r) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, toneMapped: false }));
    m.position.set(x, 0.9, z);
    this.thing(m, 0.35, (k) => {
      m.scale.setScalar(0.4 + r * 0.8 * Math.sqrt(k));
      m.material.opacity = 0.9 * (1 - k);
    });
    this.ring(x, z, r, '#ff5a3a', 0.5);
    this.burst(x, 0.6, z, ['#ffc61a', '#ff5a3a', '#22313a', '#f2f6f5'], 46, 10, 0.2, 0.9);
    this.flash.position.set(x, 2, z);
    this.flash.intensity = 260;
  }
  smoke(x, z, r, life) {
    const g = new THREE.Group(),
      m = new THREE.MeshStandardMaterial({ color: '#eef4f3', roughness: 1, transparent: true, opacity: 0.93 }),
      geo = new THREE.IcosahedronGeometry(1, 3);
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4,
        l = r * 0.78 * Math.sqrt(i / 20),
        b = new THREE.Mesh(geo, m);
      b.position.set(Math.cos(a) * l, 0.9 + (i % 4) * 0.45, Math.sin(a) * l);
      b.scale.setScalar(r * (0.27 + ((i * 7) % 5) * 0.028));
      g.add(b);
    }
    g.position.set(x, 0, z);
    this.thing(g, life, (k) => {
      g.scale.setScalar(Math.max(0.01, Math.min(1, k * 14)));
      m.opacity = 0.93 * Math.min(1, (1 - k) * 6);
      g.rotation.y = k * 0.6;
    });
  }
  // t er kampens tid i det øjeblik, der vises
  update(t, dt) {
    let n = 0;
    for (const [id, s] of this.shots) {
      const l = (t - s.t) * s.speed;
      if (l > s.range + 3) {
        this.shots.delete(id);
        continue;
      }
      if (n >= 500 || l < 0) continue;
      const [c, len, w] = TRACE[s.w],
        a = Math.max(0.5, l),
        k = Math.min(len, a);
      P.set(s.x + s.dx * (a - k / 2), s.y, s.z + s.dz * (a - k / 2));
      Q.setFromAxisAngle(UP, Math.atan2(s.dx, s.dz));
      this.lines.setMatrixAt(n, M.compose(P, Q, S.set(w, w, k)));
      this.lines.setColorAt(n++, C.set(c));
      if (s.w === 'rocket' && Math.random() < 0.6) this.burst(P.x, P.y, P.z, ['#f2f6f5', '#ffb36b'], 1, 1, 0.16, 0.5);
    }
    this.lines.count = n;
    n = 0;
    this.bits = this.bits.filter((b) => (b.t -= dt) > 0);
    for (const b of this.bits) {
      b.vy -= 17 * dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.y += b.vy * dt;
      if (b.y < 0.06) {
        b.y = 0.06;
        b.vy *= -0.35;
        b.vx *= 0.7;
        b.vz *= 0.7;
      }
      Q.setFromAxisAngle(P.set(0.6, 0.6, 0.5), b.t * b.spin);
      this.dots.setMatrixAt(n, M.compose(P.set(b.x, b.y, b.z), Q, S.setScalar(b.s * Math.min(1, b.t * 5))));
      this.dots.setColorAt(n++, C.set(b.c));
    }
    this.dots.count = n;
    for (const m of [this.lines, this.dots]) {
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    }
    this.flash.intensity *= Math.exp(-dt * 11);
    this.things = this.things.filter((q) => {
      q.age += dt / q.life;
      if (q.age >= 1) {
        this.drop(q);
        return false;
      }
      q.f(q.age, q.o);
      return true;
    });
  }
}
