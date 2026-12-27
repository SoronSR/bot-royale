// Samlet skade for ét skud. Bruges til at finde det kraftigste våben
const power = (id) => WEAPONS[id].damage * WEAPONS[id].pellets;
const within = (p, ring, air) => distance(p, ring) <= ring.r - Math.min(air, ring.r * 0.4);
const unit = (x, z) => {
  const n = Math.hypot(x, z) || 1;
  return { x: x / n, z: z / n };
};

export default {
  name: 'Lortesål',
  about: '',
  color: '#9fb4bd',

  move: 'walker',
  abilities: ['radar', 'dash', 'repair'],

  design(kit) {
    kit.box({ size: [0.9, 1.6, 0.7], at: [0, 0.8, 0] });
  },

  drop(map) {
    return { x: 0, z: 0 };
  },

  start(me, map) {
    this.map = map;
    this.found = new Map(); // ting på jorden, den har set
    this.ignore = new Map(); // ting, den ikke kunne nå, og hvornår den må prøve igen
    this.chase = null; // tingen, den er på vej hen til
    this.scan = { text: '', time: -99, bots: [] }; // det seneste svar fra radaren
    this.post = null; // punktet i udkanten, den er på vej hen til
    this.heading = null;
    this.alarm = -99; // hvornår der sidst var fare
    this.fixing = 0; // reparerer indtil da
    this.escape = 0; // går videre til et nyt sted indtil da
  },

  think(me, world) {
    this.observe(me, world);
    const act = {};
    const enemy = world.enemies[0];
    const zone = world.zone;
    // Er ringen ved at lukke, skal den også være inden for den næste
    const rings = zone.next && (zone.closing || zone.seconds <= 8) ? [zone, zone.next] : [zone];
    const last = rings[rings.length - 1];
    const safe = (p, air) => rings.every((r) => within(p, r, air));

    // Spurt væk, hvis et skud er ved at ramme, eller hvis et skud er tæt på,
    // mens en fjende er tæt på, og den ikke selv kan skyde
    const cornered = enemy && enemy.distance < 10 && !me.canFire;
    const shot = this.incoming(me, world.shots, cornered);
    if (shot && me.ready.dash) {
      const spot = this.dodge(me, shot, enemy, safe);
      act.use = { id: 'dash', x: spot.x, z: spot.z };
      act.move = unit(spot.x - me.x, spot.z - me.z);
      this.fixing = 0;
      this.post = null;
    }

    if (enemy) this.fight(me, enemy, act);

    // Gemt liv under 30 HP. Imens skyder den ikke
    if (me.hp < 30 && me.medkits > 0) {
      act.heal = true;
      delete act.fire;
      delete act.reload;
      delete act.weapon;
    }

    // Ind i ringen går forud for alt andet end at undvige
    if (!safe(me, 2)) {
      this.fixing = 0;
      act.move ??= goTo(last);
    }

    if (!act.move && !act.heal && this.canRepair(me, world, safe)) {
      if (world.time >= this.fixing) {
        if (Math.hypot(me.vx, me.vz) < 0.3) {
          act.use = 'repair';
          this.fixing = world.time + ABILITIES.repair.time;
        }
      }
      act.move = { x: 0, z: 0 };
    } else if (!act.use && me.ready.radar) {
      act.use = 'radar';
    }

    // Har den været for længe samme sted, slipper den alt og går videre
    if (world.time >= this.escape && me.still > 5.5 && zone.r > RULES.camp.ring) {
      if (this.chase) this.ignore.set(this.chase.id, world.time + 12);
      this.chase = null;
      this.post = null;
      this.escape = world.time + 2;
    }

    if (!act.move && !enemy && world.time >= this.escape) {
      const item = this.pickTarget(me, world, safe);
      if (item) {
        act.move = goTo(item);
        this.grab(me, world, item, act);
      }
    }
    act.move ??= goTo(this.outskirts(me, world, last, safe));

    if (!enemy) {
      // Vend mod den nærmeste fjende fra radaren, hvis der er frit udsyn. Kig ellers fremad
      const contact = this.scan.bots.find((b) => canSee(b) && distance(me, b) < RULES.view);
      const going = Math.hypot(act.move.x, act.move.z) > 0.1;
      if (contact) act.aim = contact;
      else if (going) act.aim = { x: me.x + act.move.x * 6, z: me.z + act.move.z * 6 };
      if (me.ammo === 0 && !act.heal && !act.weapon) act.reload = true;
    }
    return act;
  },

  observe(me, world) {
    const now = new Set();
    for (const l of world.loot) {
      now.add(l.id);
      this.found.set(l.id, { id: l.id, what: l.what, x: l.x, z: l.z });
    }
    for (const l of this.found.values()) {
      if (!now.has(l.id) && distance(me, l) < RULES.near - 1 && canSee(l)) this.found.delete(l.id);
    }

    if (world.radar?.length) {
      const text = JSON.stringify(world.radar);
      if (text !== this.scan.text) {
        // Radaren viser alle bots, så den springer sig selv over
        const bots = world.radar.filter((b) => distance(me, b) > 1.5).map((b) => ({ x: b.x, z: b.z }));
        this.scan = { text, time: world.time, bots };
      }
    }
    // Glem en plads, når den selv kan se, at der ikke er nogen
    this.scan.bots = this.scan.bots
      .filter((b) => distance(me, b) > RULES.near - 1 || !canSee(b))
      .sort((a, b) => distance(me, a) - distance(me, b));

    if (world.enemies.length || world.shots.length || world.hits.length) this.alarm = world.time;
  },

  // Det skud, der rammer først. Er den trængt, tæller alle skud, der er tæt på og på vej hen mod den
  incoming(me, shots, cornered) {
    let first = null;
    let soonest = 0.7;
    for (const s of shots) {
      const dx = me.x - s.x;
      const dz = me.z - s.z;
      const vx = s.vx - me.vx;
      const vz = s.vz - me.vz;
      const speed = Math.hypot(vx, vz);
      if (!speed) continue;
      const time = (dx * vx + dz * vz) / (speed * speed);
      if (time < 0 || time > soonest) continue;
      const miss = Math.abs(dx * vz - dz * vx) / speed;
      const reach = s.rocket ? WEAPONS.rocket.blast : RULES.radius + 0.4;
      if (miss > reach && !(cornered && miss < 3)) continue;
      soonest = time;
      first = s;
    }
    return first;
  },

  // Er der en væg mellem a og b?
  walled(a, b) {
    return this.map.walls.some((w) => {
      let from = 0;
      let to = 1;
      for (const [axis, size] of [['x', w.w / 2], ['z', w.d / 2]]) {
        const step = b[axis] - a[axis];
        const gap = w[axis] - a[axis];
        if (Math.abs(step) < 1e-6) {
          if (Math.abs(gap) > size) return false;
          continue;
        }
        const one = (gap - size) / step;
        const two = (gap + size) / step;
        from = Math.max(from, Math.min(one, two));
        to = Math.min(to, Math.max(one, two));
      }
      return from <= to;
    });
  },

  // Det bedste sted at spurte hen: i dækning, hvis det kan lade sig gøre, og langt fra skuddets bane
  dodge(me, shot, enemy, safe) {
    const length = ABILITIES.dash.speed * ABILITIES.dash.time;
    const line = unit(shot.vx, shot.vz);
    let best = null;
    let top = -Infinity;
    for (let i = 0; i < 16; i++) {
      const turn = (i * Math.PI) / 8;
      const p = { x: me.x + Math.cos(turn) * length, z: me.z + Math.sin(turn) * length };
      if (Math.hypot(p.x, p.z) > this.map.size - 1 || !safe(p, 1) || this.walled(me, p)) continue;
      const off = Math.abs((p.x - shot.x) * line.z - (p.z - shot.z) * line.x);
      const score = off + (this.walled(p, enemy || shot) ? 20 : 0);
      if (score > top) {
        top = score;
        best = p;
      }
    }
    return best || { x: me.x - line.z * length, z: me.z + line.x * length };
  },

  // Det kraftigste våben med skud i, der kan nå. Sigter der, hvor fjenden er på vej hen
  fight(me, enemy, act) {
    const loaded = me.weapons.filter((w) => w.ammo > 0 || w.reserve > 0);
    const order = (loaded.length ? loaded : me.weapons).slice().sort((a, b) => power(b.id) - power(a.id));
    // Et våben, den skal skifte til, skal kunne nå med lidt i overskud, så den ikke skifter frem og tilbage
    const gun = order.find((w) => enemy.distance <= WEAPONS[w.id].range * (w.id === me.weapon ? 1 : 0.9)) || order[0];
    const spot = lead(enemy);
    act.aim = spot;
    if (gun && gun.id !== me.weapon) {
      act.weapon = gun.id;
      return;
    }
    if (me.ammo === 0) {
      act.reload = true;
      return;
    }
    const off = Math.abs(turnTo(angleTo(spot))) * distance(me, spot);
    act.fire = me.canFire && enemy.distance <= WEAPONS[me.weapon].range && off < RULES.radius;
  },

  // Skadet, ingen fare, ingen fjender på radaren med frit udsyn, og ringen er ikke tæt på
  canRepair(me, world, safe) {
    if (world.time - this.alarm < 1 || !safe(me, 6)) return false;
    if (world.time < this.fixing) return true;
    return me.hp < RULES.hp && me.ready.repair && me.still < 3.5 && !this.scan.bots.some((b) => canSee(b));
  },

  // Nærmeste liv først. Derefter det nærmeste af de kraftigste våben
  pickTarget(me, world, safe) {
    const near = (a, b) => distance(me, a) - distance(me, b);
    const open = [...this.found.values()]
      .filter((l) => safe(l, 2) && !(this.ignore.get(l.id) > world.time))
      .sort(near);
    let item = me.medkits < RULES.medkit.max ? open.find((l) => l.what === 'medkit') : null;
    if (!item) {
      const carried = me.weapons.filter((w) => w.id !== 'pistol');
      const floor = carried.length < RULES.slots ? 0 : Math.min(...carried.map((w) => power(w.id)));
      const guns = open.filter((l) => WEAPONS[l.what] && !me.weapons.some((w) => w.id === l.what) && power(l.what) > floor);
      const most = Math.max(...guns.map((l) => power(l.what)));
      item = guns.find((l) => power(l.what) === most);
    }
    if (!item) {
      this.chase = null;
      return null;
    }
    if (this.chase?.id !== item.id) this.chase = { id: item.id, since: world.time };
    if (world.time - this.chase.since > 14) {
      this.ignore.set(item.id, world.time + 12);
      this.chase = null;
      return null;
    }
    return item;
  },

  // Saml op. Er begge pladser fulde, holder den det svageste våben i hånden, så det er det, der bliver byttet
  grab(me, world, item, act) {
    if (distance(me, item) > RULES.reach) return;
    if (WEAPONS[item.what]) {
      const closest = world.loot.slice().sort((a, b) => a.distance - b.distance)[0];
      if (closest && closest.id !== item.id && WEAPONS[closest.what]) return;
      const carried = me.weapons.filter((w) => w.id !== 'pistol').sort((a, b) => power(a.id) - power(b.id));
      if (carried.length >= RULES.slots && me.weapon !== carried[0].id) {
        act.weapon = carried[0].id;
        return;
      }
    }
    act.take = true;
  },

  // Et nyt punkt så langt fra midten som muligt, men inden for ringen. Den bliver ved med at gå samme vej rundt
  outskirts(me, world, ring, safe) {
    const post = this.post;
    if (post && !me.blocked && safe(post, 3) && distance(me, post) > 2 && world.time < post.until) return post;
    if (me.blocked) this.heading = null;

    const spots = [];
    for (let i = 0; i < 32; i++) {
      const c = Math.cos((i * Math.PI) / 16);
      const s = Math.sin((i * Math.PI) / 16);
      spots.push({ x: c * (this.map.size - 2), z: s * (this.map.size - 2) });
      const r = Math.max(0, ring.r - 3.5);
      spots.push({ x: ring.x + c * r, z: ring.z + s * r });
    }
    const fits = spots.filter((p) =>
      Math.hypot(p.x, p.z) <= this.map.size - 1.5 && safe(p, 3) &&
      !this.map.walls.some((w) => Math.abs(p.x - w.x) < w.w / 2 + 1 && Math.abs(p.z - w.z) < w.d / 2 + 1));
    const walk = fits.filter((p) => distance(me, p) > 6.5 && distance(me, p) < 18);
    const score = (p) => {
      const way = unit(p.x - me.x, p.z - me.z);
      const same = this.heading ? way.x * this.heading.x + way.z * this.heading.z : random(-1, 1);
      return Math.hypot(p.x, p.z) + same * 4;
    };
    let best = null;
    let top = -Infinity;
    for (const p of walk.length ? walk : fits) {
      const value = score(p);
      if (value > top) {
        top = value;
        best = p;
      }
    }
    if (!best) return { x: ring.x, z: ring.z };
    this.heading = unit(best.x - me.x, best.z - me.z);
    this.post = { ...best, until: world.time + 6 };
    return this.post;
  },
};
