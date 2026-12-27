// Lortesål: en rød og grim sko, der hopper. Den drejer rundt hele tiden og finder våben i tilfældig rækkefølge.
// Ser den en fjende, skyder den og flygter så. Den teleporterer, når den flygter.
// Møder den væggen, eller står den stille, går den i en tilfældig retning.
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
    this.size = map.size;
    this.lootId = null; // våbnet på jorden, den er på vej hen til
    this.gun = null; // våbnet, den skyder med mod den fjende, den ser nu
    this.fleeing = false;
    this.lastAmmo = null;
    this.way = null; // den tilfældige retning, den går i
    this.turnedAt = -10; // hvornår den sidst valgte en tilfældig retning
  },

  think(me, world) {
    // Skoen hopper og drejer rundt hele tiden
    const out = { jump: me.onGround, aim: me.angle + 2 };
    const enemy = world.enemies[0];

    if (!enemy) {
      this.gun = null;
      this.fleeing = false;
      this.lastAmmo = null;
      this.search(me, world, out);
      return out;
    }

    // Ny fjende: vælg et tilfældigt af de våben, der er skud til
    if (!this.gun) {
      const loaded = me.weapons.filter((w) => w.ammo > 0 || w.reserve !== 0);
      const pick = loaded[Math.floor(random(0, loaded.length))] || me.weapons[0];
      this.gun = pick ? pick.id : me.weapon;
    }

    // Når skuddet er gået af, flygter den
    if (me.weapon === this.gun) {
      if (this.lastAmmo !== null && me.ammo < this.lastAmmo) this.fleeing = true;
      this.lastAmmo = me.ammo;
    }

    if (this.fleeing) {
      const dir = away(enemy);
      out.move = this.steer(me, world, dir);
      if (me.ready.blink) out.use = { id: 'blink', x: me.x + dir.x * 9, z: me.z + dir.z * 9 };
      return out;
    }

    // Skyd med det samme. Imens sigter den på fjenden i stedet for at dreje rundt
    this.search(me, world, out);
    out.weapon = this.gun;
    out.aim = { x: enemy.x, z: enemy.z };
    if (me.weapon === this.gun) {
      if (me.ammo === 0) out.reload = true;
      else out.fire = Math.abs(turnTo(angleTo(enemy))) < 0.1;
    }
    return out;
  },

  // Gå hen til et tilfældigt våben, den kan se. Ser den ikke et, går den ud mod væggen
  search(me, world, out) {
    const carried = me.weapons.filter((w) => w.id !== 'pistol');
    const seen = carried.length >= 2 ? [] : world.loot.filter((l) =>
      l.what !== 'medkit' && l.what !== 'ammo' && !me.weapons.some((w) => w.id === l.what));

    let target = seen.find((l) => l.id === this.lootId);
    if (!target && seen.length) target = seen[Math.floor(random(0, seen.length))] || seen[0];
    this.lootId = target ? target.id : null;

    if (target) {
      out.move = this.steer(me, world, goTo(target));
      if (target.distance < 1.8) out.take = true;
      return;
    }

    out.move = this.steer(me, world, null);
  },

  // Giver den retning, den skal gå i. goal er retningen mod et våben eller væk fra en fjende, eller null.
  // Møder den væggen, eller står den stille, vælger den en tilfældig retning
  steer(me, world, goal) {
    const fromMiddle = Math.hypot(me.x, me.z) || 1;
    const atWall = !goal && this.way === null && fromMiddle > this.size - 2;
    const turning = world.time - this.turnedAt < 1;

    if (!turning && (atWall || me.blocked || me.still > 3)) {
      this.way = random(-Math.PI, Math.PI);
      this.turnedAt = world.time;
    } else if (!turning && goal) {
      this.way = null;
    }

    if (this.way !== null) return { x: Math.cos(this.way), z: Math.sin(this.way) };
    if (goal) return goal;
    const reach = (this.size - 1) / fromMiddle;
    return goTo({ x: me.x * reach, z: me.z * reach });
  },
};
