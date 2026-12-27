export default {
  name: 'Rustflækkeren',
  about: 'Sur hvid kanin med blå bandana og sixpack.',
  color: '#0000ff',
  move: 'wheels',
  abilities: ['blink', 'smoke'],

  design(kit) {
    const white = '#ffffff';
    const blue = '#0000ff';
    const black = '#000000';

    function oval(at, r, stretch, color = white, tilt = 0) {
      kit.ball({ at, r, stretch, color, turn: [0, 0, tilt] });
    }

    // Overkroppen er bred over skuldrene og smallere i livet.
    oval([0, 0.53, -0.02], 0.46, [0.85, 1, 0.73]);
    oval([0, 0.74, 0], 0.51, [1, 0.48, 0.64]);
    oval([0, 0.4, -0.43], 0.19, [1, 1, 1]);
    oval([0, 1.24, 0.04], 0.49, [1, 0.78, 0.86]);

    // Skygge i furerne mellem de tre par mavemuskler.
    oval([0, 0.514, 0.223], 0.319, [0.86, 0.98, 0.41], '#acb9cc');
    for (const side of [-1, 1]) {
      for (const [y, z, width, tilt] of [
        [0.694, 0.313, 0.297, 9],
        [0.517, 0.34, 0.277, 4],
        [0.341, 0.301, 0.237, -4]
      ]) {
        kit.box({
          at: [side * (width / 2 + 0.002), y, z],
          size: [width, 0.18, 0.202], round: 0.061,
          turn: [0, side * 12, side * tilt], color: white
        });
      }

      oval([side * 0.3, 0.523, 0.188], 0.225, [0.35, 1, 0.49], white, -side * 15);

      // Forpoterne holdes ude fra kroppen, så hele maven er synlig.
      oval([side * 0.37, 0.37, -0.04], 0.31, [0.87, 1, 0.96]);
      oval([side * 0.4, 0.14, 0.19], 0.32, [0.72, 0.44, 1]);
      oval([side * 0.498, 0.697, 0.075], 0.238, [0.95, 1, 0.96]);
      oval([side * 0.589, 0.538, 0.202], 0.226, [0.79, 1, 0.84], white, side * 26);
      oval([side * 0.56, 0.389, 0.334], 0.183, [1, 0.9, 0.93], white, -side * 12);

      // Ører, sammenknebne øjne og kraftige bryn, der falder ind mod næsen.
      oval([side * 0.235, 1.704, 0.02], 0.316, [0.42, 1, 0.29], white, -side * 18);
      oval([side * 0.188, 1.244, 0.427], 0.079, [0.98, 0.72, 0.46], black, side * 19);
      oval([side * 0.17, 1.245, 0.462], 0.015, [1, 1, 0.6]);
      kit.plate({
        at: [side * 0.19, 1.302, 0.425], turn: [0, side * 27, 0],
        points: [[-0.134, -0.063], [-0.104, 0.007], [0.162, 0.087],
          [0.118, 0.018], [-0.074, -0.069]].map(([x, y]) => [side * x, y]),
        thick: 0.038, round: 0.008, color: black
      });
      oval([side * 0.094, 1.108, 0.436], 0.122, [1, 0.8, 0.75], white, -side * 13);
    }
    oval([0, 1.153, 0.523], 0.052, [1, 0.69, 0.62], black);
    kit.tube({
      points: [[-0.135, 1.026, 0.481], [-0.076, 1.064, 0.521], [0, 1.081, 0.516],
        [0.076, 1.064, 0.521], [0.135, 1.026, 0.481]],
      r: 0.015, color: black
    });

    // Den blå bandana sidder tæt under hagen, fri af den øverste række.
    oval([0, 0.899, 0], 0.45, [1, 0.18, 0.89], blue);
    kit.plate({
      at: [0, 0.886, 0.35], color: blue,
      points: [[-0.3, 0.018], [0.3, 0.018], [0, -0.09]],
      turn: [-32, 0, 0], thick: 0.056, round: 0.014
    });
    oval([0.425, 0.919, -0.081], 0.091, [1, 0.94, 1], blue);
    oval([0.561, 0.971, -0.105], 0.158, [1, 0.35, 0.28], blue, 21);
    oval([0.539, 0.84, -0.114], 0.151, [1, 0.39, 0.25], blue, -32);
  },

  drop(map) {
    return { x: 0, z: 0 };
  },

  start(me, map) {
    this.walls = map.walls;
    this.wallIndex = -1;
    this.fights = [];
    this.approachId = null;
    this.avoidingFight = false;
    this.shotAtOthers = new Map();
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
    // Våbnenes faste tal fra BOTS.md. Hagl og raketter er angivet
    // ved fuld træffer. Det er spillet, der afgør den faktiske skade.
    this.guns = {
      pistol:  { damage: 12,    rate: 3.3, range: 34 },
      smg:     { damage: 8,     rate: 10,  range: 30 },
      shotgun: { damage: 9 * 7, rate: 1.1, range: 15 },
      rifle:   { damage: 17,    rate: 5,   range: 50 },
      sniper:  { damage: 62,    rate: 0.6, range: 80 },
      rocket:  { damage: 55,    rate: 0.7, range: 45 }
    };
  },

  think(me, world) {
    const action = {};
    const radius = 1 / 2;  // Fælles hitbox på 1 meter i diameter.

    // Hold plads til hitboxen. Under lukning skal målet også ligge i næste ring.
    const zone = world.zone;
    const ring = zone.closing && zone.next?.r > 0 ? zone.next : zone;
    const inside = (p, circle) => distance(p, circle) <= Math.max(0, circle.r - radius);
    const safe = p => inside(p, zone) && (ring === zone || inside(p, ring));
    const returning = zone.inside === false || !safe(me);
    const refuge = inside(me, zone) ? ring : zone;

    // Kontrollér skridtet ved fuld fart mellem to af de 16 beslutninger pr. sekund.
    const maxStep = MOVES.wheels.speed / 16;
    const stepSafe = (from, move, test = safe) => move && test({
      x: from.x + move.x * maxStep,
      z: from.z + move.z * maxStep
    });

    // Find først det indkommende skud, der vil krydse vores hitbox tidligst.
    // Sammenlign også med vores egen bevægelse, når vi allerede er på vej.
    let dodge = null;
    let firstHit = Infinity;
    if (!returning) {
      for (const shot of world.shots) {
        const dx = me.x - shot.x, dz = me.z - shot.z;
        const vx = shot.vx - me.vx, vz = shot.vz - me.vz;
        const speed = Math.hypot(vx, vz);
        if (!speed) continue;
        const time = (dx * vx + dz * vz) / (speed * speed);
        if (time <= 0 || time >= firstHit) continue;
        const offset = (dz * vx - dx * vz) / speed;
        if (Math.abs(offset) > (shot.rocket ? 4 : radius)) continue;

        // Gå på tværs af skudlinjen, på den side vi er tættest på.
        const side = offset < 0 ? -1 : 1;
        const evade = { x: -side * vz / speed, z: side * vx / speed };
        const opposite = { x: -evade.x, z: -evade.z };
        if (stepSafe(me, evade)) dodge = evade;
        else if (stepSafe(me, opposite)) dodge = opposite;
        else continue;
        firstHit = time;
      }
    }

    // Brug hele blinkets rækkevidde, når stormen tillader det.
    if (me.ready.blink) {
      const angle = dodge ? Math.atan2(dodge.z, dodge.x) : (this.returnAngle ?? random(0, 2 * Math.PI));
      const meters = 9;
      const landing = {
        x: me.x + meters * Math.cos(angle),
        z: me.z + meters * Math.sin(angle)
      };
      if (!returning && safe(landing)) {
        action.use = { id: 'blink', ...landing };
        this.returnAngle = !dodge && this.returnAngle === null ? angle + Math.PI : null;
      } else {
        this.returnAngle = null;
        const inward = toward(refuge);
        const step = Math.min(meters, distance(me, refuge));
        const back = { x: me.x + step * inward.x, z: me.z + step * inward.z };
        if (step >= 1 && (safe(back) || (returning && distance(back, refuge) < distance(me, refuge)))) {
          action.use = { id: 'blink', ...back };
        }
      }
    }

    // Ligger punktet inden for en hitbox omkring sigtelinjen?
    function inLine(point, angle, from = me) {
      const dx = point.x - from.x;
      const dz = point.z - from.z;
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

    // Sammenlign tiden fra første skud til sidste nødvendige træffer.
    // Ved samme tid, eller uden et mål, gælder højeste nominelle DPS.
    const guns = this.guns;
    const dps = id => guns[id].damage * guns[id].rate;
    const shots = (id, enemy) => Math.ceil(enemy.hp / guns[id].damage);
    function duration(id, enemy) {
      if (!enemy) return 0;
      if (enemy.distance > guns[id].range) return Infinity;
      return (shots(id, enemy) - 1) / guns[id].rate;
    }
    function better(id, other, enemy) {
      const time = duration(id, enemy);
      const previous = duration(other, enemy);
      return time < previous || (time === previous && dps(id) > dps(other));
    }
    const available = me.weapons.filter(g => g.ammo > 0 || g.reserve > 0);
    function bestWeapon(enemy) {
      let best = 'pistol';
      for (const gun of available) {
        if (better(gun.id, best, enemy)) best = gun.id;
      }
      return best;
    }

    let focus = null;
    let current = null;
    let shooter = null;
    for (const enemy of world.enemies) {
      const id = bestWeapon(enemy);
      if (enemy.distance > guns[id].range) continue;
      const candidate = {
        enemy, id, critical: shots(id, enemy) <= 2, time: duration(id, enemy)
      };
      if (enemy.id === this.lastShotAt) current = candidate;
      if (enemy.id === this.attacker?.id) shooter = candidate;
      if (!focus || (candidate.critical && !focus.critical) ||
          (candidate.critical === focus.critical && enemy.hp < focus.enemy.hp)) {
        focus = candidate;
      }
    }
    if (shooter) focus = current && current.time < shooter.time ? current : shooter;
    const weapon = focus?.id ?? bestWeapon(null);
    const target = focus?.enemy;
    if (weapon !== me.weapon) action.weapon = weapon;
    else if (me.ammo === 0) action.reload = true;

    let pickup = null;
    if (!returning) {
      for (const item of world.loot) {
        if (!guns[item.what] || !safe(item)) continue;
        if (better(item.what, pickup ? pickup.what : weapon, target)) pickup = item;
      }
      if (pickup && pickup.distance <= 1.8) action.take = true;
    }

    // Lyden angiver kun et omtrentligt sted. Sammenhold våben og position
    // med de synlige fjenders sigteretning. Det er et skøn over, hvem der skød.
    for (const [id, time] of this.shotAtOthers) {
      if (world.time - time > 3) this.shotAtOthers.delete(id);
    }
    const heard = [];
    for (const sound of world.sounds) {
      const source = {
        x: me.x + Math.cos(sound.angle) * sound.distance,
        z: me.z + Math.sin(sound.angle) * sound.distance
      };
      heard.push(source);
      let sourceBot = null;
      for (const e of world.enemies) {
        if (e.weapon !== sound.weapon) continue;
        if (!sourceBot || distance(e, source) < distance(sourceBot, source)) sourceBot = e;
      }
      if (!sourceBot || inLine(me, sourceBot.angle, sourceBot)) continue;
      if (world.enemies.some(e => e.id !== sourceBot.id && inLine(e, sourceBot.angle, sourceBot))) {
        this.shotAtOthers.set(sourceBot.id, world.time);
      }
    }
    if (heard.length || world.enemies.length) {
      this.fights = [...heard, ...world.enemies.map(e => ({ x: e.x, z: e.z }))];
    }

    // Gå mod dækning ved en enlig modstander eller en, der lige har
    // skudt mod en anden. Hold ellers afstand til de registrerede kampe.
    const approach = world.enemies.find(e => safe(e) &&
      (world.enemies.length === 1 || this.shotAtOthers.has(e.id)));
    const approachId = approach?.id ?? null;
    const avoidFight = !approach && (heard.length > 0 || world.enemies.length > 1);
    const distanceToFight = point => {
      let nearest = Infinity;
      for (const fight of this.fights) nearest = Math.min(nearest, distance(point, fight));
      return nearest;
    };

    // Undgå at et tilfældigt blink fører tilbage i den kamp, vi forlader.
    // Storm og akut undvigelse har stadig førsteprioritet.
    if (avoidFight && !returning && !dodge && action.use?.id === 'blink') {
      const before = distanceToFight(me);
      if (distanceToFight(action.use) < before) {
        const back = { id: 'blink', x: 2 * me.x - action.use.x, z: 2 * me.z - action.use.z };
        if (safe(back) && distanceToFight(back) >= before) action.use = back;
        else delete action.use;
        this.returnAngle = null;
      }
    }

    // Blink har førsteprioritet. Læg ellers røgen mellem os og den
    // observerede kamp. Et røgkast må højst være fire meter langt.
    if (!action.use && me.ready.smoke && (world.sounds.length || target)) {
      const fight = target || this.fights[0];
      const direction = toward(fight);
      const meters = Math.min(4, distance(me, fight) / 2);
      action.use = { id: 'smoke', x: me.x + direction.x * meters, z: me.z + direction.z * meters };
    }

    // Vælg kun dækning, hvis selve punktet ved væggen er sikkert.
    const walls = this.walls;
    const cornerOfWall = (index, end, side) => {
      const wall = walls[index];
      const across = wall.w >= wall.d;
      const along = across ? 'x' : 'z';
      const out = across ? 'z' : 'x';
      const halfLength = (across ? wall.w : wall.d) / 2;
      const halfDepth = (across ? wall.d : wall.w) / 2;
      if (!side) {
        const offset = target ? wall[out] - target[out] : me[out] - wall[out];
        side = offset < 0 ? -1 : 1;
      }
      const edge = wall[along] + end * halfLength;
      return {
        side, end,
        corner: { [along]: edge, [out]: wall[out] + side * (halfDepth + 1.8 / 2) },
        look: { [along]: edge, [out]: wall[out] - side * halfDepth }
      };
    };

    // Hold fremdrift ud af området under bevægelse og beskydning.
    // Sammenhold den tilbagelagte afstand med reglen om 5 m på 8 s.
    if (me.still <= this.lastStill) this.areaStart = { x: me.x, z: me.z };
    this.lastStill = me.still;
    const behind = world.zone.r > 8 && distance(me, this.areaStart) <= 5 * me.still / 8 && me.still > 0;
    const leave = behind && !this.leaving;
    this.leaving = behind;

    // Vurdér begge ender af en væg. En væg kan have
    // den ene ende i stormen, selv om den anden er inden for ringen.
    const nextWall = () => {
      let next = -1;
      let spot = null;
      let bestScore = -Infinity;
      for (let i = 1; i <= walls.length; i++) {
        const index = (this.wallIndex + i) % walls.length;
        if (index === this.wallIndex || distance(me, walls[index]) <= 5) continue;
        for (const end of [-this.end, this.end]) {
          const option = cornerOfWall(index, end);
          if (!safe(option.corner)) continue;
          const score = approach && !behind ? -distance(option.corner, approach) : distanceToFight(option.corner);
          if (score > bestScore) {
            bestScore = score;
            next = index;
            spot = option;
          }
        }
      }
      this.wallIndex = next;
      this.scouted = false;
      return spot;
    };

    if (!returning && !dodge && walls.length) {
      const changeWall = leave || approachId !== this.approachId ||
        (avoidFight && !this.avoidingFight) || (me.blocked && !this.wasBlocked);
      this.approachId = approachId;
      this.avoidingFight = avoidFight;
      let spot;
      if (this.wallIndex >= 0 && !changeWall) {
        spot = cornerOfWall(this.wallIndex, this.end, this.wallSide);
      }
      if (!spot || !safe(spot.corner)) spot = nextWall();
      if (spot && distance(me, spot.corner) <= radius) {
        action.aim = spot.look;
        if (target && !this.scouted) {
          spot = cornerOfWall(this.wallIndex, -spot.end, spot.side);
          this.scouted = true;
          if (!safe(spot.corner)) spot = nextWall();
        } else {
          spot = nextWall();
        }
      }
      if (spot) {
        this.end = spot.end;
        this.wallSide = spot.side;
        action.move = goTo(spot.corner);
        if (!action.aim) action.aim = spot.corner;
      }
    }
    this.wasBlocked = me.blocked;
    if (dodge) action.move = dodge;
    else if (!avoidFight && pickup && !action.take && !behind) action.move = goTo(pickup);

    const blink = action.use?.id === 'blink' ? action.use : null;
    if (returning || !action.move || !stepSafe(me, action.move)) {
      action.move = goTo(refuge);
      if (!target) action.aim = refuge;
    }
    // På vej mod næste ring må en omvej heller ikke føre ud af den nuværende.
    if (returning && inside(me, zone) && !stepSafe(me, action.move, p => inside(p, zone))) {
      action.move = toward(refuge);
    } else if (!returning && !stepSafe(me, action.move)) {
      action.move = toward(refuge);
    }
    if ((!returning && !stepSafe(me, action.move)) ||
        (blink && safe(blink) && !stepSafe(blink, action.move))) {
      // Undlad et skridt, der kan føre ud før eller efter et blink.
      delete action.move;
    }

    if (target) {
      const point = lead(target);
      action.aim = point;
      action.fire = weapon === me.weapon && me.canFire && distance(me, point) <= guns[weapon].range &&
        inLine(point, me.angle) && canSee(point);
      if (action.fire) this.lastShotAt = target.id;
    } else {
      this.lastShotAt = null;
    }
    return action;
  },
};
