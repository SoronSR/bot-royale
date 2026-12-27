// Kanonpadden: en skildpadde med to vandkanoner på skjoldet.
//
// Den har to tilstande:
//   Spin    Bliver den ramt, eller er et skud på vej, trækker den sig ind i skjoldet, snurrer rundt,
//           undviger skuddene og søger væk fra sigtelinjen. Skjoldet er kun pynt: det stopper ingen skade.
//   Kanon   Er der ro, og er en fjende inden for rækkevidde, stiller den kanonerne ind og skyder.
//
// Sådan tænker den, 16 gange i sekundet:
//   1. remember()  husker fjender, ting på jorden og lyde
//   2. pickFoe()   vælger den fjende, der er hurtigst at slå
//   3. attacked()  bliver vi angrebet? Så spin(), ellers fight() eller travel()
//   4. dodge()     prøver 17 retninger af i hovedet og vælger den, hvor færrest skud rammer
const TUNE = {
  healAt: 65, // brug førstehjælp under så meget HP, når der er ro
  repairAt: 72,
  hurtAt: 38, // søg dækning under så meget HP
  calm: 0.9, // sekunder uden fjender, før den føler sig i ro
  spin: 0.9, // så længe varer et spin, cirka én omgang
  flip: [0.25, 0.8], // så ofte skifter den side, når den kæmper
};

// Hvor god et våben er at have med. Bruges, når den leder efter ting
const WORTH = { pistol: 1, shotgun: 5, rocket: 4, sniper: 6, smg: 8, rifle: 10 };

// Gæt på, hvor en fjende er om t sekunder. Den måler, hvilket gæt der passer bedst på hver fjende
const GUESS = [
  (e, t) => [e.x + e.vx * t, e.z + e.vz * t], // bliver ved med samme fart
  (e, t) => [e.x + e.vx * t * 0.5, e.z + e.vz * t * 0.5], // bremser op
  (e, t) => [e.x + e.mx * t, e.z + e.mz * t], // følger sin gennemsnitsfart
  (e) => [e.x, e.z], // går frem og tilbage på stedet
  (e, t) => [e.x + e.vx * t + e.ax * t * t * 0.5, e.z + e.vz * t + e.az * t * t * 0.5], // drejer
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const flat = (x, z) => {
  const l = Math.hypot(x, z) || 1;
  return { x: x / l, z: z / l };
};

export default {
  name: 'Kanonpadden',
  about: 'Skildpadde med vandkanoner. Spinner, når du skyder, og skyder, når du holder pause',
  color: '#3f8fd6',
  move: 'hopper',
  abilities: ['repair', 'dash', 'decoy'],

  design(kit) {
    const blue = '#3f8fd6',
      dark = '#2a69a8',
      cream = '#f3dfa8',
      shell = '#8a5a2e',
      rim = '#f0e6d0',
      steel = '#aab4bd',
      water = '#6fe0ff';

    // krop og mave
    kit.ball({ r: 0.5, at: [0, 0.78, 0.02], stretch: [1.08, 1.15, 0.85], color: blue });
    kit.ball({ r: 0.44, at: [0, 0.76, 0.14], stretch: [1, 1.12, 0.8], color: cream });
    for (const y of [0.55, 0.78, 1.0]) kit.tube({ points: [[-0.26, y, 0.43], [0, y - 0.02, 0.5], [0.26, y, 0.43]], r: 0.012, color: '#d3b878' });

    // skjoldet på ryggen, med lys kant og syv buler
    kit.ball({ r: 0.6, at: [0, 0.86, -0.2], stretch: [1.06, 1.12, 0.72], color: shell, rough: 0.4 });
    kit.ring({ r: 0.6, thick: 0.075, at: [0, 0.86, -0.06], stretch: [1.03, 1.1, 1], color: rim, rough: 0.5 });
    kit.ball({ r: 0.2, at: [0, 0.88, -0.54], stretch: [1, 1, 0.65], color: '#a8713c', rough: 0.4 });
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 + Math.PI / 6;
      kit.ball({ r: 0.17, at: [Math.cos(a) * 0.38, 0.88 + Math.sin(a) * 0.4, -0.42], stretch: [1, 1, 0.75], color: '#a8713c', rough: 0.4 });
    }

    // to store vandkanoner, der stikker frem over skuldrene
    for (const s of [-1, 1]) {
      kit.ball({ r: 0.2, at: [s * 0.44, 1.38, -0.16], color: shell, rough: 0.4 });
      kit.cylinder({ r: 0.15, top: 0.13, h: 0.72, at: [s * 0.46, 1.47, 0.2], turn: [84, 0, 0], color: steel, metal: 0.6, rough: 0.3 });
      kit.ring({ r: 0.15, thick: 0.045, at: [s * 0.46, 1.44, 0.56], color: '#7c8790', metal: 0.6, rough: 0.3 });
      kit.ring({ r: 0.155, thick: 0.03, at: [s * 0.46, 1.49, 0.08], color: '#7c8790', metal: 0.6, rough: 0.3 });
      kit.ball({ r: 0.115, at: [s * 0.46, 1.44, 0.55], stretch: [1, 1, 0.5], color: water, glow: 1.2, bob: { by: 0.012, speed: 2 } });
    }

    // hoved med ører, snude og sure øjne
    kit.ball({ r: 0.31, at: [0, 1.6, 0.14], stretch: [1.05, 1, 1], color: blue });
    kit.ball({ r: 0.2, at: [0, 1.5, 0.33], stretch: [1.15, 0.72, 0.9], color: cream });
    kit.tube({ points: [[-0.17, 1.49, 0.46], [0, 1.46, 0.52], [0.17, 1.49, 0.46]], r: 0.012, color: '#5b4632' });
    for (const s of [-1, 1]) {
      kit.cone({ r: 0.1, h: 0.26, at: [s * 0.23, 1.88, 0.04], turn: [-10, 0, s * -28], color: dark });
      kit.ball({ r: 0.075, at: [s * 0.14, 1.66, 0.38], color: '#ffffff', rough: 0.2 });
      kit.ball({ r: 0.04, at: [s * 0.13, 1.655, 0.44], color: '#3a1c12', rough: 0.2 });
      kit.box({ size: [0.18, 0.045, 0.06], at: [s * 0.14, 1.735, 0.41], turn: [0, 0, s * 24], color: dark });
    }

    // arme og ben, som går, når den bevæger sig
    for (const s of [-1, 1]) {
      const arm = kit.group({ at: [s * 0.52, 1.02, 0.1], swing: { axis: 'x', deg: 22, speed: 1.6, phase: s > 0 ? 0 : Math.PI, when: 'walk' } });
      kit.capsule({ in: arm, r: 0.135, h: 0.24, at: [s * 0.08, -0.12, 0.12], turn: [-50, 0, s * 18], color: blue });
      for (const k of [-1, 0, 1]) kit.cone({ in: arm, r: 0.035, h: 0.1, at: [s * 0.11 + k * 0.07, -0.25, 0.36], turn: [115, 0, 0], color: '#ffffff' });
      const leg = kit.group({ at: [s * 0.3, 0.42, 0.04], swing: { axis: 'x', deg: 28, speed: 1.6, phase: s > 0 ? Math.PI : 0, when: 'walk' } });
      kit.capsule({ in: leg, r: 0.19, h: 0.16, at: [0, -0.14, 0], color: blue });
      kit.ball({ in: leg, r: 0.2, at: [0, -0.33, 0.07], stretch: [1, 0.45, 1.3], color: dark });
      for (const k of [-1, 0, 1]) kit.cone({ in: leg, r: 0.04, h: 0.11, at: [k * 0.1, -0.36, 0.33], turn: [90, 0, 0], color: '#ffffff' });
    }

    // hale
    const tail = kit.group({ at: [0, 0.4, -0.45], swing: { axis: 'y', deg: 20, speed: 1 } });
    kit.ball({ in: tail, r: 0.16, at: [0, 0, -0.1], stretch: [0.7, 0.8, 1.2], color: blue });

    // spillets eget våben sidder i hånden
    kit.gun(0.6, 0.84, 0.4);
  },

  drop() {
    const a = random(0, Math.PI * 2);
    return { x: Math.cos(a) * 22, z: Math.sin(a) * 22 };
  },

  start(me, map) {
    this.map = map;
    this.foes = new Map();
    this.loot = new Map();
    this.noise = null;
    this.side = 1;
    this.flipAt = 0;
    this.seenAt = -9;
    this.hitAt = -9;
    this.spinUntil = -9;
    this.look = me.angle;
    this.goal = null;
    this.cover = null;
    this.coverAt = -9;
    this.makeGrid(map);
  },

  think(me, world) {
    const t = world.time;
    this.me = me;
    this.world = world;
    this.t = t;
    this.remember();
    const foe = this.pickFoe(),
      o = { use: null };
    if (this.attacked()) this.spin(o, foe);
    else if (foe) this.fight(o, foe);
    else this.travel(o);
    this.pickUp(o);
    // hele tiden i luften: der er den hurtigst, også mens den snurrer
    if (!o.heal && !o.still) o.jump = true;
    if (!o.still) o.move = this.dodge(o.want || { x: 0, z: 0 }, o);
    return { move: o.move, aim: o.aim, fire: o.fire, weapon: o.weapon, reload: o.reload, jump: o.jump, take: o.take, heal: o.heal, use: o.use || undefined, say: o.say };
  },

  // ------------------------------------------------ banen
  // Et net med felter på en halv meter, så det går hurtigt at slå op, om der er en væg
  makeGrid(map) {
    const n = (this.n = Math.ceil(map.size) * 4 + 1),
      grid = (this.grid = new Uint8Array(n * n)),
      R = map.size;
    for (const [boxes, mark] of [
      [map.low, 1],
      [map.walls, 2],
    ])
      for (const b of boxes) {
        const w = b.w / 2 + 0.5,
          d = b.d / 2 + 0.5;
        for (let x = Math.ceil((b.x - w + R) * 2); x <= (b.x + w + R) * 2; x++)
          for (let z = Math.ceil((b.z - d + R) * 2); z <= (b.z + d + R) * 2; z++) if (x >= 0 && z >= 0 && x < n && z < n) grid[z * n + x] = mark;
      }
    // steder, den kan stå og gemme sig
    this.spots = [];
    for (let x = -R + 2; x < R; x += 2.5) for (let z = -R + 2; z < R; z += 2.5) if (Math.hypot(x, z) < R - 1.5 && !this.solid(x, z)) this.spots.push({ x, z });
  },
  solid(x, z) {
    const R = this.map.size;
    if (x * x + z * z > (R - 0.6) * (R - 0.6)) return 2;
    return this.grid[Math.round((z + R) * 2) * this.n + Math.round((x + R) * 2)];
  },
  // er der frit mellem to punkter?
  open(a, b) {
    const dx = b.x - a.x,
      dz = b.z - a.z;
    for (const w of this.map.walls) {
      let t0 = 0,
        t1 = 1;
      const hw = w.w / 2,
        hd = w.d / 2;
      if (Math.abs(dx) < 1e-6) {
        if (Math.abs(a.x - w.x) > hw) continue;
      } else {
        const p = (w.x - hw - a.x) / dx,
          q = (w.x + hw - a.x) / dx;
        t0 = Math.max(t0, Math.min(p, q));
        t1 = Math.min(t1, Math.max(p, q));
      }
      if (Math.abs(dz) < 1e-6) {
        if (Math.abs(a.z - w.z) > hd) continue;
      } else {
        const p = (w.z - hd - a.z) / dz,
          q = (w.z + hd - a.z) / dz;
        t0 = Math.max(t0, Math.min(p, q));
        t1 = Math.min(t1, Math.max(p, q));
      }
      if (t0 <= t1) return false;
    }
    return true;
  },

  // ------------------------------------------------ hukommelse
  remember() {
    const { me, world, t } = this,
      now = new Map();
    // en dobbeltgænger har samme nummer som sin ejer, men går altid lige ud med farten 5
    for (const e of world.enemies) {
      const fake = Math.abs(Math.hypot(e.vx, e.vz) - 5) < 0.02 && Math.abs(turnTo(Math.atan2(e.vz, e.vx), e.angle)) < 0.03,
        other = now.get(e.id);
      if (!other || (other.fake && !fake)) now.set(e.id, { ...e, fake });
    }
    for (const [id, e] of now) {
      let f = this.foes.get(id);
      if (!f) this.foes.set(id, (f = { id, past: [], score: GUESS.map((_, i) => (i ? 0.45 : 0.5)), mx: 0, mz: 0, ax: 0, az: 0, seen: -9 }));
      const gap = t - f.seen;
      if (gap > 0.3) {
        f.past = [];
        f.mx = e.vx;
        f.mz = e.vz;
        f.ax = f.az = 0;
      } else if (gap > 0) {
        const k = 0.12;
        f.ax += ((e.vx - f.vx) / gap - f.ax) * 0.4;
        f.az += ((e.vz - f.vz) / gap - f.az) * 0.4;
        f.mx += (e.vx - f.mx) * k;
        f.mz += (e.vz - f.mz) * k;
      }
      Object.assign(f, e, { seen: t });
      this.learn(f);
      f.past.push({ t, x: f.x, z: f.z, vx: f.vx, vz: f.vz, mx: f.mx, mz: f.mz, ax: f.ax, az: f.az });
      if (f.past.length > 14) f.past.shift();
    }
    for (const [id, f] of this.foes) {
      if (t - f.seen > 12) this.foes.delete(id);
      // den er der ikke mere, hvor vi så den sidst
      else if (f.seen < t && !f.gone && distance(f) < 30 && Math.abs(turnTo(angleTo(f))) < 1 && canSee(f)) f.gone = true;
      else if (f.seen === t) f.gone = false;
    }
    if (world.enemies.length) this.seenAt = t;

    for (const l of world.loot) this.loot.set(l.id, { ...l, seen: t });
    for (const [id, l] of this.loot) if (l.seen < t && world.loot.length < 24 && distance(l) < 33 && (distance(l) < 4.5 || Math.abs(turnTo(angleTo(l))) < 1.1) && canSee(l)) this.loot.delete(id);

    for (const h of world.hits)
      if (h.weapon !== 'storm') {
        this.hitAt = t;
        this.hitFrom = h.angle;
      }
    for (const s of world.sounds) {
      const p = { x: me.x + Math.cos(s.angle) * s.distance, z: me.z + Math.sin(s.angle) * s.distance, d: s.distance, t };
      if (!this.noise || t - this.noise.t > 1.5 || s.distance < this.noise.d) this.noise = p;
    }
  },
  // hvilket gæt ville have ramt, hvis vi havde skudt for lidt siden?
  learn(f) {
    if (f.past.length < 4) return;
    const fly = clamp(f.distance / WEAPONS[this.me.weapon].speed, 0.1, 0.8);
    let old = f.past[0];
    for (const p of f.past) if (this.t - p.t >= fly) old = p;
    const dt = this.t - old.t;
    if (dt < 0.06) return;
    for (let i = 0; i < GUESS.length; i++) {
      const [x, z] = GUESS[i](old, dt),
        miss = Math.hypot(x - f.x, z - f.z);
      f.score[i] += (clamp(1.25 - miss, 0, 1) - f.score[i]) * 0.06;
    }
  },
  aimAt(f, weapon) {
    let best = 0;
    for (let i = 1; i < GUESS.length; i++) if (f.score[i] > f.score[best] + 0.02) best = i;
    const v = WEAPONS[weapon].speed;
    let s = f.distance / v,
      p = [f.x, f.z];
    for (let i = 0; i < 3; i++) {
      p = GUESS[best](f, s);
      s = Math.hypot(p[0] - this.me.x, p[1] - this.me.z) / v;
    }
    // en fjende kan ikke løbe ind i en væg
    if (this.solid(p[0], p[1]) === 2) p = [(p[0] + f.x) / 2, (p[1] + f.z) / 2];
    return { x: p[0], z: p[1], sure: f.score[best] };
  },

  // ------------------------------------------------ våben
  // cirka hvor meget skade et våben gør i sekundet på den afstand
  power(id, d) {
    const w = WEAPONS[id];
    if (d > w.range + 0.5) return 0;
    const q = Math.min(1, 0.5 / (Math.max(d, 0.5) * w.spread)),
      hit = 1 - (1 - q) * (1 - q),
      fly = d / w.speed,
      luck = 1 / (1 + Math.pow(fly / 0.32, 2)),
      dmg = id === 'rocket' ? 34 : w.damage * w.pellets;
    if (id === 'rocket' && d < 5) return 0;
    return dmg * w.rate * hit * (id === 'rocket' ? 0.8 : luck);
  },
  pickWeapon(d) {
    const me = this.me;
    let best = null,
      top = -1;
    for (const w of me.weapons) {
      if (!w.ammo && !w.reserve) continue;
      let s = this.power(w.id, d);
      if (!w.ammo) s *= me.reloading && w.id === me.weapon ? 0.45 : 0.2;
      else if (w.ammo * WEAPONS[w.id].damage * WEAPONS[w.id].pellets < 20) s *= 0.8;
      if (w.id === me.weapon) s = s * 1.25 + 0.5;
      if (s > top) {
        top = s;
        best = w.id;
      }
    }
    return best || 'pistol';
  },
  // den afstand, hvor vi har størst fordel
  bestRange(f, weapon) {
    let best = f.distance,
      top = -1e9;
    for (let d = 3; d <= 33; d += 3) {
      const s = this.power(weapon, d) - this.power(f.weapon, d) * 0.8 - Math.abs(d - f.distance) * 0.9;
      if (s > top) {
        top = s;
        best = d;
      }
    }
    return best;
  },

  // ------------------------------------------------ kamp
  pickFoe() {
    let best = null,
      top = 1e9;
    for (const f of this.foes.values()) {
      if (f.seen < this.t) continue;
      const p = Math.max(1, this.power(this.pickWeapon(f.distance), f.distance)),
        facing = Math.abs(turnTo(angleTo(this.me, f), f.angle)) < 0.35;
      let s = f.hp / p + f.distance * 0.04 - (facing ? 0.6 : 0) + (f.fake ? 3 : 0) + Math.abs(turnTo(angleTo(f))) * 0.3;
      if (f.id === this.target) s -= 0.6;
      if (s < top) {
        top = s;
        best = f;
      }
    }
    this.target = best?.id;
    return best;
  },

  fight(o, f) {
    const { me, world, t } = this,
      id = this.pickWeapon(f.distance),
      gun = WEAPONS[id],
      p = this.aimAt(f, id),
      d = distance(p),
      off = Math.abs(turnTo(angleTo(p)));
    if (id !== me.weapon) o.weapon = id;
    o.aim = { x: p.x, z: p.z };
    o.fire = d < gun.range + 0.4 && off < 0.2 + 0.5 / Math.max(1, d) && canSee(p) && !(id === 'rocket' && d < 5);

    // skift side i utakt, så vi er svære at ramme
    if (t > this.flipAt) {
      this.side = -this.side;
      this.flipAt = t + random(...TUNE.flip);
    }
    const range = this.bestRange(f, id),
      push = clamp((f.distance - range) / 6, -0.9, 0.9),
      a = toward(f),
      s = around(f, this.side);
    let x = a.x * push + s.x,
      z = a.z * push + s.z;

    // hårdt såret og bagud: væk fra sigtelinjen
    const losing = me.hp < TUNE.hurtAt && f.hp > me.hp + 5,
      c = losing ? this.findCover() : null;
    if (c && distance(c) < 14) {
      const g = goTo(c);
      x = g.x * 1.5 + s.x * 0.3;
      z = g.z * 1.5 + s.z * 0.3;
      if (me.ready.dash && distance(c) > 3) o.use = { id: 'dash', x: me.x + g.x * 7, z: me.z + g.z * 7 };
    }
    const pull = this.stormPull();
    o.want = flat(x + pull.x, z + pull.z);
    if (!o.use && me.ready.decoy && f.distance < 28) o.use = { id: 'decoy', x: me.x - s.x * 5, z: me.z - s.z * 5 };
    if (world.alive === 2 && f.hp < 25) o.say = 'Splash!';
  },

  // ------------------------------------------------ spin
  // Er vi lige blevet ramt, eller rammer et skud os, hvis vi bare fortsætter?
  attacked() {
    const { me, world, t } = this;
    let danger = t - this.hitAt < 0.1;
    for (const s of world.shots) {
      const x = me.x - s.x,
        z = me.z - s.z,
        vx = me.vx - s.vx,
        vz = me.vz - s.vz,
        when = clamp(-(x * vx + z * vz) / (vx * vx + vz * vz || 1), 0, 0.5);
      if (Math.hypot(x + vx * when, z + vz * when) < (s.rocket ? 3.5 : 0.8)) danger = true;
    }
    if (danger) {
      if (t > this.spinUntil) this.spinWay = -(this.spinWay || 1);
      this.spinUntil = t + TUNE.spin;
    }
    return t < this.spinUntil;
  },
  spin(o, foe) {
    const { me, t } = this,
      from = foe || this.lastFoe();
    o.aim = me.angle + 1.5 * this.spinWay;
    if (t > this.flipAt) {
      this.side = -this.side;
      this.flipAt = t + random(...TUNE.flip);
    }
    let x = 0,
      z = 0;
    if (from) {
      const s = around(from, this.side);
      x = s.x;
      z = s.z;
    }
    const c = this.findCover();
    if (c && distance(c) > 0.5) {
      const g = goTo(c);
      x = g.x * 1.5 + x * 0.5;
      z = g.z * 1.5 + z * 0.5;
    }
    const pull = this.stormPull();
    o.want = x || z || pull.x || pull.z ? flat(x + pull.x, z + pull.z) : { x: 0, z: 0 };
    if (me.ready.decoy && foe) o.use = { id: 'decoy', x: me.x - x * 5, z: me.z - z * 5 };
    else if (me.ready.dash && c && distance(c) > 3) o.use = { id: 'dash', x: me.x + o.want.x * 7, z: me.z + o.want.z * 7 };
    // brug tiden i skjoldet på at lade
    const gun = me.weapons.find((w) => w.id === me.weapon);
    if (gun.ammo < WEAPONS[gun.id].mag * 0.5) o.reload = true;
  },

  findCover() {
    const { me, t } = this;
    if (t - this.coverAt < 0.3) return this.cover;
    this.coverAt = t;
    const threats = [...this.foes.values()].filter((f) => t - f.seen < 3 && !f.gone).slice(0, 4),
      zone = this.world.zone;
    let best = null,
      top = 1e9;
    for (const p of this.spots) {
      const d = Math.hypot(p.x - me.x, p.z - me.z);
      if (d > 14 || d >= top || Math.hypot(p.x - zone.x, p.z - zone.z) > zone.r - 1) continue;
      let s = d;
      for (const f of threats) s += Math.max(0, 8 - Math.hypot(p.x - f.x, p.z - f.z));
      if (s < top && threats.every((f) => !this.open(f, p))) {
        top = s;
        best = p;
      }
    }
    return (this.cover = best);
  },

  // ------------------------------------------------ når der ikke er nogen at se
  travel(o) {
    const { me, world, t } = this,
      quiet = t - Math.max(this.seenAt, this.hitAt) > TUNE.calm,
      zone = world.zone,
      next = zone.next,
      out = Math.hypot(me.x - next.x, me.z - next.z) - next.r,
      left = zone.closing ? 0 : zone.seconds,
      rush = !zone.inside || (out > 0 && left < out / 6 + 2);

    // hvor kigger vi hen?
    const last = this.lastFoe();
    if (t - this.hitAt < 0.8) o.aim = this.hitFrom;
    else if (last && t - last.seen < 1.6) o.aim = { x: last.x + last.mx * 0.4, z: last.z + last.mz * 0.4 };
    else {
      this.look = me.angle + 0.9; // se sig om hele vejen rundt
      o.aim = this.look;
    }

    // gør våbnene klar
    this.tidyGuns(o);

    // bliv rask
    if (zone.inside && !(rush && zone.damage > 2)) {
      if (me.ready.repair && me.hp <= TUNE.repairAt && quiet) o.use = 'repair';
      if (me.cooldown.repair > ABILITIES.repair.cooldown - ABILITIES.repair.time - 0.1 && t - this.hitAt > 3 && me.hp < 100) {
        o.still = true;
        o.move = { x: 0, z: 0 };
        return;
      }
      if (o.use === 'repair') {
        o.still = true;
        return;
      }
      if (me.medkits && me.hp <= TUNE.healAt && (quiet || me.healing)) o.heal = true;
    }

    // hvor går vi hen?
    let goal = null;
    if (rush) goal = this.inRing(next, 0.6);
    if (!goal || (zone.inside && zone.damage < 3)) goal = this.bestLoot(rush) || goal;
    if (!goal && t - this.seenAt < 5 && me.hp < 45) goal = this.findCover();
    if (!goal && last && t - last.seen < 8 && me.hp > 45 && !last.gone) goal = last;
    if (!goal && this.noise && t - this.noise.t < 5 && me.hp > 60 && distance(this.noise) > 6 && Math.hypot(this.noise.x - next.x, this.noise.z - next.z) < next.r + 4) goal = this.noise;
    if (!goal) {
      if (!this.goal || distance(this.goal) < 2 || Math.hypot(this.goal.x - next.x, this.goal.z - next.z) > next.r || t > this.goalUntil) {
        const a = random(0, Math.PI * 2),
          r = next.r * random(0.2, 0.75);
        this.goal = { x: next.x + Math.cos(a) * r, z: next.z + Math.sin(a) * r };
        this.goalUntil = t + 8;
      }
      goal = this.goal;
    }
    o.want = goTo(goal);
    if (!zone.inside && me.ready.dash && zone.damage > 1) o.use = { id: 'dash', x: me.x + o.want.x * 7, z: me.z + o.want.z * 7 };
  },
  lastFoe() {
    let best = null;
    for (const f of this.foes.values()) if (!f.fake && (!best || f.seen > best.seen)) best = f;
    return best;
  },
  inRing(ring, part) {
    const l = Math.hypot(this.me.x - ring.x, this.me.z - ring.z) || 1,
      k = Math.min(1, (ring.r * part) / l);
    return { x: ring.x + (this.me.x - ring.x) * k, z: ring.z + (this.me.z - ring.z) * k };
  },
  // træk ind mod ringen, også midt i en kamp
  stormPull() {
    const { me, world } = this,
      z = world.zone,
      a = { x: z.x - me.x, z: z.z - me.z },
      l = Math.hypot(a.x, a.z) || 1,
      n = z.next,
      nl = Math.hypot(n.x - me.x, n.z - me.z) || 1;
    let k = clamp((l - z.r + 3) / 3, 0, 1.5) * (z.damage > 2 ? 2 : 1),
      m = nl > n.r && (z.closing || z.seconds < 5) ? 0.5 : 0;
    return { x: (a.x / l) * k + ((n.x - me.x) / nl) * m, z: (a.z / l) * k + ((n.z - me.z) / nl) * m };
  },

  tidyGuns(o) {
    const me = this.me;
    if (me.reloading) return;
    const low = me.weapons.filter((w) => w.reserve > 0 && w.ammo < WEAPONS[w.id].mag * 0.75).sort((a, b) => WORTH[b.id] - WORTH[a.id])[0];
    if (low) {
      if (low.id !== me.weapon) o.weapon = low.id;
      o.reload = true;
      return;
    }
    const best = me.weapons.filter((w) => w.ammo).sort((a, b) => WORTH[b.id] - WORTH[a.id])[0];
    if (best && best.id !== me.weapon) o.weapon = best.id;
  },

  // ------------------------------------------------ ting på jorden
  value(l) {
    const me = this.me,
      have = me.weapons.find((w) => w.id === l.what);
    if (l.what === 'medkit') return me.medkits < RULES.medkit.max ? (me.hp < 70 && !me.medkits ? 11 : 6) : 0;
    if (l.what === 'ammo') {
      let v = 0;
      for (const w of me.weapons.slice(1)) if (w.reserve < WEAPONS[w.id].reserve * 0.7) v = Math.max(v, w.reserve < WEAPONS[w.id].mag ? 5 : 2);
      return v;
    }
    if (have) return have.reserve < WEAPONS[l.what].reserve * 0.5 ? 3 : 0;
    if (me.weapons.length <= RULES.slots) return WORTH[l.what] * (me.weapons.length === 1 ? 1.6 : 1);
    return Math.max(0, WORTH[l.what] - Math.min(...me.weapons.slice(1).map((w) => WORTH[w.id])));
  },
  bestLoot(rush) {
    const { me, world } = this,
      n = world.zone.next;
    let best = null,
      top = rush ? 0.6 : 0.12;
    for (const l of this.loot.values()) {
      const v = this.value(l),
        d = distance(l);
      if (!v || (Math.hypot(l.x - n.x, l.z - n.z) > n.r && world.zone.seconds < d / 6 + 4) || Math.hypot(l.x - world.zone.x, l.z - world.zone.z) > world.zone.r) continue;
      let s = v / (d + 4);
      if (l.id === this.lootId) s *= 1.3;
      if (s > top) {
        top = s;
        best = l;
      }
    }
    this.lootId = best?.id;
    return best;
  },
  pickUp(o) {
    const me = this.me;
    // take samler det nærmeste op, som spillet mener, vi kan bruge
    let near = null,
      nd = RULES.reach;
    for (const l of this.world.loot) {
      if (l.distance >= nd) continue;
      const have = me.weapons.find((w) => w.id === l.what),
        ok = l.what === 'medkit' ? me.medkits < RULES.medkit.max : l.what === 'ammo' ? me.weapons.some((w) => w.reserve < WEAPONS[w.id].reserve && w.id !== 'pistol') : !have || have.reserve < WEAPONS[l.what].reserve;
      if (ok) {
        near = l;
        nd = l.distance;
      }
    }
    if (!near || o.heal || !(this.value(near) || near.what === 'ammo')) return;
    const isGun = WORTH[near.what] && !me.weapons.some((w) => w.id === near.what);
    if (isGun && me.weapons.length > RULES.slots) {
      // byt det dårligste våben ud, og kun når der er ro
      if (o.fire) return;
      const bad = me.weapons.slice(1).sort((a, b) => WORTH[a.id] - WORTH[b.id])[0].id;
      if (me.weapon !== bad) {
        o.weapon = bad;
        o.reload = false;
        return;
      }
      o.weapon = undefined;
    }
    o.take = true;
  },

  // ------------------------------------------------ undvigelse
  // Prøver hver retning af i hovedet et halvt sekund frem og ser, hvilke skud der ville ramme
  dodge(want, o) {
    const { me, world } = this,
      m = MOVES[this.move],
      air = m.air || m.speed,
      speed = o.heal ? RULES.medkit.speed : air,
      grip = o.heal ? m.grip : m.air ? m.grip * 0.5 : m.grip,
      step = 0.0625,
      k = 1 - Math.exp(-grip * step),
      shots = world.shots.filter((s) => {
        // kun dem, der er på vej herhen
        const v = Math.hypot(s.vx, s.vz),
          along = ((me.x - s.x) * s.vx + (me.z - s.z) * s.vz) / v,
          side = Math.abs((me.x - s.x) * s.vz - (me.z - s.z) * s.vx) / v;
        return along > 0 && side < (s.rocket ? 8 : 4.5);
      });
    let best = want,
      top = -1e9;
    for (let i = -1; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        dx = i < 0 ? want.x : Math.cos(a),
        dz = i < 0 ? want.z : Math.sin(a);
      let s = (dx * want.x + dz * want.z) * 6 + (i < 0 ? 0.5 : 0),
        x = me.x,
        z = me.z,
        vx = me.vx,
        vz = me.vz;
      const X = [],
        Z = [];
      for (let q = 0; q < 8; q++) {
        vx += (dx * speed - vx) * k;
        vz += (dz * speed - vz) * k;
        x += vx * step;
        z += vz * step;
        X.push(x);
        Z.push(z);
      }
      if (this.solid(X[3], Z[3]) === 2) s -= 7;
      else if (this.solid(X[7], Z[7]) === 2) s -= 3;
      for (const b of shots) {
        let miss = 99,
          px = me.x - b.x,
          pz = me.z - b.z;
        for (let q = 0; q < 8; q++) {
          // nærmeste afstand mellem skud og skildpadde i dette skridt
          const nx = X[q] - b.x - b.vx * step * (q + 1),
            nz = Z[q] - b.z - b.vz * step * (q + 1),
            ex = nx - px,
            ez = nz - pz,
            u = clamp(-(px * ex + pz * ez) / (ex * ex + ez * ez || 1), 0, 1);
          miss = Math.min(miss, Math.hypot(px + ex * u, pz + ez * u));
          px = nx;
          pz = nz;
        }
        if (b.rocket) s -= clamp(4.6 - miss, 0, 4) * 9;
        else s -= clamp((0.85 - miss) / 0.35, 0, 1) * this.shotDamage(b);
      }
      if (s > top) {
        top = s;
        best = { x: dx, z: dz };
      }
    }
    return best;
  },
  // farten afslører, hvilket våben skuddet kommer fra
  shotDamage(b) {
    const v = Math.hypot(b.vx, b.vz);
    return v > 95 ? 62 : v > 60 ? 17 : v > 47 ? 9 : 12;
  },
};
