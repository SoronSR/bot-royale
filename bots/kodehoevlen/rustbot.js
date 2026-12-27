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

// De to lange sider af hver mur er mulige hvilesteder. Kasser stopper kun bevægelse.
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
  about: 'Seks ben, ét laserøje og en bagende med efterbrænder. Kun lakken er rusten.',
  color: '#f45116',
  move: 'spider',
  abilities: ['magnet', 'dash', 'blink'],

  design(kit) {
    const ink = '#21192a', rust = '#962d18', copper = this.color, gold = '#ffb331';
    const steel = { color: ink, metal: 0.48, rough: 0.32 };
    const light = { color: '#59faff', glow: 1.6 };
    // Rustne metalplader, mekanisk iris og lysende udstødning.
    kit.cylinder({ ...steel, at: [0, 0.55, 0], r: 0.42, top: 0.51, h: 0.28, sides: 12 });
    kit.lathe({ color: rust, points: [[0, 0.52], [0.52, 0.71], [0.56, 1], [0.27, 1.43], [0.12, 1.61], [0, 1.61]] });
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      kit.ball({ color: i % 2 ? copper : '#da3f11', metal: 0.35, at: [0.38 * Math.sin(a), 1.01, 0.38 * Math.cos(a)],
        stretch: [0.72, 1.64, 0.84], r: 0.29, turn: [-12, 36 * i, 0], rough: 0.36 });
    }
    kit.cylinder({ ...steel, r: 0.34, h: 0.22, turn: [90, 0, 0], at: [0, 1.11, 0.56] });
    kit.ring({ ...light, at: [0, 1.11, 0.68], r: 0.265, thick: 0.036 });
    kit.ball({ ...light, at: [0, 1.11, 0.68], r: 0.16, stretch: [1, 1, 0.48] });
    kit.gun(0, 1.11, 0.77);
    kit.cylinder({ ...steel, r: 0.23, top: 0.17, h: 0.26, turn: [90, 0, 0], at: [0, 0.78, -0.56] });
    kit.ring({ color: '#ff701c', glow: 1, at: [0, 0.78, -0.7], r: 0.19, thick: 0.038 });
    kit.cone({ ...light, at: [0, 0.78, -0.81], turn: [-90, 0, 0], r: 0.135, h: 0.32 });
    // Bolte omkring optikken, køleribber og to skrå bryn.
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      kit.cylinder({ color: gold, metal: 0.6, sides: 6, r: 0.025, h: 0.025,
        at: [0.316 * Math.cos(a), 1.11 + 0.316 * Math.sin(a), 0.673], turn: [90, 0, 0] });
    }
    for (const s of [-1, 1]) {
      kit.box({ ...steel, size: [0.41, 0.076, 0.15], at: [s * 0.18, 1.37, 0.675],
        turn: [0, 0, s * 19], round: 0.015 });
      kit.box({ ...steel, at: [s * 0.56, 1.05, -0.02], size: [0.21, 0.49, 0.43], round: 0.055 });
      for (let i = -1; i <= 1; i++) {
        kit.box({ color: gold, at: [s * 0.67, 1.05 + 0.112 * i, -0.02],
          size: [0.035, 0.05, 0.29], turn: [-12, 0, 0] });
      }
    }
    kit.cylinder({ ...steel, at: [0, 1.47, 0], r: 0.3, top: 0.23, h: 0.1, sides: 12 });
    const rotor = kit.group({ at: [0, 1.51, 0], spin: { axis: 'y', speed: 15 } });
    for (let i = 0; i < 3; i++) {
      const leaf = kit.group({ in: rotor, turn: [0, 120 * i, 0] });
      kit.plate({ in: leaf, color: gold, thick: 0.085, round: 0.015,
        points: [[0, -0.08], [0.28, 0.14], [0.45, 0.48], [0.15, 0.37], [-0.06, 0.1]] });
    }
    for (let i = 0; i < 6; i++) {
      const hip = kit.group({ turn: [0, 30 + 60 * i, 0] });
      const leg = kit.group({ in: hip, at: [0, 0.55, 0.3],
        swing: { axis: 'y', deg: 14, speed: 3, phase: (i % 2) * Math.PI, when: 'walk' } });
      kit.tube({ ...steel, in: leg, points: [[0, 0, 0], [0, 0.09, 0.37], [0, -0.48, 0.52]], r: 0.075 });
      kit.crystal({ in: leg, at: [0, 0.08, 0.37], r: 0.15, color: rust, faces: 12 });
      kit.ball({ ...light, in: leg, at: [0, 0.1, 0.49], r: 0.046 });
      kit.cone({ in: leg, at: [0, -0.4, 0.51], r: 0.09, h: 0.32, turn: [164, 0, 0], color: copper });
    }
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
    const dodge = threats.length ? this.dodge(me, w, move, threats) : { move, risk: 0 };
    move = dodge.move;
    const panic = e && retreat && danger && (close || me.hp < 60 || danger > 1);
    const burst = e && e.distance < 7 && (e.weapon === 'shotgun' || e.weapon === 'smg' || facing(e, me) < 0.4);
    const fresh = !this.lastBoost || t - this.lastBoost > 1.4;
    if (ready && (dodge.risk >= Math.min(7, me.hp) || (fresh && (panic || burst)))) {
      const use = this.escape(me, w, e, move, threats, retreat);
      if (use) {
        order.use = use;
        order.heal = false;
        if (use.id === 'blink') order.fire = false;
      }
    }
    if (me.kills > this.kills) {
      order.say = 'Det var kun overfladerust.';
      this.kills = me.kills;
    }
    return { ...order, move };
  },
};
