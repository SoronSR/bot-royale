// Lortesål: en rød og grim sko på hjul. Den drejer rundt, når den ikke har en fjende at sigte på.
// Den bruger radar og dobbeltgænger, hver gang de er klar, og sigter direkte på den nærmeste fjende.
// Rækkefølge: væk fra ringen, flygt og reparer under 40 HP, nærmeste sniper, andre våben, liv, og så hen til den fjende, radaren har fundet.
const LOW = 40; // under det her flygter den og reparerer sig, til den har fuldt liv
const HALF = 50; // så mange HP bruger den et gemt liv ved
// Våbnene fra bedst til dårligst. Resten er lige gode og kommer efter dem
const BEST = ['sniper', 'rocket', 'rifle'];
const rank = (id) => (BEST.includes(id) ? BEST.length - BEST.indexOf(id) : 0);
// Er punktet inden for ringen med luft til kanten?
const inside = (p, ring, air) => distance(p, ring) <= ring.r - Math.min(air, ring.r * 0.3);

export default {
  name: 'Lortesål',
  about: 'En rød og grim sko på hjul',
  color: '#c4161c',

  move: 'wheels',
  abilities: ['radar', 'repair', 'decoy'],

  // z er fremad, så snuden peger den vej, botten vender
  design(kit) {
    const red = '#c4161c';
    const dark = '#7d0d12';
    // Sål og hæl
    kit.box({ size: [0.8, 0.2, 1.8], at: [0, 0.1, 0], round: 0.08, color: dark });
    kit.box({ size: [0.75, 0.25, 0.5], at: [0, 0.3, -0.62], round: 0.05, color: dark });
    // Snude, krop og skaft. De sidder skævt, for skoen er grim
    kit.ball({ r: 0.42, at: [0.04, 0.45, 0.45], stretch: [1, 0.8, 1.05], color: red });
    kit.box({ size: [0.72, 0.6, 1], at: [0, 0.55, -0.2], round: 0.15, color: red });
    kit.cylinder({ r: 0.36, top: 0.44, h: 1.2, at: [-0.03, 1.35, -0.42], turn: [-5, 0, 4], color: red });
    // Pløs og snørebånd
    kit.box({ size: [0.4, 0.8, 0.1], at: [0.06, 1.2, 0.05], turn: [-18, 0, -9], round: 0.04, color: dark });
    kit.tube({ points: [[-0.34, 0.85, 0.12], [0, 0.98, 0.24], [0.34, 0.8, 0.1]], r: 0.04, color: dark });
    kit.tube({ points: [[-0.34, 1.08, 0], [0, 1.12, 0.18], [0.34, 1.16, 0]], r: 0.04, color: dark });
    kit.gun(0.5, 0.9, 0.3);
  },

  drop(map) {
    return { x: 0, z: 0 };
  },

  start(me, map) {
    this.map = map;
    this.items = {}; // ting på jorden, den har set
    this.loot = null; // tingen, den er på vej hen til: id, og hvornår den gik efter den
    this.skip = {}; // ting, den ikke kunne få fat i, og hvornår den må prøve igen
    this.contacts = []; // fjender, radaren har fundet
    this.contactAt = -10; // hvornår radaren fandt dem
    this.radarAnswer = '';
    this.gun = null; // våbnet, den skyder med mod den fjende, den sigter på nu
    this.hurt = false; // under 40 HP og ikke repareret færdig endnu
    this.dangerAt = -10; // hvornår den sidst var i fare
    this.repairUntil = 0; // så længe står den stille og reparerer
    this.side = random(0, 1) < 0.5 ? 1 : -1; // hvilken vej den kører rundt i udkanten
    this.way = 0; // den tilfældige retning, den kører i, når den er gået i stå
    this.turnedAt = -10; // hvornår den sidst valgte en tilfældig retning
  },

  think(me, world) {
    const { zone } = world;
    // Lukker ringen sig nu eller om lidt, gælder den næste ring
    const ring = zone.next && (zone.closing || zone.seconds <= 5) ? zone.next : zone;
    this.remember(me, world);

    const enemy = world.enemies[0]; // den nærmeste, den kan se
    const contact = this.contacts[0]; // den nærmeste fra radaren
    const threat = enemy || contact;
    const out = { aim: me.angle + 2 }; // drejer rundt
    if (enemy) this.shoot(me, enemy, out, true);
    else if (contact && canSee(contact)) this.shoot(me, contact, out, world.time - this.contactAt < 0.5);
    else this.gun = null;

    if (me.hp < LOW) this.hurt = true;
    if (me.hp >= 100) this.hurt = false;

    let goal;
    if (!inside(me, zone, 2) || !inside(me, ring, 2)) {
      goal = goTo(ring);
    } else if (this.hurt) {
      if (this.repair(me, world, out)) return out;
      goal = this.flee(me, zone, ring, threat);
    } else {
      const item = this.findLoot(me, world, zone, ring);
      if (item) {
        goal = goTo(item);
        if (item.distance < 1.8) this.pickUp(me, world, item, out);
      } else if (contact && !enemy && inside(contact, ring, 1)) {
        goal = goTo(contact);
        if (!canSee(contact)) out.aim = { x: me.x + goal.x * 5, z: me.z + goal.z * 5 };
      } else {
        goal = goTo(this.edge(me, ring));
      }
    }
    out.move = this.steer(me, world, goal);

    // Halvt liv: brug det liv, den har gemt. Imens skyder den ikke
    if (me.hp <= HALF && me.medkits > 0) {
      out.heal = true;
      delete out.fire;
      delete out.reload;
      delete out.weapon;
      delete out.take;
    } else {
      this.gadgets(me, world, out);
    }
    return out;
  },

  // Dobbeltgænger og radar, hver gang de er klar
  gadgets(me, world, out) {
    if (me.ready.decoy) out.use = 'decoy';
    else if (me.ready.radar) out.use = 'radar';
  },

  // Husk ting på jorden og fjender fra radaren, også mens den drejer rundt
  remember(me, world) {
    const seen = new Set(world.loot.map((l) => l.id));
    for (const l of world.loot) this.items[l.id] = { id: l.id, what: l.what, x: l.x, z: l.z };
    for (const [id, l] of Object.entries(this.items)) {
      if (!seen.has(l.id) && distance(me, l) < 4 && canSee(l)) delete this.items[id];
    }

    // Radaren viser alle bots, så den springer sig selv over
    if (world.radar && world.radar.length) {
      const answer = JSON.stringify(world.radar);
      if (answer !== this.radarAnswer) {
        this.radarAnswer = answer;
        this.contactAt = world.time;
        this.contacts = world.radar.filter((b) => distance(me, b) > 1.5).map((b) => ({ x: b.x, z: b.z }));
      }
    }
    // Er der ingen på stedet længere, glemmer den det
    this.contacts = this.contacts
      .filter((c) => distance(me, c) > 4 || !canSee(c))
      .sort((a, b) => distance(me, a) - distance(me, b));

    const hot = world.enemies.length || world.hits.length || world.shots.length;
    if (hot) this.dangerAt = world.time;
  },

  // Sigt direkte på fjenden med det bedste våben, der er skud i, og skyd, når løbet peger på den
  shoot(me, target, out, sure) {
    const loaded = me.weapons.filter((w) => w.ammo > 0 || w.reserve !== 0);
    const top = Math.max(...loaded.map((w) => rank(w.id)));
    const usable = loaded.filter((w) => rank(w.id) === top);
    if (!usable.some((w) => w.id === this.gun)) {
      const pick = usable[Math.floor(random(0, usable.length))] || me.weapons[0];
      this.gun = pick ? pick.id : me.weapon;
    }

    out.aim = { x: target.x, z: target.z };
    out.weapon = this.gun;
    if (me.weapon !== this.gun) return;
    if (me.ammo === 0) out.reload = true;
    else {
      // Løbet skal pege inden for fjendens hitbox, som er en halv meter til hver side
      const far = distance(me, target);
      out.fire = sure && far <= WEAPONS[this.gun].range && Math.abs(turnTo(angleTo(target))) * far < 0.4;
    }
  },

  // Nærmeste sniper først, så det bedste andet våben, så det nærmeste liv. Kun ting inden for ringen
  findLoot(me, world, zone, ring) {
    const owns = (id) => me.weapons.some((w) => w.id === id);
    const found = me.weapons.filter((w) => w.id !== 'pistol');
    const full = found.length >= 2;
    const worst = Math.min(...found.map((w) => rank(w.id)));
    const seen = Object.values(this.items)
      .filter((l) => inside(l, zone, 2) && inside(l, ring, 2) && !(this.skip[l.id] > world.time))
      .map((l) => ({ ...l, distance: distance(me, l) }))
      .sort((a, b) => a.distance - b.distance);

    const guns = seen.filter((l) =>
      l.what !== 'medkit' && l.what !== 'ammo' && !owns(l.what) && (!full || rank(l.what) > worst));
    const top = Math.max(...guns.map((l) => rank(l.what)));
    const best = guns.filter((l) => rank(l.what) === top);
    let item = best.find((l) => l.what === 'sniper')
      || best.find((l) => this.loot && l.id === this.loot.id)
      || best[Math.floor(random(0, best.length))];
    if (!item) item = seen.find((l) => l.what === 'medkit');

    // Giv op, hvis den ikke kan få fat i tingen
    if (!item) {
      this.loot = null;
    } else if (!this.loot || this.loot.id !== item.id) {
      this.loot = { id: item.id, since: world.time, near: null };
    } else {
      if (item.distance >= 1.8) this.loot.near = null;
      else if (this.loot.near === null) this.loot.near = world.time;
      const stuck = this.loot.near !== null && world.time - this.loot.near > 1.5;
      if (stuck || world.time - this.loot.since > 12) {
        this.skip[item.id] = world.time + 10;
        this.loot = null;
        return null;
      }
    }
    return item || null;
  },

  // Er begge pladser fulde, tager den først det våben i hånden, der skal byttes væk.
  // Det er altid det dårligste, og kun hvis det nye er bedre
  pickUp(me, world, item, out) {
    const found = me.weapons.filter((w) => w.id !== 'pistol');
    if (found.length < 2) {
      out.take = true;
      return;
    }

    // Ligger der et andet våben tættere på, lader den være, så den ikke bytter forkert
    const nearest = world.loot.reduce((a, b) => (b.distance < a.distance ? b : a), item);
    if (nearest.id !== item.id && nearest.what !== 'medkit' && nearest.what !== 'ammo') return;
    if (item.what !== 'medkit') {
      const old = found.reduce((a, b) => (rank(b.id) < rank(a.id) ? b : a));
      if (rank(old.id) >= rank(item.what)) return;
      out.weapon = old.id;
      out.fire = false;
      out.reload = false;
      if (me.weapon !== old.id) return;
      delete out.weapon;
    }
    out.take = true;
  },

  // Er der ingen fare, står den stille og reparerer. Giver true, så længe den gør det
  repair(me, world, out) {
    const safe = world.time - this.dangerAt > 1;
    const usesMedkit = me.hp <= HALF && me.medkits > 0;
    if (!safe || usesMedkit) {
      this.repairUntil = 0;
      return false;
    }
    if (world.time < this.repairUntil) {
      out.move = { x: 0, z: 0 };
      return true;
    }
    // Den skal kunne nå at køre videre, før den har stået samme sted i 8 sekunder
    if (!me.ready.repair || me.still > 3.5) return false;
    out.move = { x: 0, z: 0 };
    if (Math.hypot(me.vx, me.vz) < 0.3) {
      out.use = 'repair';
      this.repairUntil = world.time + 3;
    }
    return true;
  },

  // Om bag den nærmeste væg, set fra fjenden. Er der ingen væg eller fjende, kører den videre i udkanten
  flee(me, zone, ring, threat) {
    if (!threat) return goTo(this.edge(me, ring));
    const spot = this.hideFrom(me, zone, ring, threat);
    if (!spot) return away(threat);
    return distance(me, spot) > 1.5 ? goTo(spot) : { x: 0, z: 0 };
  },

  // Det nærmeste sted bag en væg, set fra fjenden. Lave kasser tæller ikke, for dem kan man skyde over
  hideFrom(me, zone, ring, threat) {
    let best = null;
    for (const wall of this.map.walls) {
      // Den af væggens fire sider, der vender mest væk fra fjenden
      const sides = [
        { nx: 1, nz: 0, out: wall.w / 2 },
        { nx: -1, nz: 0, out: wall.w / 2 },
        { nx: 0, nz: 1, out: wall.d / 2 },
        { nx: 0, nz: -1, out: wall.d / 2 },
      ];
      const facing = (s) => s.nx * (wall.x - threat.x) + s.nz * (wall.z - threat.z);
      const back = sides.reduce((a, b) => (facing(b) > facing(a) ? b : a));
      const spot = { x: wall.x + back.nx * (back.out + 1.2), z: wall.z + back.nz * (back.out + 1.2) };
      if (Math.hypot(spot.x, spot.z) > this.map.size - 1) continue;
      if (!inside(spot, zone, 3) || !inside(spot, ring, 3)) continue;
      if (!best || distance(me, spot) < distance(me, best)) best = spot;
    }
    return best;
  },

  // Næste punkt på vej rundt i udkanten med luft til ringen. Er ringen mindre end banen, følger den ringen
  edge(me, ring) {
    const { x, z, r } = ring;
    const angle = Math.atan2(me.z - z, me.x - x) + this.side * Math.min(1, 6 / Math.max(r, 1));
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    // Så langt er der fra ringens midte og ud til væggen i den retning
    const along = x * dx + z * dz;
    const wall = -along + Math.sqrt(Math.max(0, along * along - x * x - z * z + this.map.size * this.map.size));
    const reach = Math.max(0, Math.min(r - 4, wall - 2));
    return { x: x + dx * reach, z: z + dz * reach };
  },

  // Er den gået i stå, kører den i en tilfældig retning i et sekund. Ellers kører den mod målet
  steer(me, world, goal) {
    if (world.time - this.turnedAt >= 1 && (me.blocked || me.still > 3)) {
      this.way = random(-Math.PI, Math.PI);
      this.side = random(0, 1) < 0.5 ? 1 : -1;
      this.turnedAt = world.time;
    }
    if (world.time - this.turnedAt < 1) return { x: Math.cos(this.way), z: Math.sin(this.way) };
    return goal;
  },
};
