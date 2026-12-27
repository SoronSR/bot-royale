// Rustbot. Alle beslutninger bygger på det udleverede kort og egne observationer.
const dt = RULES.tick;
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const dir = a => ({ x: Math.cos(a), z: Math.sin(a) });
const add = (p, v, k) => ({ x: p.x + k * v.x, z: p.z + k * v.z });
const dot = (a, b) => a.x * b.x + a.z * b.z;
const unit = (v) => {
  const d = Math.hypot(v.x, v.z) || 1;
  return { x: v.x / d, z: v.z / d };
};
const stop = { x: 0, z: 0 };
const rank = { pistol: 0, rocket: 1, shotgun: 2, smg: 3, sniper: 4, rifle: 5 };
const owned = (me, id) => me.weapons.find(q => q.id === id);
const usable = (me, id) => owned(me, id)?.ammo > 0;
const facing = (e, me) => Math.abs(turnTo(e.angle, angleTo(me, e)));
const sideStep = (p, sign) => ({ x: -p.z * sign, z: p.x * sign });

// Mulige ruter langs murene. Kasser stopper kun bevægelse.
function coverSpots(map) {
  const spots = [];
  for (const w of map.walls) {
    for (const s of [-1, 1]) {
      if (w.w >= w.d) spots.push({ x: w.x, z: w.z + s * (w.d / 2 + 1.15) });
      if (w.d >= w.w) spots.push({ x: w.x + s * (w.w / 2 + 1.15), z: w.z });
    }
  }
  return spots;
}

// Kvadreret afstand til en kasse, også når vi er på vej rundt om et hjørne.
function clearance(p, box) {
  const x = Math.max(0, Math.abs(p.x - box.x) - box.w / 2);
  const z = Math.max(0, Math.abs(p.z - box.z) - box.d / 2);
  return x * x + z * z;
}

function behindWall(a, b, walls) {
  for (const w of walls) {
    const dx = b.x - a.x, dz = b.z - a.z;
    // Skærer linjestykket rektanglets projektion på begge akser samtidig?
    const x = w.x - a.x, z = w.z - a.z;
    if (Math.abs(x - dx / 2) * 2 > w.w + Math.abs(dx)) continue;
    if (Math.abs(z - dz / 2) * 2 > w.d + Math.abs(dz)) continue;
    if (2 * Math.abs(x * dz - z * dx) <= w.w * Math.abs(dz) + w.d * Math.abs(dx)) return true;
  }
  return false;
}

export default {
  name: 'Rustbot',
  about: 'RUST i kampform. Muskelkanin med solbriller, spurt og teleport.',
  color: '#e41930',
  move: 'spider',
  abilities: ['magnet', 'dash', 'blink'],

  // Kaninen fra RUST.js i byggesættets former. Alle mål er i samme
  // koordinater som originalen, med fire modelenheder pr. meter.
  design(kit) {
    const fur = '#e1e0e0', white = '#fffaf0', red = '#e41930', dark = '#111422', cloth = '#242637';
    const pos = (x, y, z) => [x / 4, y / 4, z / 4];
    const oval = (color, x, y, z, w, h, d, opt = {}) =>
      kit.ball({ color, at: pos(x, y, z), r: 0.25, stretch: [w, h, d], ...opt });
    const band = (color, x, y, z, r, h, depth, opt = {}) =>
      kit.cylinder({ color, at: pos(x, y, z), r: r / 4, h: h / 4, stretch: [1, 1, depth / r], ...opt });
    const plate = (color, x, y, z, points, thick, opt = {}) =>
      kit.plate({ color, at: pos(x, y, z), points: points.map(([a, b]) => [a / 4, b / 4]), thick: thick / 4, ...opt });

    // Ryg, talje og bokserbukser.
    kit.lathe({ color: fur, stretch: [1, 1, 0.6],
      points: [[0, 0.49], [0.2, 0.53], [0.23, 0.75], [0.35, 0.92], [0.36, 1.03], [0.15, 1.17], [0, 1.23]] });
    oval(cloth, 0, 1.86, 0, 1.09, 0.44, 0.65);
    band(dark, 0, 2.2, 0, 0.96, 0.23, 0.64);
    band(red, 0, 2.13, 0, 0.99, 0.065, 0.66);
    oval(white, 0, 1.98, -0.78, 0.43, 0.41, 0.42, { bob: { by: 0.023, speed: 3, when: 'walk' } });

    // Hoved, mund og den røde bandana med to flagrende ender.
    oval(fur, 0, 5.31, 0.12, 0.98, 0.94, 0.85);
    oval('#301c2c', 0, 4.77, 1.03, 0.54, 0.2, 0.13);
    oval('#e5797c', 0, 5.15, 1.3, 0.2, 0.13, 0.12);
    band(red, 0, 5.86, 0.11, 0.994, 0.36, 0.88, { turn: [0, 0, -3], top: 0.222, sides: 32 });
    oval('#c9142a', 0.9, 5.94, -0.23, 0.22, 0.2, 0.21);
    for (let i = 0; i < 2; i++) {
      const ribbon = plate(i ? red : '#ff4240', 0.89, 5.94, -0.23,
        [[0, 0], [0.39, 0.18], [0.81, 0.12], [1.18, -0.06], [0.72, -0.12], [0.31, -0.13]], 0.085,
        { turn: [0, 15, i ? -12 : 28], swing: { axis: 'z', deg: 6, speed: 1.2, phase: i } });
      kit.box({ in: ribbon, color: white, size: pos(0.055, 0.25, 0.093), at: pos(0.79, 0, 0), turn: [0, 0, -16] });
    }
    for (const a of [23, -12]) kit.cone({ color: fur, r: 0.048, h: 0.118, at: pos(-a / 100, 6.24, 0.24), turn: [0, 0, a] });
    kit.box({ color: dark, size: pos(0.36, 0.145, 0.17), at: pos(0, 5.5, 1.11), round: 0.012 });

    for (const s of [-1, 1]) {
      const phase = s > 0 ? 0 : Math.PI;
      // Ben og poter bevæges parvis modsat hinanden.
      const leg = kit.group({ at: pos(0.63 * s, 1.82, 0), turn: [0, 0, 9 * s],
        swing: { axis: 'x', deg: 21, speed: 2.4, phase, when: 'walk' } });
      oval(fur, 0.045 * s, -0.9, 0, 0.404, 0.71, 0.39, { in: leg });
      oval(fur, 0.055 * s, -1.49, 0.18, 0.493, 0.316, 0.755, { in: leg });
      for (const toe of [-1, 1]) oval(white, 0.05 * s + toe * 0.23, -1.53, 0.66, 0.248, 0.26, 0.36, { in: leg });
      band(cloth, 0, -0.08, 0, 0.62, 0.765, 0.63, { in: leg, top: 0.128 });
      band(red, 0, -0.45, 0, 0.625, 0.088, 0.64, { in: leg });
      kit.box({ in: leg, color: red, at: pos(0.569 * s, -0.12, 0.07), size: pos(0.085, 0.67, 0.1), turn: [0, 0, 8 * s] });

      // Skuldre, overarme og knyttede næver med håndledsbind.
      oval(fur, s * 1.53, 4.08, -0.04, 0.707, 0.65, 0.74);
      oval(fur, s * 1.86, 3.48, 0.13, 0.571, 0.75, 0.622, { turn: [0, 0, s * 21] });
      oval(fur, s * 2.03, 2.84, 0.4, 0.55, 0.74, 0.56, { turn: [-32, 0, -s * 9] });
      const wrist = { turn: [-35, 0, -s * 10] };
      band(dark, s * 1.95, 2.41, 0.7, 0.495, 0.42, 0.5, wrist);
      band(red, s * 1.95, 2.42, 0.7, 0.506, 0.118, 0.512, wrist);
      oval(fur, s * 1.86, 2.02, 0.99, 0.49, 0.439, 0.481, wrist);
      oval(white, s * 1.53, 2.06, 1.243, 0.21, 0.24, 0.23, wrist);
      oval(fur, s * 0.69, 3.85, 0.53, 0.71, 0.56, 0.505, { turn: [0, 0, s * 6] });
      for (let i = 0; i < 3; i++)
        oval(fur, s * (0.32 - 0.025 * i), 3.19 - i * 0.33, 0.559 - i * 0.031, 0.321 - i * 0.02, 0.208, 0.217);

      // Asymmetriske ører med rosa inderside, kindtotter og fortænder.
      const ear = oval(fur, s * 0.72, s > 0 ? 6.8 : 6.7, -0.065, 0.32, 1.05, 0.229,
        { turn: [-7, 0, s > 0 ? -15 : 23], swing: { axis: 'z', deg: 3, speed: 1.4, phase } });
      oval('#f1818a', 0, 0.04, 0.66, 0.69, 0.825, 0.37, { in: ear });
      plate(fur, 0, 5.31, 0.32, [[0.56, 0], [1.25, -0.22], [0.99, -0.31], [1.17, -0.59],
        [0.88, -0.51], [0.9, -0.8], [0.43, -0.65]].map(([x, y]) => [s * x, y]), 0.36, { round: 0.009 });
      kit.box({ color: white, size: pos(0.234, 0.414, 0.19), at: pos(s * 0.13, 4.65, 1.18), round: 0.012 });
      oval(white, s * 0.27, 4.99, 1.057, 0.351, 0.26, 0.277, { turn: [0, 0, s * 11] });

      // Solbriller. Glimt og stel er geometri, ligesom skriften nedenfor.
      const lens = [[-0.448, 0.156], [0.47, 0.302], [0.412, -0.091], [0.34, -0.235],
        [0.18, -0.29], [-0.19, -0.29], [-0.34, -0.22], [-0.43, 0.021]];
      const frame = plate(dark, s * 0.55, 5.43, 0.955, lens.map(([x, y]) => [s * x, y]), 0.153,
        { turn: [0, s * 18, 0], round: 0.009, rough: 0.26 });
      plate('#292e4b', 0, 0, 0.114, lens.map(([x, y]) => [s * x * 0.857, y * 0.8]), 0.024, { in: frame });
      plate('#717b9a', 0, 0, 0.131, [[-0.2, -0.18], [-0.06, -0.18], [0.16, 0.148], [0.025, 0.133]], 0.012, { in: frame });
      kit.tube({ color: dark, r: 0.018, points: [pos(s, 5.55, 0.82), pos(s, 5.47, 0.15), pos(s * 0.88, 5.37, -0.26)] });
    }

    // RUST i fire konturer fra brystmærket, uden en billedtekstur.
    const letters = [
      [[0, 0], [0, 15], [8, 15], [10, 13], [10, 7], [8, 5], [10, 0], [6, 0], [4, 5], [3.5, 5], [3.5, 0]],
      [[0, 15], [3.5, 15], [3.5, 3], [6.5, 3], [6.5, 15], [10, 15], [10, 2], [8, 0], [2, 0], [0, 2]],
      [[0, 2], [0, 5], [3.5, 5], [3.5, 3], [6.5, 3], [6.5, 5], [0, 8], [0, 13], [2, 15], [8, 15],
       [10, 13], [10, 10], [6.5, 10], [6.5, 12], [3.5, 12], [3.5, 10], [10, 7], [10, 2], [8, 0], [2, 0]],
      [[0, 15], [10, 15], [10, 11.6], [6.9, 11.6], [6.9, 0], [3.1, 0], [3.1, 11.6], [0, 11.6]]
    ];
    letters.forEach((shape, i) => {
      const x = (i - 1.5) * 0.44;
      const letter = plate(dark, x, 3.86 + 0.094 * x * x, 1.035, shape.map(([u, v]) => [(u - 5) * 0.036, (v - 7.5) * 0.039]), 0.05);
      if (i === 0) kit.box({ in: letter, color: fur, at: pos(0, 0.097, 0.028), size: pos(0.105, 0.15, 0.045) });
    });
    kit.gun(0.46, 0.55, 0.34);
  },

  drop(map) {
    // Begge kort er ens fra fire sider. Vælg en af de fire åbninger.
    // På Arena ligger fire pladser ved muren. I Fight cage kan vi nå fem.
    const x = 30, z = map.sides === 8 ? 13.5 : 3;
    const corners = [{ x, z }, { x: -z, z: x }, { x: -x, z: -z }, { x: z, z: -x }];
    return corners[Math.floor(random(0, 4))];
  },

  // Stormen er rund på begge baner, men i ottekanten går hegnet langs
  // de fire akserette og de fire diagonale sider.
  fence(p) {
    const x = Math.abs(p.x), z = Math.abs(p.z);
    const radius = this.map.sides === 8 ? Math.max(x, z, (x + z) * Math.SQRT1_2) : Math.hypot(x, z);
    return this.map.size - radius;
  },

  start(me, map) {
    this.map = map;
    this.cover = coverSpots(map);
    this.boxes = map.walls.concat(map.low);
    this.items = new Map();
    this.tracks = new Map();
    this.side = random() < 0.5 ? 1 : -1;
    this.flip = 0;
    this.skip = [];
    this.lastContact = -10;
    this.lastDamage = -10;
    this.focus = null;
    this.kills = 0;
    this.anchorAt = 0;
    this.noise = this.warning = this.tried = this.anchor = null;
    this.fleeing = false;
    this.origin = { x: me.x, z: me.z };
    this.previousStill = 0;
    this.route = null;
    this.lanes = Array.from({ length: 16 }, (_, i) => dir(i * Math.PI / 8));
    this.lastBoost = 0;
    this.boostUntil = 0;
    this.pickUntil = 0;
  },

  // Husk kun det vi reelt har set eller hørt. Lyde er omtrentlige og bruges til at dreje.
  observe(me, w) {
    const t = w.time;
    for (const q of w.loot) this.items.set(q.id, { ...q, seen: t });
    for (const [id, q] of this.items) {
      const d = distance(q);
      if (t - q.seen > 9 || (q.seen < t && (d < 4.9 || (d < 32 && Math.abs(turnTo(angleTo(q))) < 1.15 && canSee(q))))) {
        this.items.delete(id);
      }
    }
    const hit = w.hits[0];
    const sniper = w.sounds.find(s => s.kind === 'shot' && s.weapon === 'sniper');
    const shot = sniper || w.sounds.filter(s => s.kind === 'shot').sort((a, b) => a.distance - b.distance)[0];
    if (sniper) this.warning = { t, angle: sniper.angle, d: sniper.distance };
    if (hit) this.lastDamage = t;
    if (hit || (shot && (t - this.lastDamage > 0.4 || shot.distance < 12))) {
      this.noise = { angle: (hit || shot).angle, t, d: hit ? 12 : shot.distance };
    }
    for (const [id, q] of this.tracks) if (t - q.t > 5) this.tracks.delete(id);
    const real = new Map();
    for (const e of w.enemies) {
      // En dobbeltgænger har samme id og kører lige frem med ensartet fart.
      const straight = Math.hypot(e.vx - 5 * Math.cos(e.angle), e.vz - 5 * Math.sin(e.angle)) < 0.04;
      const prev = this.tracks.get(e.id);
      const old = prev && t - prev.t < 0.16;
      const jump = old ? distance(prev, e) : 0;
      const doubt = (straight ? 2 : 0) + (old && jump > 1.6 ? 1 : 0);
      if (real.has(e.id) && real.get(e.id).doubt <= doubt) continue;
      const change = old ? Math.hypot(e.vx - prev.vx, e.vz - prev.vz) : 0;
      const jitter = old ? prev.jitter * 0.8 + 0.2 * Math.min(5, change) : 0;
      real.set(e.id, { ...e, t, jitter, doubt, last: old ? { vx: prev.vx, vz: prev.vz } : null });
    }
    for (const [id, e] of real) this.tracks.set(id, e);
    if (real.size) this.lastContact = t;
    return [...real.values()];
  },

  target(me, enemies) {
    let pick, best = -Infinity;
    for (const e of enemies) {
      const d = e.distance;
      const threat = facing(e, me) < 0.38 && d < WEAPONS[e.weapon].range + 1;
      const sniper = threat && e.weapon === 'sniper';
      const finisher = e.hp <= (usable(me, 'sniper') ? 62 : usable(me, 'rifle') ? 17 : 12);
      const score = (threat ? 12 : 0) + (sniper ? 14 : 0) + (finisher ? 17 : 0) + (100 - e.hp) * 0.14
        + (this.focus === e.id ? 6 : 0) + (d < 8 ? 12 : 0) - d - 4 * Math.abs(turnTo(angleTo(e)))
        - (d > 34 && !usable(me, 'rifle') && !usable(me, 'sniper') ? 26 : 0);
      if (score > best) { best = score; pick = e; }
    }
    if (pick) this.focus = pick.id;
    return pick;
  },

  // Skift tager 0,35 sekunder og nulstiller ikke ventetiden fra det sidste skud.
  gun(me, e) {
    const d = e?.distance ?? 23;
    if (me.reloading && (!e || d > 29 && me.weapon === 'rifle')) return me.weapon;
    let choice = me.weapon, best = -Infinity;
    for (const q of me.weapons) {
      const id = q.id, spec = WEAPONS[id];
      if (!q.ammo && !q.reserve) continue;
      let value;
      if (id === 'rifle') value = 88;
      if (id === 'smg') value = d < 10 ? 77 : d < 20 ? 64 : 48;
      if (id === 'sniper') value = !e || e.hp <= spec.damage || d > 14 ? 105 : d > 10 ? 69 : 52;
      if (id === 'shotgun') value = d < 4.6 ? 80 : d < 7 ? 57 : 21;
      if (id === 'pistol') value = 38;
      // Raketten er langsom og kan også ramme os selv.
      if (id === 'rocket') value = d > 35 && d < 43 ? 25 : -80;
      if (d > spec.range + 0.3) value -= 100;
      if (e && q.ammo && id === me.weapon) value += 13;
      if (e && q.ammo && id === me.weapon && me.canFire && e.hp <= spec.damage && d < spec.range) value += 65;
      if (!q.ammo) value -= e ? 82 : 10;
      if (value > best) { choice = id; best = value; }
    }
    return choice;
  },

  // Find skæringspunktet med målets kurs. Bevægelsen opdateres i hele fysiktrin
  // inden kollisionsprøven. Når modstanderen ofte vender, brug et kortere forspring.
  aimShot(me, e, id) {
    const gun = WEAPONS[id];
    let vx = e.vx, vz = e.vz;
    const flight = e.distance / gun.speed;
    if (e.last && Math.hypot(vx, vz) < 8.5) {
      const gain = flight < 0.17 ? 0.55 : 0.34;
      vx += clamp(vx - e.last.vx, -2, 2) * gain;
      vz += clamp(vz - e.last.vz, -2, 2) * gain;
    }
    const scale = 1 - clamp((flight - 0.11) * e.jitter * 1.75, 0, 0.88);
    const speed = Math.hypot(vx, vz);
    const leadScale = speed > 12 ? Math.min(1, 0.12 / flight) : scale;
    const lag = me.canFire ? 0 : dt;
    const src = { x: me.x + lag * me.vx, z: me.z + lag * me.vz };
    let p = e;
    for (let i = 0; i < 3; i++) {
      const time = Math.ceil(distance(p, src) / (gun.speed * dt)) * dt;
      const ahead = (time + lag) * leadScale;
      p = { x: e.x + vx * ahead, z: e.z + vz * ahead };
    }
    // Et sigtepunkt inde i væggen er dårligt. Sigt ved den synlige kant.
    for (let i = 0; i < 3 && (!canSee(p) || this.fence(p) < 0.4); i++) {
      p = { x: (p.x + e.x) / 2, z: (p.z + e.z) / 2 };
    }
    const aim = angleTo(p, src);
    const d = distance(p, src);
    const turn = RULES.turn * (dt + lag);
    const fire = d <= gun.range + 0.35 && Math.abs(turnTo(aim)) <= turn + 0.3 / Math.max(1, d)
      && (id !== 'rocket' || (d > 9 && canSee(p) && e.distance > 8));
    return { aim, fire };
  },

  // Hvilke ting gør det værd at forlade dækning? Giv riflen og den første
  // forbindingskasse høj prioritet. En brugt riffel kan også mangle ammunition.
  supplies(me, w) {
    const guns = me.weapons.slice(1).sort((a, b) => rank[a.id] - rank[b.id]);
    const need = guns.some(q => q.reserve < WEAPONS[q.id].mag);
    const value = id => {
      if (id === 'medkit') return me.medkits >= 3 ? 0 : !me.medkits ? (me.hp < 81 ? 45 : 23) : 11 - me.medkits;
      if (id === 'ammo') return need ? 17 : 0;
      if (owned(me, id)) return owned(me, id).reserve < WEAPONS[id].mag ? 14 : 0;
      if (guns.length === 2 && rank[guns[0].id] >= rank[id]) return 0;
      if (id === 'rifle') return 46;
      if (id === 'sniper') return usable(me, 'rifle') ? 19 : 38;
      if (id === 'smg') return usable(me, 'rifle') ? 4 : 29;
      return id === 'shotgun' && !guns.length ? 13 : 0;
    };
    const full = guns.length === 2;
    const extra = w.loot.find(q => q.distance < 1.98 && rank[q.what] && !owned(me, q.what));
    const inventory = me.weapons.map(q => q.id).join('/') + ':' + me.medkits;
    // Et mislykket bytte kan efterlade det samme våben under fødderne.
    // Husk stedet et stykke tid i stedet for at samle det op igen og igen.
    this.skip = this.skip.filter(p => p.until > w.time);
    if (this.tried && this.tried.inventory === inventory) {
      this.skip.push({ ...this.tried.p, until: w.time + 16 });
    }
    this.tried = null;
    let best = 0, dest, pull = false, take = false;
    for (const q of this.items.values()) {
      const v = value(q.what);
      if (!v) continue;
      const d = distance(q);
      if (this.skip.some(p => p.what === q.what && distance(q, p) < 2)) continue;
      if (full && extra && !value(extra.what) && d < 2 && extra.distance < RULES.reach) continue;
      // Begynd at række ud på vej ind i rækkevidde. Så kan andet fysiktrin
      // samle våbnet op, uden at vi også får det gamle tilbage samme tur.
      const step = dt * (me.vx * (q.x - me.x) + me.vz * (q.z - me.z)) / (d || 1);
      if (q.seen === w.time && (d < RULES.reach - 0.01 || d - step < RULES.reach - 0.015)) take = q;
      if (d < 11.9 && d > 1.98 && v >= 10 && me.ready.magnet && (!full || !rank[q.what])) pull = true;
      const out = Math.max(0, distance(q, w.zone) - w.zone.r + 1);
      const cost = d + out * (w.zone.damage + 2) + (w.time - q.seen) * 1.5;
      if (v - cost > best) { dest = q; best = v - cost; }
    }
    // Ved fulde pladser ryger det aktive våben på jorden. Behold det bedste.
    // Samme ordre bliver udført to gange, så der kan ligge flere våben i bunken.
    const discard = take && extra && full ? guns[0].id : null;
    return { dest, take, discard, pull, extra, inventory };
  },

  // Brug næste ring til at planlægge ruten, men tving os ikke ud af godt
  // terræn et halvt minut før stormen. Søg læ på den ydre side af en mur.
  shelter(me, w, fleeing) {
    const z = w.zone, ring = z.next, t = w.time;
    const safe = z.closing ? z.seconds : z.seconds + 11;
    const edge = distance(ring) - ring.r;
    const hurry = !z.inside || (z.closing && (edge > 0 && safe < edge / 3.2 + 3.2));
    if (!hurry && !fleeing && t < this.anchorAt && this.anchor) return this.anchor;
    let best = Infinity, dest = ring;
    const radius = z.closing ? ring.r + Math.max(0, (safe - 2) * 0.75) : z.r - 1;
    const origin = z.closing ? ring : z;
    for (const p of this.cover) {
      const d = distance(p);
      const wall = behindWall(me, p, this.map.walls);
      const outer = distance(p, origin);
      let cost = d + (wall ? 5 : 0) + 10 * Math.max(0, outer - radius + 1);
      cost += Math.max(0, distance(p, ring) - ring.r + 1) * (z.closing ? 2 : 0.32);
      if (w.alive > 2) cost -= Math.min(26, outer) * 0.42;
      if (hurry && distance(p, ring) > ring.r - 1) continue;
      if (cost > best + 4) continue;
      for (const q of this.tracks.values()) {
        if (t - q.t > 3.2 || distance(q, p) > 40) continue;
        if (!behindWall(q, p, this.map.walls)) cost += fleeing ? 30 : 11;
        if (distance(q, p) < 9) cost += 12;
      }
      if (cost < best) { best = cost; dest = p; }
    }
    this.anchor = dest;
    this.anchorAt = t + (fleeing ? 0.55 : 1.5);
    return dest;
  },

  // Find en fri rute forbi det område vi allerede har afsøgt. Søg langs
  // muren og ind mod næste ring, eller på tværs af en fjendes skudlinje.
  patrol(me, w, e, move) {
    const z = w.zone, camp = RULES.camp;
    const walls = this.local.filter(b => this.map.walls.includes(b));
    const focus = e || this.tracks.get(this.focus);
    const towardRing = toward(z.next);
    let best = -Infinity, goal;
    for (const v of this.lanes) {
      let end, progress = 0;
      for (let r = 0.5; r <= 9; r += 0.5) {
        const p = add(me, v, r);
        if (this.fence(p) < 0.65 || this.local.some(b => clearance(p, b) < 0.36)) break;
        end = p;
        progress = distance(p, this.origin);
        if (progress >= camp.r + 1.4) break;
      }
      if (!end) continue;
      const d = distance(end);
      let score = 3 * dot(v, move) - 0.6 * d;
      score -= 20 * Math.max(0, camp.r + 1.1 - progress);
      score -= 9 * Math.max(0, distance(end, z) - z.r + 1);
      if (z.closing || !z.inside) score += 6 * dot(v, towardRing);
      if (focus) {
        score -= 5 * Math.abs(dot(v, toward(focus)));
        if (behindWall(end, focus, this.map.walls)) score += this.fleeing || me.healing ? 12 : -2;
        if (distance(end, focus) < 8) score -= 6;
      } else {
        if (behindWall(end, z, walls)) score += 6;
        if (walls.some(b => clearance(end, b) < 5)) score += 3;
      }
      if (score > best) { best = score; goal = end; }
    }
    return goal || z.next;
  },

  // me.still falder når spillet registrerer et nyt område. Brug en god
  // margen til de otte sekunder, også når førstehjælp sænker farten.
  relocate(me, w, e, move, order) {
    const c = RULES.camp;
    if (me.still < this.previousStill || me.still === 0) {
      this.origin = { x: me.x, z: me.z };
      this.route = null;
    }
    this.previousStill = me.still;
    if (w.zone.r <= c.ring) return move;
    const mustGo = me.still >= c.warn - 0.9;
    if (!mustGo && (e || !w.zone.inside || order.take || w.time < this.pickUntil)) {
      this.route = null;
      return move;
    }
    if (!this.route && !mustGo && (move !== stop || me.still < 1.4)) return move;
    if (!this.route || me.blocked || distance(this.route) < 0.45) {
      this.route = this.patrol(me, w, e, move);
      this.anchorAt = 0;
    }
    return toward(this.route);
  },

  // Når der er ro, drej hele vejen rundt. Ved kontakt tjek først det hjørne,
  // hvor fjenden forsvandt, og derefter nye skud uden for synsfeltet.
  look(me, w) {
    const last = this.tracks.get(this.focus);
    if (this.warning && w.time - this.warning.t < 0.48) return this.warning.angle;
    if (this.noise && w.time - this.noise.t < 0.38 && this.noise.d <= 35) return this.noise.angle;
    if (last && w.time - last.t < 0.45) return angleTo(last);
    return me.angle + 0.6;
  },

  // For hvert synligt skud beregnes tid til passage og afstand på tværs af
  // skudlinjen. Grip bestemmer hvor længe den gamle fart stadig betyder noget.
  incoming(me, w) {
    const threats = [];
    const grip = MOVES[this.move].grip;
    for (const s of w.shots) {
      const speed = Math.hypot(s.vx, s.vz);
      const axis = { x: s.vx / speed, z: s.vz / speed };
      const n = sideStep(axis, 1);
      const rel = { x: me.x - s.x, z: me.z - s.z };
      const t = dot(axis, rel) / speed;
      if (t <= 0 || t > 0.53) continue;
      const duration = Math.ceil(t / dt) * dt;
      const old = dt * (1 - Math.exp(-grip * duration)) / (Math.exp(grip * dt) - 1);
      const offset = dot(n, rel) + old * (n.x * me.vx + n.z * me.vz);
      const reach = (duration - old) * MOVES[this.move].side;
      const margin = s.rocket ? 1.65 : 0.61;
      if (Math.abs(offset) > margin + reach + 0.2) continue;
      const damage = s.rocket ? 55 : speed > 95 ? 62 : speed > 60 ? 17 : speed > 48 ? 8 : 12;
      threats.push({ n, offset, reach, t, damage, margin });
    }
    return threats;
  },

  // Sammenlign sidebevægelser mod ALLE skud, så vi ikke undviger én kugle
  // direkte ind i den næste. En fare tæt på vejer mest.
  dodge(me, w, move, threats) {
    let choice = move, best = Infinity, risk = 0;
    const candidates = [move];
    for (const s of threats.slice(0, 3)) {
      candidates.push(s.n, { x: -s.n.x, z: -s.n.z });
    }
    for (const v of candidates) {
      let cost = 1.7 * (1 - dot(move, v));
      const p = add(me, v, 1.05);
      const stuck = this.nearby.some(b => clearance(p, b) < 0.245) || this.fence(p) < 0.5;
      if (stuck) cost += 20;
      let danger = 0;
      for (const s of threats) {
        const miss = Math.abs(s.offset + s.reach * dot(s.n, v) * (stuck ? 0.3 : 1));
        const hit = clamp((s.margin + 0.1 - miss) / 0.24, 0, 1);
        cost += s.damage * hit / (0.25 + 3 * s.t);
        if (s.t < 0.18 || s.damage >= 55 && s.t < 0.26) danger += s.damage * hit;
      }
      if (cost < best) { best = cost; choice = v; risk = danger; }
    }
    return { move: choice, risk };
  },

  // Vælg et frit stykke gulv til spurt eller teleport. Begge skal holde sig
  // på vores side af væggen. En skarp flanke koster modstanderen tid til at dreje.
  escape(me, w, e, move, threats, retreat) {
    // Gem teleporten til det sidste øjeblik. En spurt har brug for flere
    // fysiktrin for at komme fri af en kugle og fortsætter et stykke bagefter.
    const blink = me.ready.blink && (!me.ready.dash || threats.some(s => s.t < 0.085 || s.damage >= 55));
    const max = blink ? ABILITIES.blink.r : 9.4;
    const z = w.zone;
    let best = -Infinity, choice;
    const start = Math.atan2(move.z, move.x);
    for (let i = 0; i < 10; i++) {
      const v = dir(start + i * Math.PI / 5);
      let far = 0;
      for (let r = 0.5; r <= max; r += 0.5) {
        const p = add(me, v, r);
        if (this.fence(p) < 0.7 || this.local.some(b => clearance(p, b) < 0.42)) break;
        far = r;
      }
      if (far < (blink ? 2 : 4)) continue;
      const p = add(me, v, far);
      let score = dot(move, v) * (retreat ? 5 : 3) + far * 0.48;
      score -= Math.max(0, distance(p, z) - z.r + 0.5) * Math.min(3, z.damage * 0.5);
      if (e) {
        const d = distance(p, e);
        if (d < 4) continue;
        const covered = behindWall(e, p, this.map.walls);
        if (covered) score += retreat ? 24 : -4;
        if (!covered) score += 2.5 * facing(e, p);
        score += retreat ? (d - e.distance) * 0.55 : -0.5 * Math.abs(d - 16);
      }
      for (const foe of w.enemies.slice(0, 5)) {
        if (foe.id === e?.id || behindWall(foe, p, this.map.walls)) continue;
        score -= Math.max(0, 18 - distance(foe, p)) + (foe.weapon === 'sniper' ? 8 : 3);
      }
      for (const s of threats) {
        const side = dot(v, s.n);
        score += Math.min(2, Math.abs(side) * 3);
        if (Math.abs(s.offset + side * (blink ? far : Math.min(far, s.t * 30))) < s.margin) score -= 15;
      }
      if (score > best) { best = score; choice = { p, v }; }
    }
    if (!choice) return null;
    this.boostUntil = w.time + (blink ? 0.18 : 0.33);
    this.lastBoost = w.time;
    this.anchorAt = 0;
    return { id: blink ? 'blink' : 'dash', ...choice.p };
  },

  // Hold afstand til hagl og maskinpistoler. Mod snigskytter er det bedre
  // at lægge pres på. Skift side uregelmæssigt, også når projektilerne er skjult.
  strafe(me, w, e, id) {
    if (w.time >= this.flip || me.blocked) {
      this.side *= -1;
      this.flip = w.time + random(0.23, 0.49);
    }
    let ideal = { shotgun: 4, smg: 11, pistol: 16, rifle: 23, sniper: 31, rocket: 24 }[id];
    if (e.weapon === 'sniper' && id !== 'sniper') ideal = Math.min(ideal, 10);
    if (e.weapon === 'shotgun' && id !== 'shotgun') ideal = Math.max(ideal, 14);
    if (e.hp < 23 && me.hp > 45) ideal = Math.min(ideal, 10);
    const approach = clamp((e.distance - ideal) / 6, -1.05, 0.95);
    const v = toward(e);
    let best = -Infinity, move;
    for (const side of [this.side, -this.side]) {
      const lateral = sideStep(v, side);
      for (const k of [approach, 0, -1.4, 1.4]) {
        const candidate = unit(add(lateral, v, k));
        const p = add(me, candidate, 1.6);
        let score = dot(lateral, candidate) - Math.abs(approach - k) * 0.5 + (side === this.side ? 1 : 0);
        if (this.nearby.some(b => clearance(p, b) < 0.4) || this.fence(p) < 0.6) score -= 8;
        if (distance(p, w.zone) > w.zone.r - 0.6) score -= dot(candidate, away(w.zone)) * Math.min(4, w.zone.damage);
        if (score > best) { best = score; move = candidate; }
      }
    }
    return move;
  },

  think(me, w) {
    const t = w.time, z = w.zone;
    const enemies = this.observe(me, w);
    const e = this.target(me, enemies);
    const gear = this.supplies(me, w);
    const id = this.gun(me, e);
    const ammo = owned(me, id);
    const order = e ? this.aimShot(me, e, id) : { aim: this.look(me, w) };
    const close = e && e.distance < 19;
    const threats = this.incoming(me, w);
    const ready = t > this.boostUntil && (me.ready.dash || me.ready.blink);
    const healable = me.medkits && me.hp <= 76;
    const armed = usable(me, 'rifle') || usable(me, 'sniper') || usable(me, 'smg');
    const danger = enemies.filter(q => q.distance < WEAPONS[q.weapon].range + 1 && facing(q, me) < 0.6).length;
    const exposed = e && e.weapon === 'sniper' && (e.distance > WEAPONS[id].range || me.hp <= 62);
    const retreat = e && (danger > 1 || exposed || (healable && me.hp < 72 && e.hp > 20)
      || (me.hp + 16 < e.hp && !armed) || (w.alive > 2 && !armed && e.distance > 14 && e.hp > 45));
    const urgent = !z.inside || (z.closing && distance(z.next) > z.next.r && z.seconds < 2.5);
    this.local = this.boxes.filter(b => Math.abs(me.x - b.x) < 11 + b.w / 2 && Math.abs(me.z - b.z) < 11 + b.d / 2);
    this.nearby = this.local.filter(b => Math.abs(me.x - b.x) < 2.4 + b.w / 2 && Math.abs(me.z - b.z) < 2.4 + b.d / 2);

    let move;
    if (e && !retreat && (!urgent || close && z.damage <= 2)) {
      move = this.strafe(me, w, e, id);
    } else {
      let dest;
      // I åbningen har seks spillere fulde magasiner. Lad de andre slås
      // om midten, medmindre det gode udstyr er lige ved siden af os.
      const opening = w.alive > 2 && t < 24;
      const loot = gear.dest && (!opening || distance(gear.dest) < 6 || (!armed && distance(gear.dest) < 12))
        && (distance(gear.dest) < 9 || !armed || !me.medkits || !owned(me, 'rifle'));
      if (!urgent && !retreat && loot && !healable) {
        dest = gear.dest;
      } else {
        if (retreat && this.anchorAt > t && !this.fleeing) this.anchorAt = 0;
        dest = this.shelter(me, w, retreat && t >= this.anchorAt);
        if (!urgent && retreat && distance(dest) < 1.5 && canSee(e)) dest = add(me, away(e), 5);
      }
      move = distance(dest) < 0.7 ? stop : goTo(dest);
    }
    this.fleeing = retreat;
    if (me.blocked && move !== stop && !e) {
      this.anchorAt = 0;
      move = unit(add(move, sideStep(move, this.side), 1.6));
    }

    // Ved landing kan vi tage de første to ting, før andre når at løbe med dem.
    if (me.ready.magnet && (t < RULES.fallTime + 0.1 || gear.pull && (!close || !armed))) {
      order.use = 'magnet';
      this.pickUntil = t + 0.55;
      if (me.weapons.length === 1) order.take = true;
    }
    if (gear.take && !order.use && (!e || !gear.extra || !armed || gear.dest?.what === 'rifle')) {
      order.take = true;
      this.tried = { p: gear.take, inventory: gear.inventory };
      if (gear.discard) order.weapon = gear.discard;
    } else if (id !== me.weapon) order.weapon = id;
    if (!e && t < this.pickUntil) move = stop;

    if (!e && t - this.lastContact > 0.45 && !threats.length) {
      if (z.inside && (me.healing || (healable && t - this.lastDamage > 0.35))) order.heal = true;
      const spec = WEAPONS[id];
      if (!order.take && ammo.reserve && ammo.ammo <= spec.mag * 0.65) order.reload = true;
    }
    if (me.healing && z.inside && !close && !threats.length && !danger) {
      order.heal = true;
      order.fire = false;
    }

    // Et hørt snigskud er kun et varsel. Bryd kursen på tværs af lyden,
    // indtil selve projektilet kan ses. Gem evnerne til bekræftet fare.
    if (this.warning && !urgent && t - this.warning.t < Math.min(0.35, this.warning.d / WEAPONS.sniper.speed)) {
      if (this.warning.t === t) {
        const n = sideStep(dir(this.warning.angle), 1);
        const sign = me.vx * n.x + me.vz * n.z > 0 ? -1 : 1;
        this.warning.move = sideStep(dir(this.warning.angle), sign);
      }
      if (this.warning.move && !me.healing) move = this.warning.move;
    }
    move = this.relocate(me, w, e, move, order);
    const dodge = threats.length ? this.dodge(me, w, move, threats) : { move, risk: 0 };
    move = dodge.move;
    const panic = e && retreat && danger && (close || me.hp < 60 || danger > 1);
    const burst = e && e.distance < 7 && (e.weapon === 'shotgun' || e.weapon === 'smg' || facing(e, me) < 0.4);
    const fresh = !this.lastBoost || t - this.lastBoost > 1.4;
    const behind = me.still >= RULES.camp.time - 1.5 && z.r > RULES.camp.ring;
    if (ready && (behind || dodge.risk >= Math.min(7, me.hp) || (fresh && (panic || burst)))) {
      const use = this.escape(me, w, e, move, threats, retreat);
      if (use) {
        order.use = use;
        order.heal = false;
        if (use.id === 'blink') order.fire = false;
      }
    }
    if (me.kills > this.kills) {
      order.say = 'Det regner med gulerødder!';
      this.kills = me.kills;
    }
    return { ...order, move };
  },
};
