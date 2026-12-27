// Lortesål: en rød og grim sko, der hopper. Den drejer rundt hele tiden, når den ikke ser en fjende.
// Vigtigst er at skyde på den nærmeste fjende, så at finde våben (sniper først) og så at finde liv.
// Den gemmer det liv, den samler op, og bruger det, når den er nede på halvt liv.
// Ellers gemmer den sig bag en blokade for den fjende, den ser, eller holder sig i udkanten og følger cirklen.
export default {
  name: 'Lortesål',
  about: 'En rød og grim sko, der hopper',
  color: '#c4161c',

  move: 'hopper',
  abilities: ['blink'],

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
    this.loot = null; // tingen på jorden, den er på vej hen til: id, og hvornår den gik efter den
    this.skip = {}; // ting, den ikke kunne få fat i, og hvornår den må prøve igen
    this.gun = null; // våbnet, den skyder med mod den fjende, den ser nu
    this.lastAmmo = null;
    this.fleeing = false;
    this.side = random(0, 1) < 0.5 ? 1 : -1; // hvilken vej den går rundt i udkanten
    this.way = 0; // den tilfældige retning, den går i, når den er gået i stå
    this.turnedAt = -10; // hvornår den sidst valgte en tilfældig retning
  },

  think(me, world) {
    // Skoen hopper og drejer rundt hele tiden
    const out = { jump: me.onGround, aim: me.angle + 2 };
    const enemy = world.enemies[0]; // den nærmeste

    if (enemy) {
      this.shoot(me, enemy, out);
    } else {
      this.gun = null;
      this.lastAmmo = null;
      this.fleeing = false;
    }

    const item = this.findLoot(me, world);
    let goal;
    if (item) {
      goal = goTo(item);
      if (item.distance < 1.8) this.pickUp(me, item, out);
    } else if (this.fleeing) {
      const spot = this.hideFrom(me, world, enemy);
      goal = spot ? goTo(spot) : away(enemy);
      if (me.ready.blink) {
        const far = spot ? Math.min(9, distance(me, spot)) : 9;
        out.use = { id: 'blink', x: me.x + goal.x * far, z: me.z + goal.z * far };
      }
    } else {
      goal = goTo(this.edge(me, world));
    }
    out.move = this.steer(me, world, goal);

    // Halvt liv: brug det liv, den har gemt. Imens skyder den ikke
    if (me.hp <= 50 && me.medkits > 0) {
      out.heal = true;
      delete out.fire;
      delete out.reload;
      delete out.weapon;
      delete out.take;
      delete out.use;
    }
    return out;
  },

  // Sigt efter fjenden, og skyd. Når det første skud er gået af, flygter den, mens den skyder videre
  shoot(me, enemy, out) {
    const usable = me.weapons.filter((w) => w.ammo > 0 || w.reserve !== 0);
    if (!usable.some((w) => w.id === this.gun)) {
      const pick = usable[Math.floor(random(0, usable.length))] || me.weapons[0];
      this.gun = pick ? pick.id : me.weapon;
      this.lastAmmo = null;
    }

    out.aim = { x: enemy.x, z: enemy.z };
    out.weapon = this.gun;
    if (me.weapon !== this.gun) return;
    if (this.lastAmmo !== null && me.ammo < this.lastAmmo) this.fleeing = true;
    this.lastAmmo = me.ammo;
    if (me.ammo === 0) out.reload = true;
    else out.fire = Math.abs(turnTo(angleTo(enemy))) < 0.1;
  },

  // Sniper først, så et tilfældigt andet våben, så det nærmeste liv. Kun ting inden for cirklen
  findLoot(me, world) {
    const owns = (id) => me.weapons.some((w) => w.id === id);
    const full = me.weapons.filter((w) => w.id !== 'pistol').length >= 2;
    const seen = world.loot.filter((l) =>
      distance(l, world.zone) < world.zone.r && !(this.skip[l.id] > world.time));

    let item = seen.find((l) => l.what === 'sniper' && !owns('sniper'));
    if (!item && !full) {
      const guns = seen.filter((l) => l.what !== 'medkit' && l.what !== 'ammo' && !owns(l.what));
      item = guns.find((l) => this.loot && l.id === this.loot.id)
        || guns[Math.floor(random(0, guns.length))];
    }
    if (!item) item = seen.filter((l) => l.what === 'medkit').sort((a, b) => a.distance - b.distance)[0];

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

  // Har den allerede to våben, bytter den et af dem ud med sniperen
  pickUp(me, item, out) {
    const found = me.weapons.filter((w) => w.id !== 'pistol');
    if (item.what === 'sniper' && found.length >= 2 && me.weapon === 'pistol') {
      out.weapon = found[0].id;
      out.fire = false;
      return;
    }
    if (item.what === 'sniper') delete out.weapon;
    out.take = true;
  },

  // Det nærmeste sted bag en væg, set fra fjenden. Lave kasser tæller ikke, for dem kan man skyde over
  hideFrom(me, world, enemy) {
    let best = null;
    for (const wall of this.map.walls) {
      // Den af væggens fire sider, der vender mest væk fra fjenden
      const sides = [
        { nx: 1, nz: 0, out: wall.w / 2 },
        { nx: -1, nz: 0, out: wall.w / 2 },
        { nx: 0, nz: 1, out: wall.d / 2 },
        { nx: 0, nz: -1, out: wall.d / 2 },
      ];
      const facing = (s) => s.nx * (wall.x - enemy.x) + s.nz * (wall.z - enemy.z);
      const back = sides.reduce((a, b) => (facing(b) > facing(a) ? b : a));
      const spot = { x: wall.x + back.nx * (back.out + 1.2), z: wall.z + back.nz * (back.out + 1.2) };
      if (Math.hypot(spot.x, spot.z) > this.map.size - 1) continue;
      if (distance(spot, world.zone) > world.zone.r - 1) continue;
      if (!best || distance(me, spot) < distance(me, best)) best = spot;
    }
    return best;
  },

  // Næste punkt på vej rundt i udkanten. Når cirklen er mindre end banen, er udkanten cirklens kant
  edge(me, world) {
    const { x, z, r } = world.zone;
    const angle = Math.atan2(me.z - z, me.x - x) + this.side * Math.min(1, 6 / Math.max(r, 1));
    const dx = Math.cos(angle);
    const dz = Math.sin(angle);
    // Så langt er der fra cirklens midte og ud til væggen i den retning
    const along = x * dx + z * dz;
    const wall = -along + Math.sqrt(Math.max(0, along * along - x * x - z * z + this.map.size * this.map.size));
    const reach = Math.max(0, Math.min(r, wall) - 2);
    return { x: x + dx * reach, z: z + dz * reach };
  },

  // Er den gået i stå, går den i en tilfældig retning i et sekund. Ellers går den mod målet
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
