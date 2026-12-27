export default {
  name: 'Rustflækkeren',
  about: 'Hvid kanin med blå bandana.',
  color: '#0000ff',
  move: 'walker',
  abilities: ['blink', 'smoke'],

  design(kit) {
    const white = '#ffffff';
    const blue = '#0000ff';
    const black = '#000000';

    function oval(at, r, stretch, color = white, tilt = 0) {
      kit.ball({ at, r, stretch, color, turn: [0, 0, tilt] });
    }

    // Krop, hale og hoved.
    oval([0, 0.53, 0], 0.46, [0.98, 1, 0.86]);
    oval([0, 0.4, -0.43], 0.19, [1, 1, 1]);
    oval([0, 1.15, 0.04], 0.49, [1, 0.82, 0.86]);

    for (const side of [-1, 1]) {
      // Bagben, fødder og forpoter.
      oval([side * 0.37, 0.37, -0.04], 0.31, [0.87, 1, 0.96]);
      oval([side * 0.4, 0.14, 0.19], 0.32, [0.72, 0.44, 1]);
      oval([side * 0.34, 0.59, 0.27], 0.23, [0.57, 1, 0.61], white, -side * 24);

      // Lange ører, øjne, lysreflekser og kinder.
      oval([side * 0.235, 1.668, 0.02], 0.35, [0.38, 1, 0.26], white, -side * 18);
      oval([side * 0.204, 1.2, 0.42], 0.062, [0.82, 1, 0.58], black);
      oval([side * 0.204 - 0.012, 1.22, 0.451], 0.014, [1, 1, 1]);
      oval([side * 0.091, 1.058, 0.433], 0.117, [1, 0.84, 0.74]);
    }
    oval([0, 1.103, 0.51], 0.045, [1, 0.72, 0.62], black);

    // Blå bandana med foldet spids og knude.
    oval([0, 0.853, 0], 0.44, [1, 0.26, 0.9], blue);
    kit.plate({
      at: [0, 0.829, 0.376], color: blue,
      points: [[-0.31, 0.034], [0.31, 0.034], [0, -0.25]],
      turn: [-12, 0, 0], thick: 0.042, round: 0.014
    });
    oval([0.408, 0.866, -0.081], 0.091, [1, 0.94, 1], blue);
    oval([0.544, 0.918, -0.105], 0.158, [1, 0.35, 0.28], blue, 21);
    oval([0.522, 0.787, -0.114], 0.151, [1, 0.39, 0.25], blue, -32);
  },

  drop(map) {
    return { x: 0, z: 0 };
  },

  start(me, map) {
    this.walls = map.walls;
    this.wallIndex = -1;
    this.fights = [];
    this.hadTarget = false;
    this.areaStart = { x: me.x, z: me.z };
    this.lastStill = 0;
    this.leaving = false;
    this.wasBlocked = false;
    this.wallSide = 0;
    this.end = -1;
    this.returnAngle = null;
    this.attacker = null;
    this.lastShotAt = null;
    this.seenWeapons = new Map();
  },

  think(me, world) {
    const action = {};
    const radius = 1 / 2;  // Fælles hitbox på 1 meter i diameter.

    // Et blink ud og et tilbage. Afstanden vælges på ny for hvert blink.
    if (me.ready.blink) {
      let angle = this.returnAngle;
      if (angle === null) {
        angle = random(0, 2 * Math.PI);
        this.returnAngle = angle + Math.PI;
      } else {
        this.returnAngle = null;
      }
      const meters = random(1, 5);
      action.use = {
        id: 'blink',
        x: me.x + meters * Math.cos(angle),
        z: me.z + meters * Math.sin(angle)
      };
    }

    // Ligger punktet inden for en hitbox omkring strålen fra Rustflækkeren?
    function inLine(point, angle) {
      const dx = point.x - me.x;
      const dz = point.z - me.z;
      const x = Math.cos(angle);
      const z = Math.sin(angle);
      return dx * x + dz * z > 0 && Math.abs(dx * z - dz * x) <= radius;
    }

    // Husk kun det senest synlige våben for hver fjende i denne runde.
    for (const enemy of world.enemies) {
      this.seenWeapons.set(enemy.id, enemy.weapon);
    }

    // Et hit angiver våben og retning uden et spiller-id.
    // Husk kun en skytte, hvis de to oplysninger passer entydigt.
    for (const hit of world.hits) {
      const matches = world.enemies.filter(e =>
        this.seenWeapons.get(e.id) === hit.weapon && inLine(e, hit.angle)
      );
      if (matches.length === 1) {
        this.attacker = { id: matches[0].id, time: world.time };
      }
    }
    if (this.attacker && world.time - this.attacker.time > 2) {
      this.attacker = null;
    }

    // Nominel skade og skud pr. sekund fra BOTS.md. Tallene bruges kun
    // til at vælge våben og mål. Spillet afgør den faktiske skade.
    const damage = { pistol: 12, smg: 8, shotgun: 9 * 7, rifle: 17, sniper: 62, rocket: 55 };
    const rate = { pistol: 3.3, smg: 10, shotgun: 1.1, rifle: 5, sniper: 0.6, rocket: 0.7 };
    const dps = id => damage[id] * rate[id];
    let weapon = 'pistol';
    for (const gun of me.weapons) {
      if ((gun.ammo > 0 || gun.reserve > 0) && dps(gun.id) > dps(weapon)) weapon = gun.id;
    }
    if (weapon !== me.weapon) action.weapon = weapon;
    if (me.ammo === 0 && weapon === me.weapon) action.reload = true;

    let pickup = null;
    for (const item of world.loot) {
      if (dps(item.what) > dps(pickup ? pickup.what : weapon)) pickup = item;
    }
    if (pickup && pickup.distance <= 1.8) action.take = true;

    const shots = e => Math.ceil(e.hp / damage[weapon]);
    let target = null;
    for (const e of world.enemies) {
      const critical = shots(e) <= 2;
      if (!target || (critical && shots(target) > 2) || e.hp < target.hp) target = e;
    }

    if (this.attacker) {
      const shooter = world.enemies.find(e => e.id === this.attacker.id);
      if (shooter) {
        const current = world.enemies.find(e => e.id === this.lastShotAt);
        target = current && shots(current) < shots(shooter) ? current : shooter;
      }
    }

    // Botten kan kun kende til kampe, den selv har set eller hørt.
    if (world.sounds.length || world.enemies.length) {
      this.fights = world.sounds.map(sound => ({
        x: me.x + Math.cos(sound.angle) * sound.distance,
        z: me.z + Math.sin(sound.angle) * sound.distance
      }));
      for (const e of world.enemies) this.fights.push({ x: e.x, z: e.z });
    }

    // Blink har førsteprioritet. Læg ellers røgen mellem os og den
    // observerede kamp. Et røgkast må højst være fire meter langt.
    if (!action.use && me.ready.smoke && (world.sounds.length || target)) {
      const fight = target || this.fights[0];
      const direction = toward(fight);
      const meters = Math.min(4, distance(me, fight) / 2);
      action.use = { id: 'smoke', x: me.x + direction.x * meters, z: me.z + direction.z * meters };
    }

    // Søg væk fra det aktuelle område. Vælg den væg, der har længst
    // afstand til den nærmeste kendte kamp. Uden observationer følges rækkefølgen.
    const walls = this.walls;
    const nextWall = () => {
      const first = (this.wallIndex + 1) % walls.length;
      let next = first;
      let mostSpace = -1;
      for (let i = 0; i < walls.length; i++) {
        const index = (first + i) % walls.length;
        if (index === this.wallIndex || distance(me, walls[index]) <= 5) continue;
        let space = Infinity;
        for (const fight of this.fights) space = Math.min(space, distance(walls[index], fight));
        if (space > mostSpace) {
          mostSpace = space;
          next = index;
        }
      }
      this.wallIndex = next;
      this.wallSide = 0;
      this.end = -this.end;
      this.scouted = false;
    };

    // Stå delvist i dækning ved kanten, og kig frem på begge sider.
    const cornerOfWall = () => {
      const wall = walls[this.wallIndex];
      const across = wall.w >= wall.d;
      const along = across ? 'x' : 'z';
      const out = across ? 'z' : 'x';
      const halfLength = (across ? wall.w : wall.d) / 2;
      const halfDepth = (across ? wall.d : wall.w) / 2;
      if (!this.wallSide) {
        const offset = target ? wall[out] - target[out] : me[out] - wall[out];
        this.wallSide = offset < 0 ? -1 : 1;
      }
      const edge = wall[along] + this.end * halfLength;
      return {
        corner: { [along]: edge, [out]: wall[out] + this.wallSide * (halfDepth + 1.8 / 2) },
        look: { [along]: edge, [out]: wall[out] - this.wallSide * halfDepth }
      };
    };

    // Hold fremdrift ud af området under bevægelse og beskydning.
    // Sammenhold den tilbagelagte afstand med reglen om 5 m på 8 s.
    if (me.still <= this.lastStill) this.areaStart = { x: me.x, z: me.z };
    this.lastStill = me.still;
    const behind = world.zone.r > 8 && distance(me, this.areaStart) <= 5 * me.still / 8 && me.still > 0;
    const leave = behind && !this.leaving;
    this.leaving = behind;

    if (walls.length) {
      if (this.wallIndex < 0 || leave || (!target && this.hadTarget) || (me.blocked && !this.wasBlocked)) {
        nextWall();
      }
      let { corner, look } = cornerOfWall();
      if (distance(me, corner) <= radius) {
        if (target && !this.scouted) {
          this.end = -this.end;
          this.scouted = true;
        } else {
          nextWall();
        }
        action.aim = look;
        corner = cornerOfWall().corner;
      }
      action.move = goTo(corner);
      if (!action.aim) action.aim = corner;
    }
    this.hadTarget = Boolean(target);
    this.wasBlocked = me.blocked;
    if (pickup && !action.take && !behind) action.move = goTo(pickup);

    if (target) {
      const point = lead(target);
      const direct = distance(target, point) <= radius;
      action.aim = direct ? { x: target.x, z: target.z } : point;
      action.fire = me.canFire && inLine(point, me.angle) && canSee(point);
      if (action.fire) this.lastShotAt = target.id;
    } else {
      this.lastShotAt = null;
    }
    return action;
  },
};
