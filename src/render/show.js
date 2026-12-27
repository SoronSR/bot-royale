// Viser kampen. Serveren sender 16 billeder i sekundet, og vi glider imellem dem et øjeblik bagud.
import * as THREE from 'three';
import { WEAPONS, ABILITIES, RULES } from '../rules.js';
import { makeBody } from './body.js';
import { gun } from './guns.js';
import { Effects } from './effects.js';
const GUNS = Object.keys(WEAPONS),
  mix = (a, b, k) => a + (b - a) * k,
  turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k,
  FLAG = { heal: 4, reload: 8, dash: 32, human: 64 },
  BEHIND = 0.14;

export class Show {
  constructor(stage, on) {
    this.stage = stage;
    this.s = stage.arena;
    this.on = on; // { say, die }
    this.fx = new Effects(this.s);
    this.bots = [];
    this.loot = new Map();
    this.decoys = new Map();
    this.frames = [];
    this.queue = [];
    this.past = []; // de sidste sekunder, så det sidste drab kan vises igen
    this.re = null;
  }
  clear() {
    for (const b of this.bots) this.remove(b);
    for (const o of this.loot.values()) o.removeFromParent();
    for (const d of this.decoys.values()) d.free();
    this.bots = [];
    this.loot.clear();
    this.decoys.clear();
    this.frames = [];
    this.queue = [];
    this.past = [];
    this.re = null;
    this.off = undefined;
    this.zone = null;
    this.fx.clear();
    this.stage.setZone(null);
  }
  remove(b) {
    b.pod?.removeFromParent();
    b.body.free();
  }
  begin(m) {
    this.clear();
    this.time = m.t;
    this.stage.setMap(m.map);
    this.bots = m.bots.map((q, i) => {
      const body = makeBody(q.spec);
      body.root.visible = false;
      this.s.add(body.root);
      return { ...q, i, body, kills: m.stats[i][0], place: m.stats[i][1], dealt: m.stats[i][2], alive: !m.stats[i][1], won: m.won[i], hp: RULES.hp, x: 0, y: 0, z: 0, a: 0, walk: 0, gun: null, pod: null };
    });
    for (const l of m.loot) this.addLoot(l);
  }
  addLoot([id, what, x, z]) {
    this.loot.get(id)?.removeFromParent();
    const g = new THREE.Group(),
      m = gun(what),
      big = what === 'medkit' || what === 'ammo';
    m.scale.setScalar(big ? 1.1 : 1.5);
    m.position.y = 0.65;
    m.rotation.y = id;
    const d = new THREE.Mesh(this.disc || (this.disc = new THREE.CylinderGeometry(0.62, 0.7, 0.07, 28)), (this.pads ||= {})[big ? what : 'gun'] || (this.pads[big ? what : 'gun'] = new THREE.MeshStandardMaterial({ color: what === 'medkit' ? '#e5383b' : what === 'ammo' ? '#5c6f4a' : '#0f5266' })));
    d.position.y = 0.035;
    d.receiveShadow = true;
    g.add(m, d);
    g.position.set(x, 0, z);
    g.userData.m = m;
    this.loot.set(id, g);
    this.s.add(g);
  }
  state(m, at) {
    const o = at - m.t;
    this.off = this.off === undefined || o < this.off ? o : this.off + Math.min(0.001, o - this.off);
    this.frames.push(m);
    if (this.frames.length > 40) this.frames.shift();
    if (m.e) this.queue.push(...m.e);
    this.past.push(m);
    while (this.past[0].t < m.t - 6) this.past.shift();
  }
  // Viser det sidste drab igen og kalder done bagefter. Giver drabet og en god kameravinkel, eller null, hvis der ikke er noget at vise
  replay(done) {
    const all = this.past.flatMap((m) => m.e || []),
      dead = all.filter((e) => e.k === 'die'),
      kill = dead.findLast((e) => e.by >= 0) || dead.at(-1);
    if (!kill) return null;
    const from = Math.max(RULES.fallTime + 0.2, kill.t - 3.5, this.past[0].t),
      F = this.past.filter((m) => m.t >= from - 0.1);
    if (kill.t - from < 0.8 || F.length < 2) return null;
    this.fx.clear();
    for (const d of this.decoys.values()) d.free();
    this.decoys.clear();
    this.frames = F;
    this.queue = all.filter((e) => e.t >= from);
    this.time = from;
    const back = dead.filter((e) => e.t >= from);
    for (const e of back) this.bots[e.b].alive = true;
    for (const e of this.queue) if (e.k === 'loot' && this.loot.has(e.l[0])) this.loot.get(e.l[0]).visible = false;
    this.re = { kill, back, end: kill.t + 0.9, done };
    // bag skytten med ansigtet mod den, der bliver ramt
    const m = F.findLast((m) => m.t <= kill.t && m.b[kill.b]) || F[0],
      v = m.b[kill.b],
      k = m.b[kill.by];
    return { kill, yaw: v && k ? Math.atan2(k[0] - v[0], k[2] - v[2]) : undefined };
  }
  stopReplay() {
    const { back, done } = this.re;
    this.re = null;
    this.queue = [];
    for (const e of back) {
      const b = this.bots[e.b];
      b.alive = false;
      b.hp = 0;
      b.body.root.visible = false;
    }
    for (const o of this.loot.values()) o.visible = true;
    done();
  }
  happen(e) {
    const b = this.bots[e.b],
      fx = this.fx;
    if (this.re) {
      if (e.k === 'loot' && this.loot.has(e.l[0])) this.loot.get(e.l[0]).visible = true;
      if (['loot', 'take', 'slide', 'say'].includes(e.k)) return;
    }
    switch (e.k) {
      case 'loot':
        return this.addLoot(e.l);
      case 'take':
        this.loot.get(e.l)?.removeFromParent();
        this.loot.delete(e.l);
        return;
      case 'slide':
        this.loot.get(e.l)?.position.set(e.at[0], 0, e.at[1]);
        return;
      case 'shot': {
        const w = WEAPONS[e.w];
        for (const s of e.L) fx.shot(s, { t: e.t, w: e.w, x: e.x, y: e.y + 1, z: e.z, speed: w.speed, range: w.range });
        const a = e.L[0][1];
        fx.burst(e.x + Math.cos(a) * 0.9, e.y + 1, e.z + Math.sin(a) * 0.9, ['#fff3c4', '#ffc61a'], 2, 2, 0.1, 0.15);
        if (b) b.kick = 1;
        return;
      }
      case 'stop': {
        const s = fx.shots.get(e.s);
        fx.shots.delete(e.s);
        if (e.h === 'wall') fx.burst(e.x, s?.y ?? 1, e.z, ['#f2f6f5', '#23758a'], 3, 3, 0.08, 0.35);
        return;
      }
      case 'hurt':
        if (b) {
          b.hurt = 1;
          fx.burst(b.x, b.y + 1.1, b.z, b.body.colors, Math.min(8, 2 + e.n / 8), 4, 0.11, 0.6);
        }
        if (!this.re && e.by !== e.b && this.bots[e.by]) this.bots[e.by].dealt += e.n;
        return;
      case 'boom':
        return fx.boom(e.x, e.z, e.r);
      case 'heal':
        return b && fx.ring(b.x, b.z, 1.6, '#57c84d');
      case 'say':
        return this.on.say(b, e.s);
      case 'use':
        if (!b) return;
        if (e.a === 'blink') {
          fx.ring(...e.from, 1.6, '#b86bff');
          fx.burst(e.from[0], 0.9, e.from[1], ['#b86bff', '#ffffff'], 12, 4);
          fx.ring(b.x, b.z, 1.6, '#b86bff', 0.8);
        } else if (e.a === 'radar') fx.ring(b.x, b.z, 45, '#8cf5ff', 1.3, 1.2);
        else if (e.a === 'magnet') fx.ring(b.x, b.z, ABILITIES.magnet.r, '#ff8fd0', 0.6);
        else if (e.a === 'smoke') fx.smoke(...e.at, ABILITIES.smoke.r, ABILITIES.smoke.time);
        else if (e.a === 'dash') fx.burst(b.x, 0.3, b.z, ['#f2f6f5'], 10, 4, 0.14, 0.4);
        return;
      case 'die':
        if (!b) return;
        b.alive = false;
        b.place = e.p;
        b.hp = 0;
        if (!this.re && this.bots[e.by]) this.bots[e.by].kills++;
        fx.burst(b.x, 1, b.z, b.body.colors, 60, 8, 0.24, 1.8);
        fx.ring(b.x, b.z, 3, b.spec.color, 0.7);
        b.body.root.visible = false;
        return this.re ? undefined : this.on.die(e);
    }
  }
  // en kapsel med faldskærm, mens de falder
  makePod(b) {
    const g = new THREE.Group(),
      c = new THREE.MeshStandardMaterial({ color: b.spec.color, roughness: 0.4, side: THREE.DoubleSide }),
      w = new THREE.MeshStandardMaterial({ color: '#f2f6f5', roughness: 0.5 }),
      add = (geo, m, y) => {
        const q = new THREE.Mesh(geo, m);
        q.position.y = y;
        q.castShadow = true;
        g.add(q);
      };
    add(new THREE.CylinderGeometry(1, 1.15, 2, 20), w, 1.3);
    add(new THREE.CylinderGeometry(1.17, 0.7, 0.5, 20), c, 0.25);
    add(new THREE.SphereGeometry(1, 20, 10, 0, 6.3, 0, 1.57), c, 2.3);
    add(new THREE.SphereGeometry(2.6, 24, 10, 0, 6.3, 0, 1.25).scale(1, 0.75, 1), c, 5.4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * 6.283,
        q = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, 3.1, 0), new THREE.Vector3(Math.cos(a) * 2.4, 6, Math.sin(a) * 2.4)), 1, 0.025, 4), w);
      g.add(q);
    }
    this.s.add(g);
    return g;
  }
  update(now, dt) {
    if (this.frames.length) {
      // det sidste drab bliver vist igen, og selve træfferen i slowmotion
      if (this.re && this.time > this.re.kill.t - 0.6 && this.time < this.re.kill.t + 0.3) dt *= 0.3;
      const t = (this.time = this.re ? this.time + dt : Math.max(this.time || 0, now - this.off - BEHIND)),
        F = this.frames;
      while (F.length > 2 && F[1].t <= t) F.shift();
      const a = F[0],
        b = F[1] || a,
        k = b.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (b.t - a.t))) : 1;
      this.zone = a.z.map((v, i) => (i < 3 ? mix(v, b.z[i], k) : v));
      this.stage.setZone(this.zone);
      this.stage.lid((t - RULES.fallTime) / 1.4);
      const fall = Math.max(0, 1 - t / RULES.fallTime);
      for (const q of this.bots) {
        const p = a.b[q.i],
          n = b.b[q.i] || p;
        if (!p || (!q.alive && q.place > 1)) {
          q.body.root.visible = false;
          continue;
        }
        const far = Math.hypot(n[0] - p[0], n[2] - p[2]),
          jump = far > 3,
          x = jump ? (k < 0.5 ? p[0] : n[0]) : mix(p[0], n[0], k),
          z = jump ? (k < 0.5 ? p[2] : n[2]) : mix(p[2], n[2], k),
          speed = jump ? 0 : far / Math.max(0.03, b.t - a.t);
        q.x = x;
        q.z = z;
        q.y = mix(p[1], n[1], k);
        q.a = turn(p[3], n[3], k);
        q.hp = n[4];
        q.flags = p[6];
        q.weapon = GUNS[p[5]];
        const r = q.body.root;
        if (fall > 0) {
          q.pod ||= this.makePod(q);
          q.pod.position.set(x, 55 * fall ** 1.3, z);
          q.pod.rotation.y = q.i + fall * 3;
          r.visible = false;
          q.y = 55 * fall ** 1.3;
          continue;
        }
        if (q.pod) {
          q.pod.removeFromParent();
          q.pod = null;
          this.fx.ring(x, z, 3.5, q.spec.color, 0.6);
          this.fx.burst(x, 0.5, z, [q.spec.color, '#f2f6f5'], 26, 7, 0.24, 0.9);
        }
        q.walk = mix(q.walk, Math.min(1, speed / 4), 1 - Math.exp(-dt * 10));
        q.kick = (q.kick || 0) * Math.exp(-dt * 16);
        q.hurt = (q.hurt || 0) * Math.exp(-dt * 9);
        // svæverne er allerede tegnet med luft under sig
        r.position.set(x, q.spec.move === 'hover' ? 0.15 : q.y, z);
        r.rotation.y = Math.PI / 2 - q.a;
        r.scale.setScalar(1 + q.hurt * 0.08);
        r.visible = true;
        q.body.move(now, dt, q.walk);
        q.body.hand.position.z = (q.spec.hand[2] ?? 0.3) - q.kick * 0.14;
        q.body.hand.rotation.x = q.flags & FLAG.reload ? 0.7 : -q.kick * 0.2;
        if (q.held !== q.weapon) {
          q.held = q.weapon;
          q.gun?.removeFromParent();
          q.body.hand.add((q.gun = gun(q.weapon)));
        }
        if (q.flags & FLAG.heal && Math.random() < dt * 14) this.fx.burst(x, q.y + 1.4, z, ['#57c84d'], 1, 2, 0.14, 0.5);
        if (q.flags & FLAG.dash) this.fx.burst(x, q.y + 0.6, z, [q.spec.color], 1, 1, 0.2, 0.35);
      }
      const seen = new Set();
      for (const [id, by, x, z, an] of a.d || []) {
        seen.add(id);
        let d = this.decoys.get(id);
        if (!d) {
          d = makeBody(this.bots[by].spec);
          d.hand.add(gun(this.bots[by].weapon || 'pistol'));
          d.at = [x, z];
          this.s.add(d.root);
          this.decoys.set(id, d);
        }
        d.at = [mix(d.at[0], x, 0.3), mix(d.at[1], z, 0.3)];
        d.root.position.set(d.at[0], 0, d.at[1]);
        d.root.rotation.y = Math.PI / 2 - an;
        d.move(now, dt, 1);
      }
      for (const [id, d] of this.decoys)
        if (!seen.has(id)) {
          this.fx.burst(...[d.at[0], 1, d.at[1]], ['#8cf5ff', '#ffffff'], 16, 4);
          d.free();
          this.decoys.delete(id);
        }
      const L = this.queue.filter((e) => e.t <= t);
      if (L.length) {
        this.queue = this.queue.filter((e) => e.t > t);
        for (const e of L) this.happen(e);
      }
    }
    for (const g of this.loot.values()) {
      g.userData.m.rotation.y += dt * 1.2;
    }
    this.fx.update(this.time || 0, dt);
    if (this.re && this.time >= this.re.end) this.stopReplay();
  }
}
