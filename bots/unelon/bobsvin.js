// Bobsvin: en øl i en grøn dåse, som skyder den fjende, den ser.
// Den samler våben, ammunition og førstehjælp op, holder sig i den sikre zone og drejer rundt for at finde fjender.
// I kamp kører den uforudsigeligt sidelæns. Dash og Blink skiftes, så en af dem så vidt muligt altid er klar.
const LOW = 50; // ved så mange HP bruger den førstehjælp
const BEST = ['sniper', 'smg']; // de våben, den helst vil have
const NEAR = 6; // tættere på end det tager den maskinpistolen
const FAR = 8; // længere væk end det tager den snigskytteriflen

export default {
  name: 'Bobsvin',
  about: 'En øl i en grøn dåse',
  color: '#1f9d3a',

  move: 'wheels',
  abilities: ['smoke', 'dash', 'blink'],

  // En grøn dåse
  design(kit) {
    kit.cylinder({ r: 0.9, h: 2, at: [0, 1, 0], color: '#1f9d3a' });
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

    if (distance(me, ring) > ring.r) {
      // Ind i den næste ring, før stormen rammer
      out.move = goTo(ring);
      this.way = angleTo(ring);
    } else if (enemy) {
      out.move = this.sideways(me, world, enemy);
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

  // Sidelæns rundt om fjenden. Den skifter side på tilfældige tidspunkter, men ikke når den har været for længe samme sted
  sideways(me, world, enemy) {
    if (world.time > this.flip && (me.blocked || me.still < 3)) {
      this.side = -this.side;
      this.flip = world.time + random(0.4, 1.6);
    }
    return around(enemy, this.side);
  },

  // Vælger højst én evne ad gangen, og kun når den er klar
  ability(me, world, enemy, ring, heal) {
    const to = (id, dir, far) => ({ id, x: me.x + dir.x * far, z: me.z + dir.z * far });
    const shot = world.shots.find((q) => this.hitsMe(me, q));

    // Røg, når den bliver beskudt og har under halvdelen af sit liv
    if ((shot || world.hits.length) && me.hp < RULES.hp / 2 && me.ready.smoke) return { id: 'smoke', x: me.x, z: me.z };

    // Undvig skuddet med Dash. Er Dash ikke klar, slipper den væk fra fjenden med Blink
    if (shot && me.ready.dash) return to('dash', this.dodge(me, shot, ring), 7);
    if (shot && me.ready.blink) {
      const dir = enemy ? away(enemy) : this.dodge(me, shot, ring);
      const spot = to('blink', dir, 9);
      return distance(spot, ring) <= ring.r ? spot : to('blink', this.dodge(me, shot, ring), 9);
    }

    // Dash ud af stormen, men kun når Blink er klar, så der stadig er en flugtmulighed
    if (distance(me, world.zone) > world.zone.r && me.ready.dash && me.ready.blink) return to('dash', goTo(ring), 7);

    if (heal) return null;

    // Ser den en fjende, flytter den sig væk med Blink, men kun når Dash er klar, så der stadig er en flugtmulighed
    if (enemy && me.ready.blink && me.ready.dash) {
      const spot = to('blink', away(enemy), 9);
      if (distance(spot, ring) <= ring.r) return spot;
    }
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
    const reaches = (w) => WEAPONS[w.id].range >= enemy.distance;
    const loaded = me.weapons.filter((w) => w.ammo > 0 || w.reserve !== 0);
    const now = loaded.find((w) => w.id === me.weapon);
    // Mellem 6 og 8 meter beholder den sit valg, så den ikke skifter frem og tilbage
    if (enemy.distance < NEAR) this.near = true;
    if (enemy.distance > FAR) this.near = false;
    const wish = this.near ? ['smg', 'sniper'] : ['sniper', 'smg'];
    const best = wish.map((id) => loaded.find((w) => w.id === id)).find((w) => w && reaches(w));
    const gun = best || (now && reaches(now) ? now : loaded.find(reaches) || now || loaded[0]);

    out.aim = point;
    if (!gun) return;
    if (gun.id !== me.weapon) out.weapon = gun.id;
    else if (me.ammo === 0) out.reload = true;
    else out.fire = reaches(gun) && Math.abs(turnTo(angleTo(point))) < 0.1;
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
