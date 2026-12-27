// Vampyren: samler medkits, springer uden om skud, slår igen og søger dækning for at heale.
// Den healer kun på spillets to lovlige måder: medkits, den har fundet, og evnen repair.

// Hvor godt et våben er på en afstand. Højere er bedre
const POWER = {
  pistol: (d) => (d < 30 ? 30 : 5),
  smg: (d) => (d < 9 ? 72 : d < 18 ? 50 : d < 28 ? 25 : 0),
  shotgun: (d) => (d < 5 ? 85 : d < 9 ? 55 : d < 13 ? 25 : 0),
  rifle: (d) => (d < 30 ? 75 : d < 46 ? 50 : 0),
  sniper: (d) => (d < 8 ? 25 : d < 70 ? 45 : 0),
  rocket: (d) => (d < 6 ? 0 : d < 22 ? 46 : d < 38 ? 20 : 0),
};
// Den afstand, Vampyren helst vil kæmpe på med hvert våben
const RANGE = { pistol: 12, smg: 7, shotgun: 4, rifle: 17, sniper: 26, rocket: 13 };
// Hvor gerne den vil have hvert våben
const WANT = { rifle: 10, smg: 8, shotgun: 6, sniper: 5, rocket: 4 };

// Hvor meget den går efter svage fjender, og efter fjender, der har travlt med en anden
const WEAK = 0.12,
  BUSY = 3;
// To, der slås, holder den afstand til, indtil en af dem er nede på så mange HP. Så går den efter den svage
const RIPE = 45;

// Rammer linjen fra a til b en væg?
function crosses(a, b, w, grow = 0) {
  let from = 0,
    to = 1;
  for (const [p, q, mid, size] of [
    [a.x, b.x, w.x, w.w],
    [a.z, b.z, w.z, w.d],
  ]) {
    const low = mid - size / 2 - grow,
      high = mid + size / 2 + grow,
      d = q - p;
    if (Math.abs(d) < 1e-6) {
      if (p < low || p > high) return false;
      continue;
    }
    const t1 = (low - p) / d,
      t2 = (high - p) / d;
    from = Math.max(from, Math.min(t1, t2));
    to = Math.min(to, Math.max(t1, t2));
    if (from > to) return false;
  }
  return true;
}
const add = (a, b, k = 1) => ({ x: a.x + b.x * k, z: a.z + b.z * k });
// Peger a mod b?
const faces = (a, b) => Math.abs(turnTo(angleTo(b, a), a.angle)) < 0.35;
const unit = (v) => {
  const l = Math.hypot(v.x, v.z);
  return l > 1 ? { x: v.x / l, z: v.z / l } : v;
};

export default {
  name: 'Vampyren',
  about: 'Slår igen, forsvinder i mørket og kommer tilbage med mere liv',
  color: '#c1121f',
  move: 'hopper',
  abilities: ['repair', 'dash', 'decoy'],

  design(kit) {
    const black = '#17131f',
      suit = '#2a2335',
      red = '#c1121f',
      skin = '#dcd6e8',
      eye = '#ff1e2d',
      gold = '#e0b13c';

    // ben, der går
    for (const s of [-1, 1]) {
      const leg = kit.group({ at: [0.15 * s, 0.76, 0], swing: { axis: 'x', deg: 28 * s, speed: 2, when: 'walk' } });
      kit.capsule({ in: leg, r: 0.105, h: 0.46, at: [0, -0.34, 0], color: suit });
      kit.box({ in: leg, size: [0.2, 0.13, 0.36], round: 0.05, at: [0, -0.69, 0.06], color: black, rough: 0.2 });
    }

    // krop med rød vest, guldknapper og sløjfe
    kit.lathe({ points: [[0.01, 0.68], [0.25, 0.7], [0.24, 0.9], [0.31, 1.22], [0.24, 1.37], [0.08, 1.42]], stretch: [1, 1, 0.75], color: suit });
    kit.plate({ points: [[-0.15, 1.34], [0.15, 1.34], [0.13, 0.9], [0, 0.78], [-0.13, 0.9]], thick: 0.06, at: [0, 0, 0.215], color: red, rough: 0.35 });
    for (const y of [0.95, 1.07, 1.19]) kit.ball({ r: 0.024, at: [0, y, 0.26], color: gold, metal: 1, rough: 0.2 });
    for (const s of [-1, 1]) kit.cone({ r: 0.07, h: 0.13, sides: 4, at: [0.07 * s, 1.35, 0.25], turn: [0, 0, 90 * s], color: black });
    kit.crystal({ r: 0.05, faces: 8, at: [0, 1.35, 0.28], color: eye, glow: 0.7 });

    // arme
    for (const s of [-1, 1]) {
      kit.ball({ r: 0.13, at: [0.34 * s, 1.27, 0], color: suit });
      kit.capsule({ r: 0.085, h: 0.32, at: [0.42 * s, 1.08, 0.08], turn: [-25, 0, 14 * s], color: suit });
      kit.capsule({ r: 0.07, h: 0.2, at: [0.46 * s, 0.94, 0.24], turn: [75, 0, 0], color: suit });
      kit.ball({ r: 0.08, at: [0.46 * s, 0.95, 0.4], color: skin });
    }

    // kappe med flagermuseflige: sort udenpå, rød indeni
    const cape = kit.group({ at: [0, 1.38, -0.2], turn: [9, 0, 0], swing: { axis: 'x', deg: 5, speed: 0.7 } });
    const wing = [[-0.24, 0], [0.24, 0], [0.6, -0.42], [0.9, -1.12], [0.62, -0.98], [0.42, -1.24], [0.21, -1.02], [0, -1.28], [-0.21, -1.02], [-0.42, -1.24], [-0.62, -0.98], [-0.9, -1.12], [-0.6, -0.42]];
    kit.plate({ in: cape, points: wing, thick: 0.04, at: [0, 0, -0.04], color: black, rough: 0.7 });
    kit.plate({ in: cape, points: wing.map(([x, y]) => [x * 0.94, y * 0.95]), thick: 0.03, at: [0, -0.02, 0], color: red, rough: 0.5 });

    // høj krave
    for (const s of [-1, 1]) {
      const collar = [[0.04 * s, 0], [0.3 * s, 0.02], [0.44 * s, 0.4], [0.2 * s, 0.2]];
      kit.plate({ points: collar, thick: 0.05, at: [0, 1.35, -0.17], turn: [0, -18 * s, 0], color: black });
      kit.plate({ points: collar.map(([x, y]) => [x * 0.9, y * 0.88]), thick: 0.03, at: [0, 1.36, -0.13], turn: [0, -18 * s, 0], color: red });
    }

    // hoved med hår, spidse ører, røde øjne og hugtænder
    const head = kit.group({ at: [0, 1.64, 0.02] });
    kit.ball({ in: head, r: 0.225, stretch: [0.92, 1.12, 0.95], color: skin, rough: 0.5 });
    kit.ball({ in: head, r: 0.235, at: [0, 0.075, -0.045], stretch: [0.95, 1.02, 0.95], color: black, rough: 0.2 });
    kit.cone({ in: head, r: 0.075, h: 0.17, sides: 3, at: [0, 0.14, 0.165], turn: [155, 0, 0], color: black, rough: 0.2 });
    for (const s of [-1, 1]) {
      kit.cone({ in: head, r: 0.05, h: 0.2, sides: 8, at: [0.225 * s, 0.03, 0], turn: [0, 0, -38 * s], color: skin });
      kit.ball({ in: head, r: 0.042, at: [0.085 * s, 0.0, 0.198], stretch: [1.3, 0.7, 0.6], color: eye, glow: 0.9 });
      kit.box({ in: head, size: [0.11, 0.025, 0.04], at: [0.085 * s, 0.052, 0.21], turn: [0, 0, 20 * s], color: black });
      kit.cone({ in: head, r: 0.017, h: 0.075, sides: 8, at: [0.042 * s, -0.145, 0.19], turn: [180, 0, 0], color: '#ffffff', glow: 0.4 });
    }
    kit.box({ in: head, size: [0.13, 0.022, 0.03], at: [0, -0.105, 0.195], color: '#5c0a14' });

    kit.gun(0.46, 0.97, 0.45);
  },

  // Midt mellem midten og kanten: tæt på vægge, men væk fra det værste kaos
  drop() {
    const a = random(0, Math.PI * 2);
    return { x: Math.cos(a) * 24, z: Math.sin(a) * 24 };
  },

  start(me, map) {
    this.walls = map.walls;
    this.size = map.size;
    this.seen = new Map(); // ting på jorden, den kan huske
    this.side = 1;
    this.turnAt = 0;
    this.hitAt = -9;
    this.hitFrom = 0;
    this.threat = null; // det sted, den sidst så en fjende
    this.prey = null;
    this.hide = null;
    this.hideUntil = 0;
    this.mending = 0; // så længe er repair i gang
    this.goal = null;
    this.goalUntil = 0;
  },

  think(me, world) {
    const now = world.time,
      out = { take: true };
    this.now = now;
    this.x = me.x;
    this.z = me.z;
    this.remember(me, world);
    if (world.hits.length) {
      const h = world.hits[world.hits.length - 1];
      this.hitAt = now;
      this.mending = 0;
      this.hitFrom = h.angle;
      if (!world.enemies.length) this.threat = { x: me.x + Math.cos(h.angle) * 15, z: me.z + Math.sin(h.angle) * 15, at: now };
    }

    const foe = this.pick(world.enemies),
      duel = foe && this.duel(me, world);
    if (foe) this.threat = { x: foe.x, z: foe.z, at: now };
    this.arm(me, foe, out);

    const missing = 100 - me.hp,
      canHeal = (me.medkits > 0 && missing >= 40) || (me.ready.repair && missing >= 30),
      quiet = !foe && now - this.hitAt > 0.6 && !world.shots.some((s) => s.distance < 5),
      zone = world.zone,
      edge = zone.r - distance(me, zone),
      storm = !zone.inside || (zone.closing && edge < 4);

    if (duel && !storm) this.lurk(me, world, duel, out, missing);
    else if (foe) this.fight(me, world, foe, out, canHeal);
    else if (storm) this.travel(me, out, zone.next.r > 0.5 ? zone.next : zone);
    else if (now < this.mending && now - this.hitAt > 0.2) this.heal(me, out, missing);
    else if (canHeal && quiet) this.heal(me, out, missing);
    else if (me.healing && now - this.hitAt > 0.3) this.heal(me, out, missing);
    else if (this.hide && now < this.hideUntil && distance(this.hide) > 0.8) {
      out.move = goTo(this.hide);
      if (this.threat) out.aim = this.threat;
    } else this.roam(me, world, out);

    // I den sidste storm er der ingen vej ud. Så er det bedste at stå stille og reparere
    if (!foe && !zone.inside && zone.r < 2 && (me.ready.repair || this.mending > now)) {
      if (me.ready.repair) {
        out.use = 'repair';
        this.mending = now + 3.1;
      }
      out.move = { x: 0, z: 0 };
    }
    return out;
  },

  // Husk ting på jorden, og glem dem, når de er væk
  remember(me, world) {
    const here = new Set(world.loot.map((l) => l.id));
    for (const l of world.loot) this.seen.set(l.id, l);
    for (const [id, l] of this.seen) if (!here.has(id) && distance(l) < 4 && canSee(l)) this.seen.delete(id);
  },

  // Er to fjender i gang med hinanden uden at have set Vampyren? Så giv dem begge tilbage
  duel(me, world) {
    const now = world.time,
      E = world.enemies;
    if (now - this.hitAt < 2 || E[0].distance < 9) return null;
    for (const a of E)
      for (const b of E)
        if (a.id < b.id && distance(a, b) < 25 && faces(a, b) && faces(b, a)) {
          if (E.some((e) => e !== a && e !== b && faces(e, me))) return null;
          if (Math.min(a.hp, b.hp) <= RIPE) return null; // nu er en af dem svag nok
          if (now - (this.duelSeen ?? -99) > 3) this.duelFrom = now;
          this.duelSeen = now;
          return now - this.duelFrom < 7 ? [a, b] : null;
        }
    return null;
  },

  // Hold afstand, mens de slås, og skyd på den svageste. Mangler den selv liv, så heal imens
  lurk(me, world, [a, b], out, missing) {
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 },
      d = distance(mid),
      mine = me.weapons.find((w) => w.id === me.weapon);
    const weak = a.hp < b.hp ? a : b;
    out.aim = lead(weak);
    out.fire = weak.distance < WEAPONS[me.weapon].range && Math.abs(turnTo(angleTo(out.aim))) < Math.max(0.05, Math.atan2(0.42, weak.distance));
    out.say = 'Slås I bare';
    if ((me.medkits > 0 && missing >= 40) || (me.ready.repair && missing >= 30) || world.time < this.mending) {
      this.heal(me, out, missing);
      out.aim = mid;
      out.fire = false;
      return;
    }
    if (!mine.ammo && mine.reserve > 0) out.reload = true;
    out.move = d > 20 ? goTo(mid) : d < 14 ? away(mid) : around(mid, this.side);
    if (me.blocked) this.side = -this.side;
  },

  // Vælg den fjende, der er tæt på, svag og har travlt, men skift ikke hele tiden
  pick(enemies) {
    let best = null,
      low = Infinity;
    for (const e of enemies) {
      const busy = enemies.some((o) => o.id !== e.id && faces(e, o)) && !faces(e, { x: this.x, z: this.z }),
        s = e.distance + e.hp * WEAK - (busy ? BUSY : 0) - (e.id === this.prey ? 4 : 0);
      if (s < low) {
        low = s;
        best = e;
      }
    }
    this.prey = best ? best.id : null;
    return best;
  },

  // Vælg våben efter afstand, og lad, når der er ro
  arm(me, foe, out) {
    const d = foe ? foe.distance : 18,
      worth = (w) => {
        if (w.ammo + w.reserve <= 0) return -1;
        return POWER[w.id](d) * (w.ammo > 0 ? 1 : foe ? 0.3 : 0.9) + (w.id === me.weapon ? 12 : 0);
      };
    let best = null;
    for (const w of me.weapons) if (!best || worth(w) > worth(best)) best = w;
    if (best && best.id !== me.weapon) out.weapon = best.id;
    const mine = me.weapons.find((w) => w.id === me.weapon);
    if (!foe && mine && mine.ammo < WEAPONS[me.weapon].mag * 0.7 && mine.reserve > 0) out.reload = true;
  },

  fight(me, world, foe, out, canHeal) {
    const now = world.time,
      target = lead(foe),
      off = Math.abs(turnTo(angleTo(target))),
      d = foe.distance;
    out.aim = target;
    // Den når at dreje det sidste stykke, før skuddet går af. Derfor de ekstra 0.18
    out.fire = d < WEAPONS[me.weapon].range && off < Math.max(0.05, Math.atan2(0.42, d)) + 0.18 && !(me.weapon === 'rocket' && d < 5);

    // Skift side en gang imellem, så den er svær at ramme
    if (now > this.turnAt || me.blocked) {
      this.side = me.blocked ? -this.side : random() < 0.5 ? 1 : -1;
      this.turnAt = now + random(0.2, 0.6);
    }

    // Tilbage i mørket, når den er ved at tabe og har noget at heale med
    const losing = canHeal && me.hp < 50 && foe.hp > me.hp - 12;
    if (losing) {
      if (!this.hide || now > this.hideUntil) {
        this.hide = this.cover(me, foe, world.zone);
        this.hideUntil = now + 3;
      }
      if (this.hide) {
        out.move = goTo(this.hide);
        if (me.ready.decoy) out.use = { id: 'decoy', ...add(me, around(foe, this.side), 5) };
        else if (me.ready.dash && distance(this.hide) > 3) out.use = { id: 'dash', ...add(me, out.move, 7) };
        return;
      }
    }

    // Hold den afstand, våbnet er bedst på, og gå sidelæns imens
    const want = RANGE[me.weapon],
      push = foe.hp < 30 && me.hp > 40 ? 1 : Math.max(-1, Math.min(1, (d - want) / 4)),
      inward = toward(foe),
      step = add({ x: inward.x * push, z: inward.z * push }, around(foe, this.side), 0.9),
      zone = world.zone;
    if (distance(add(me, step, 3), zone) > zone.r - 1.5) {
      const l = distance(me, zone) || 1;
      step.x += ((zone.x - me.x) / l) * 1.6;
      step.z += ((zone.z - me.z) / l) * 1.6;
    }
    out.move = unit(step);
    const slip = this.slip(me, world.shots);
    if (slip) out.move = unit(add(slip, out.move, 0.25));
    out.jump = me.onGround; // den er hurtigst i luften

    // Spurt væk fra raketter, eller hen til en svag fjende
    const rocket = world.shots.find((s) => s.rocket && s.distance < 9);
    if (me.ready.dash) {
      if (rocket) out.use = { id: 'dash', ...add(me, around(rocket, this.side), 7) };
      else if (foe.hp < 35 && me.hp > foe.hp && d > want + 5 && d < 18) out.use = { id: 'dash', x: foe.x, z: foe.z };
    }
    if (!out.use && me.ready.decoy && now - this.hitAt < 0.5 && me.hp < 75) out.use = { id: 'decoy', ...add(me, around(foe, -this.side), 5) };
  },

  // Er et skud på vej til at ramme? Så giv den korteste vej ud af skudlinjen
  slip(me, shots) {
    let best = null,
      soon = 0.6;
    for (const s of shots) {
      const vx = s.vx - me.vx,
        vz = s.vz - me.vz,
        rx = me.x - s.x,
        rz = me.z - s.z,
        t = (rx * vx + rz * vz) / (vx * vx + vz * vz || 1);
      if (t < 0 || t > soon) continue;
      const mx = rx - vx * t,
        mz = rz - vz * t,
        m = Math.hypot(mx, mz);
      if (m > 0.8) continue;
      soon = t;
      best = m > 0.05 ? { x: mx / m, z: mz / m } : around(s, this.side);
    }
    return best;
  },

  // Find et sted i nærheden, hvor en væg står mellem den og fjenden
  cover(me, foe, zone) {
    let best = null,
      low = Infinity;
    for (const w of this.walls) {
      if (distance(w) > 22) continue;
      const a = angleTo(w, foe);
      for (const turn of [-0.25, 0, 0.25]) {
        const far = Math.hypot(w.w, w.d) / 2 + 1.1,
          p = { x: w.x + Math.cos(a + turn) * far, z: w.z + Math.sin(a + turn) * far };
        if (Math.hypot(p.x, p.z) > this.size - 1.5 || distance(p, zone) > zone.r - 1.5) continue;
        if (!this.walls.some((q) => crosses(foe, p, q))) continue;
        if (this.walls.some((q) => crosses(p, p, q, 0.6))) continue;
        const s = distance(p) - distance(p, foe) * 0.4;
        if (s < low) {
          low = s;
          best = p;
        }
      }
    }
    return best;
  },

  // Stå stille, og brug medkit og repair. Bliver den ramt, stopper spillet healingen
  heal(me, out, missing) {
    out.move = { x: 0, z: 0 };
    out.reload = false;
    if (this.threat) out.aim = this.threat;
    if (me.medkits > 0 && (missing >= 40 || me.healing)) out.heal = true;
    if (me.ready.repair && missing >= (out.heal ? 65 : 30)) {
      out.use = 'repair';
      this.mending = this.now + 3.1;
    }
  },

  travel(me, out, p) {
    out.move = goTo(p);
    out.aim = add(me, out.move, 10);
    if (me.ready.dash && distance(p) > 14) out.use = { id: 'dash', ...add(me, out.move, 7) };
  },

  // Ingen fjender: hent medkits og våben, eller gå på jagt
  roam(me, world, out) {
    const now = world.time,
      zone = world.zone,
      inside = (p) => distance(p, zone.next) < Math.max(zone.next.r - 1, 2) || (!zone.closing && zone.seconds > 9 && distance(p, zone) < zone.r - 2);
    let best = null,
      top = 0;
    for (const l of this.seen.values()) {
      const v = this.value(me, l);
      if (v <= 0 || !inside(l)) continue;
      const s = v / (distance(l) + 4);
      if (s > top) {
        top = s;
        best = l;
      }
    }
    if (best) {
      out.move = goTo(best);
      out.aim = add(me, out.move, 10);
      return;
    }

    // Blev den lige ramt, så vend den siden til skytten, og find vedkommende
    if (this.threat && now - this.threat.at < 5 && me.hp > 45 && inside(this.threat) && distance(this.threat) > 2) {
      out.move = goTo(this.threat);
      out.aim = this.threat;
      return;
    }

    // Ellers gå rundt inden for den næste ring, og kig til begge sider
    if (!this.goal || now > this.goalUntil || distance(this.goal) < 2 || !inside(this.goal)) {
      const a = random(0, Math.PI * 2),
        r = Math.sqrt(random()) * Math.max(0, Math.min(zone.next.r, 30) - 1.5);
      this.goal = { x: zone.next.x + Math.cos(a) * r, z: zone.next.z + Math.sin(a) * r };
      this.goalUntil = now + 7;
    }
    out.move = goTo(this.goal);
    const shot = world.sounds.find((s) => s.distance < 25);
    if (shot) {
      this.listen = shot.angle;
      this.listenUntil = now + 0.8;
    }
    out.aim = now < (this.listenUntil || 0) ? this.listen : Math.atan2(out.move.z, out.move.x) + Math.sin(now * 1.8) * 1.2;
  },

  // Hvor meget den vil have en ting
  value(me, l) {
    if (l.what === 'medkit') return me.medkits < 3 ? 12 - me.medkits * 2 : 0;
    if (l.what === 'ammo') return me.weapons.some((w) => w.id !== 'pistol' && w.reserve < WEAPONS[w.id].mag) ? 5 : 0;
    const own = me.weapons.find((w) => w.id === l.what);
    if (own) return own.reserve < WEAPONS[l.what].mag ? 4 : 0;
    return me.weapons.length < 3 ? WANT[l.what] : 0;
  },
};
