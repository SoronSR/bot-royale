// Bobsvin: en øl i en grøn dåse, som skyder den fjende, den ser.
// Den samler våben og ammunition op, går væk fra stormen og drejer rundt for at finde fjender.
export default {
  name: 'Bobsvin',
  about: 'En øl i en grøn dåse',
  color: '#1f9d3a',

  move: 'walker',
  abilities: [],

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
    this.spot = this.randomSpot({ x: 0, z: 0, r: map.size });
  },

  // Et tilfældigt sted i en ring
  randomSpot(ring) {
    const angle = random(-Math.PI, Math.PI);
    const far = random(0, ring.r);
    return { x: ring.x + Math.cos(angle) * far, z: ring.z + Math.sin(angle) * far };
  },

  think(me, world) {
    const enemy = world.enemies[0]; // den nærmeste
    const ring = world.zone.next || world.zone; // her er der sikkert, når stormen har flyttet sig
    const out = { aim: me.angle + 2 }; // drejer rundt hele tiden, når den ikke skyder

    // Sidder den fast, må den vælge om igen højst én gang i sekundet, så den når væk fra væggen
    const stuck = (me.blocked || me.still > 2) && world.time - this.turned > 1;
    if (stuck) this.turned = world.time;

    if (enemy) this.shoot(me, enemy, out);

    if (distance(me, ring) > ring.r) {
      // Ind i den næste ring, før stormen rammer
      out.move = goTo(ring);
      this.way = angleTo(ring);
    } else if (enemy) {
      // Et tilfældigt sted hen, mens den skyder
      if (stuck || distance(me, this.spot) < 2 || distance(this.spot, ring) > ring.r) this.spot = this.randomSpot(ring);
      out.move = goTo(this.spot);
    } else {
      this.search(me, world, ring, stuck, out);
    }
    return out;
  },

  // Sigter der, hvor fjenden er på vej hen. Når våbnet ikke så langt, skifter den til et, der gør
  shoot(me, enemy, out) {
    const point = lead(enemy);
    const reaches = (w) => WEAPONS[w.id].range >= enemy.distance;
    const loaded = me.weapons.filter((w) => w.ammo > 0 || w.reserve !== 0);
    const now = loaded.find((w) => w.id === me.weapon);
    const gun = now && reaches(now) ? now : loaded.find(reaches) || now || loaded[0];

    out.aim = point;
    if (!gun) return;
    if (gun.id !== me.weapon) out.weapon = gun.id;
    else if (me.ammo === 0) out.reload = true;
    else out.fire = reaches(gun) && Math.abs(turnTo(angleTo(point))) < 0.1;
  },

  // Henter det nærmeste våben, til den har to ud over pistolen, og ammunition. Ellers går den bare afsted
  search(me, world, ring, stuck, out) {
    const full = me.weapons.filter((w) => w.id !== 'pistol').length >= 2;
    const wanted = world.loot.filter((l) =>
      !this.skip.includes(l.id) && distance(l, ring) <= ring.r &&
      (l.what === 'ammo' || (l.what !== 'medkit' && !full && !me.weapons.some((w) => w.id === l.what))));
    const target = wanted.sort((a, b) => a.distance - b.distance)[0];

    if (target && !stuck) {
      out.move = goTo(target);
      if (target.distance < 1.8) out.take = true;
      return;
    }
    if (target) this.skip.push(target.id);
    if (stuck) this.way = random(-Math.PI, Math.PI);
    out.move = { x: Math.cos(this.way), z: Math.sin(this.way) };
  },
};
