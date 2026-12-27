// Bobsvin: en svamp med en ølhat på, som skyder den fjende, den ser.
// Den samler våben, ammunition og førstehjælp op, holder sig i den sikre zone og drejer rundt for at finde fjender.
// I kamp kravler den i uforudsigelig zigzag. Dash og Blink skiftes, så en af dem så vidt muligt altid er klar.
const LOW = 50; // ved så mange HP bruger den førstehjælp
const BEST = ['sniper', 'rifle']; // de våben, den helst vil have
const NEAR = 6; // tættere på end det tager den riflen
const FAR = 8; // længere væk end det tager den snigskytteriflen

export default {
  name: 'Bobsvin',
  about: 'En svamp med en ølhat på',
  color: '#1f9d3a',

  move: 'spider',
  abilities: ['magnet', 'dash', 'blink'],

  // En svamp med en ølhat på: en hjelm med en øldåse i hver side og et sugerør fra hver dåse
  design(kit) {
    const stem = '#f1e6d0';
    const cap = '#b98a5a';
    const green = '#1f9d3a';
    const tin = '#cfd6d8';
    // Stok og svampehat
    kit.lathe({ points: [[0, 0], [0.44, 0], [0.4, 0.2], [0.32, 0.6], [0.34, 1], [0, 1]], color: stem });
    kit.lathe({ points: [[0, 0.88], [0.82, 0.86], [0.9, 0.96], [0.84, 1.18], [0.66, 1.38], [0.36, 1.5], [0, 1.54]], color: cap });
    // Hjelm med skygge
    kit.lathe({ points: [[0.5, 1.4], [0.5, 1.56], [0.42, 1.76], [0.24, 1.88], [0, 1.92]], color: green });
    kit.cylinder({ r: 0.6, h: 0.05, at: [0, 1.44, 0.06], color: green });
    for (const x of [-1, 1]) {
      // Øldåse med låg
      kit.cylinder({ r: 0.15, h: 0.4, at: [x * 0.66, 1.64, 0], color: green, metal: 0.3, rough: 0.35 });
      kit.cylinder({ r: 0.13, h: 0.04, at: [x * 0.66, 1.86, 0], color: tin, metal: 0.8, rough: 0.3 });
      // Sugerør
      kit.tube({ points: [[x * 0.66, 1.84, 0], [x * 0.68, 1.98, 0.14], [x * 0.56, 1.6, 0.66], [x * 0.3, 1.06, 0.94], [x * 0.1, 0.78, 0.72], [x * 0.05, 0.72, 0.36]], r: 0.03, color: '#ffffff' });
    }
    kit.gun(0.5, 0.6, 0.35); // under svampehatten, så man kan se våbnet
  },

  drop(map) {
    return { x: 0, z: 0 };
  },

  start(me, map) {
    this.way = me.angle;
    this.turned = 0; // hvornår den sidst valgte en ny retning
    this.skip = []; // ting, den ikke kunne få fat i
    this.side = random(0, 1) < 0.5 ? 1 : -1; // vejen rundt om fjenden
    this.flip = 0; // hvornår den skifter side igen
    this.near = false; // er fjenden tæt på?
    this.trail = null; // der, hvor den sidst så eller hørte en fjende
  },

  think(me, world) {
    const enemy = world.enemies[0]; // den nærmeste
    const ring = world.zone.next || world.zone; // her er der sikkert, når stormen har flyttet sig
    const out = { aim: me.angle + 2 }; // drejer rundt hele tiden, når den ikke skyder

    // Sidder den fast, må den vælge om igen højst én gang i sekundet, så den når væk fra væggen
    const stuck = (me.blocked || me.still > 2) && world.time - this.turned > 1;
    if (stuck) this.turned = world.time;

    this.track(me, world, enemy);
    if (enemy) this.shoot(me, enemy, out);
    else this.refill(me, out);

    if (distance(me, ring) > ring.r) {
      // Ind i den næste ring, før stormen rammer
      out.move = goTo(ring);
      this.way = angleTo(ring);
    } else if (enemy) {
      out.move = this.zigzag(me, world, enemy, ring);
    } else {
      this.search(me, world, ring, stuck, out);
    }

    // Førstehjælp går forud for at skyde
    const heal = me.healing || (me.hp <= LOW && me.medkits > 0);
    if (heal) {
      out.heal = true;
      delete out.fire;
      delete out.reload;
      delete out.weapon;
    }

    const use = this.ability(me, world, enemy, ring, heal);
    if (use) out.use = use;
    return out;
  },

  // Husker, hvor den sidst så en fjende. Ser den ingen, følger den det nærmeste skud, den kan høre
  track(me, world, enemy) {
    if (enemy) {
      this.trail = { x: enemy.x, z: enemy.z };
      return;
    }
    const heard = world.sounds.filter((q) => q.distance > RULES.near).sort((a, b) => a.distance - b.distance)[0];
    if (heard) this.trail = { x: me.x + Math.cos(heard.angle) * heard.distance, z: me.z + Math.sin(heard.angle) * heard.distance };
    else if (this.trail && distance(me, this.trail) < RULES.near) this.trail = null;
  },

  // Zigzag skråt væk fra fjenden. Den skifter side på tilfældige tidspunkter, men ikke når den har været for længe samme sted
  zigzag(me, world, enemy, ring) {
    if (world.time > this.flip && (me.blocked || me.still < 3)) {
      this.side = -this.side;
      this.flip = world.time + random(0.4, 1.6);
    }
    const a = around(enemy, this.side);
    const b = away(enemy);
    const long = Math.hypot(a.x + b.x, a.z + b.z) || 1;
    const dir = { x: (a.x + b.x) / long, z: (a.z + b.z) / long };
    // Er kanten af ringen eller en væg i vejen, holder den sig til siden
    const inside = distance({ x: me.x + dir.x * 3, z: me.z + dir.z * 3 }, ring) <= ring.r;
    return inside && !me.blocked ? dir : a;
  },

  // Vælger højst én evne ad gangen, og kun når den er klar
  ability(me, world, enemy, ring, heal) {
    const to = (id, dir, far) => ({ id, x: me.x + dir.x * far, z: me.z + dir.z * far });
    const shot = world.shots.find((q) => this.hitsMe(me, q));

    // Undvig skuddet med Dash. Er Dash ikke klar, slipper den væk fra fjenden med Blink
    if (shot && me.ready.dash) return to('dash', this.dodge(me, shot, ring), 7);
    if (shot && me.ready.blink) {
      const dir = enemy ? away(enemy) : this.dodge(me, shot, ring);
      const spot = to('blink', dir, 9);
      return distance(spot, ring) <= ring.r ? spot : to('blink', this.dodge(me, shot, ring), 9);
    }

    // Ud af stormen med Dash, ellers med Blink
    if (distance(me, world.zone) > world.zone.r) {
      if (me.ready.dash) return to('dash', goTo(ring), 7);
      if (me.ready.blink) return to('blink', goTo(ring), 9);
    }

    if (heal) return null;

    // Afstand til fjenden: Dash, når den er tæt på, ellers Blink. Kun når begge er klar, så der stadig er en flugtmulighed
    if (enemy && me.ready.blink && me.ready.dash) {
      const spot = enemy.distance < NEAR ? to('dash', away(enemy), 7) : to('blink', away(enemy), 9);
      if (distance(spot, ring) <= ring.r) return spot;
    }

    // Magnet, når der er noget brugbart inden for 12 meter
    if (me.ready.magnet && world.loot.some((l) => l.distance <= 12 && this.useful(me, l))) return 'magnet';
    return null;
  },

  // Er skuddet på vej mod botten? En raket skal bare ramme tæt på
  hitsMe(me, q) {
    const speed = Math.hypot(q.vx, q.vz) || 1;
    const dx = me.x - q.x;
    const dz = me.z - q.z;
    const ahead = (dx * q.vx + dz * q.vz) / speed;
    const beside = Math.abs(dx * q.vz - dz * q.vx) / speed;
    return ahead > 0 && beside < (q.rocket ? WEAPONS.rocket.blast : RULES.radius + 0.3);
  },

  // På tværs af skuddet, til den side, der er tættest på midten af ringen
  dodge(me, q, ring) {
    const speed = Math.hypot(q.vx, q.vz) || 1;
    const x = -q.vz / speed;
    const z = q.vx / speed;
    const side = x * (ring.x - me.x) + z * (ring.z - me.z) < 0 ? -1 : 1;
    return { x: x * side, z: z * side };
  },

  // Ammunition, førstehjælp, den har plads til, og våben, den mangler. Et af de bedste må tage et andets plads
  useful(me, l) {
    if (l.what === 'ammo') return true;
    if (l.what === 'medkit') return me.medkits < RULES.medkit.max;
    if (me.weapons.some((w) => w.id === l.what)) return false;
    const carried = me.weapons.filter((w) => w.id !== 'pistol');
    return carried.length < 2 || (BEST.includes(l.what) && carried.some((w) => !BEST.includes(w.id)));
  },

  // Sigter der, hvor fjenden er på vej hen, og vælger våben efter afstanden
  shoot(me, enemy, out) {
    const point = lead(enemy);
    out.aim = point;

    // Mellem 6 og 8 meter beholder den sit valg, så den ikke skifter frem og tilbage
    if (enemy.distance < NEAR) this.near = true;
    if (enemy.distance > FAR) this.near = false;
    const wish = this.near ? ['rifle', 'sniper'] : ['sniper', 'rifle'];

    // Kun våben med skud i, der når fjenden. Er det i hånden tomt, skifter den altså i stedet for at lade
    const ready = me.weapons.filter((w) => w.ammo > 0 && WEAPONS[w.id].range >= enemy.distance);
    const gun = this.better(me, ready, wish);

    if (!gun) this.refill(me, out);
    else if (gun.id !== me.weapon) out.weapon = gun.id;
    else {
      // Med riflen skyder den først, når sigtet peger på selve fjenden. Jo længere væk, jo mere præcist skal det være
      const slack = gun.id === 'rifle' ? Math.atan2(RULES.radius, distance(me, point)) : 0.1;
      out.fire = Math.abs(turnTo(angleTo(point))) < slack;
    }
  },

  // Det bedste af våbnene: først dem i wish, så et andet, den har samlet op, og kun pistolen, når der ikke er andet
  better(me, guns, wish) {
    const found = guns.filter((w) => w.id !== 'pistol');
    return wish.map((id) => found.find((w) => w.id === id)).find(Boolean) || found.find((w) => w.id === me.weapon) || found[0] || guns[0];
  },

  // Lader et tomt våben, når der ikke er noget at skyde med eller på
  refill(me, out) {
    if (me.reloading) return;
    const empty = me.weapons.filter((w) => w.ammo === 0 && w.reserve !== 0);
    const gun = empty.find((w) => w.id === me.weapon) || empty[0];
    if (!gun) {
      // Alt er ladt: tag det bedste i hånden med det samme
      const best = this.better(me, me.weapons.filter((w) => w.ammo > 0), BEST);
      if (best && best.id !== me.weapon) out.weapon = best.id;
      return;
    }
    if (gun.id === me.weapon) out.reload = true;
    else out.weapon = gun.id;
  },

  // Henter det, den kan bruge, inde i ringen: førstehjælp først, så de bedste våben, så det nærmeste.
  // Er der ikke noget, jager den den fjende, den sidst så eller hørte. Ellers kører den bare afsted
  search(me, world, ring, stuck, out) {
    const wanted = world.loot.filter((l) => !this.skip.includes(l.id) && distance(l, ring) <= ring.r && this.useful(me, l));
    const rank = (l) => (l.what === 'medkit' ? 0 : BEST.includes(l.what) ? 1 : 2);
    const target = wanted.sort((a, b) => rank(a) - rank(b) || a.distance - b.distance)[0];

    if (target && !stuck) {
      out.move = goTo(target);
      if (target.distance < 1.8) out.take = true;
      // Er der fyldt op, holder den det våben, den helst vil af med
      const carried = me.weapons.filter((w) => w.id !== 'pistol');
      const swap = BEST.includes(target.what) && carried.length >= 2 && carried.find((w) => !BEST.includes(w.id));
      if (swap && me.weapon !== swap.id) out.weapon = swap.id;
      return;
    }
    if (target) this.skip.push(target.id);
    if (stuck) this.trail = null;
    if (this.trail && distance(this.trail, ring) <= ring.r) {
      out.move = goTo(this.trail);
      return;
    }
    if (stuck) this.way = random(-Math.PI, Math.PI);
    out.move = { x: Math.cos(this.way), z: Math.sin(this.way) };
  },
};
