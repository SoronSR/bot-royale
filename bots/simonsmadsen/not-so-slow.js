// Not So Slow: en dreng på rulleskøjter med hue.
// Over 60 HP angriber han. Under 60 HP suser han banen rundt efter førstehjælp.
const LOW_HP = 60;
const REACH = 1.8; // så tæt på skal man være for at samle op
const LAP_POINTS = 8; // punkter på en omgang rundt på banen

// Punkt nummer i på omgangen, midt mellem ringens midte og kant
function lapPoint(i, world, map) {
  const angle = (i / LAP_POINTS) * Math.PI * 2;
  const r = Math.min(map.size, world.zone.r) / 2;
  return { x: world.zone.x + Math.cos(angle) * r, z: world.zone.z + Math.sin(angle) * r };
}

// Punktet bag en væg, set fra fjenden
function behind(wall, enemy) {
  const dx = wall.x - enemy.x;
  const dz = wall.z - enemy.z;
  const length = Math.hypot(dx, dz) || 1;
  const out = Math.hypot(wall.w, wall.d) / 2 + 1;
  return { x: wall.x + (dx / length) * out, z: wall.z + (dz / length) * out };
}

// Kig frem fra en væg, skyd, og kør tilbage. Giver false, når han skal køre videre.
function peekFromWall(bot, me, world, todo, skate, shoot) {
  const map = bot.map;
  // Man må ikke blive samme sted i mere end 8 sekunder
  if (me.still > 7) {
    bot.peek = null;
    bot.seen = null;
    bot.lap = null;
    return false;
  }

  if (!bot.peek) {
    const spots = map.walls
      .map((wall) => behind(wall, bot.seen))
      .filter((p) => Math.hypot(p.x, p.z) < map.size - 1 && distance(p, world.zone) < world.zone.r)
      .sort((a, b) => distance(me, a) - distance(me, b));
    if (!spots.length) return false;
    bot.peek = { spot: spots[0], out: false };
  }

  const peek = bot.peek;
  if (!peek.out) {
    skate(peek.spot);
    todo.aim = bot.seen;
    if (distance(me, peek.spot) < 1.5) peek.out = true;
    return true;
  }

  const enemy = world.enemies[0];
  if (enemy) {
    if (shoot(enemy)) peek.out = false;
    todo.move = enemy.distance > WEAPONS[me.weapon].range ? goTo(enemy) : { x: 0, z: 0 };
    return true;
  }

  // Modstanderen er væk fra det sted, hvor han sidst blev set
  if (distance(me, bot.seen) < 3) {
    bot.peek = null;
    bot.seen = null;
    bot.lap = null;
    return false;
  }
  skate(bot.seen);
  return true;
}

export default {
  name: 'Not So Slow',
  about: 'Hipster på rulleskøjter. Henter liv og kommer tilbage',
  color: '#3fa34d',
  move: 'wheels',
  abilities: ['dash', 'blink'],

  design(kit) {
    const skin = '#f2cfb3';
    const beanie = '#2f7d3b';
    const shirt = '#3fa34d';
    const pants = '#24592d';
    const skate = '#5cc46a';

    // Hoved med øjne
    const head = kit.ball({ r: 0.21, at: [0, 1.6, 0], color: skin });
    kit.ball({ r: 0.03, at: [-0.08, 0, 0.19], color: '#1c1c1c', in: head });
    kit.ball({ r: 0.03, at: [0.08, 0, 0.19], color: '#1c1c1c', in: head });

    // Hue med opslag
    kit.ball({ r: 0.235, at: [0, 0.11, -0.02], stretch: [1, 1.1, 1], color: beanie, in: head });
    kit.cylinder({ r: 0.25, top: 0.25, h: 0.1, at: [0, 0.1, -0.01], color: skate, in: head });

    // Krop
    kit.cylinder({ r: 0.07, top: 0.07, h: 0.12, at: [0, 1.38, 0], color: skin });
    kit.box({ size: [0.5, 0.55, 0.28], at: [0, 1.07, 0], round: 0.08, color: shirt });

    // Arme ud til siden, så han holder balancen
    for (const side of [-1, 1]) {
      kit.box({ size: [0.42, 0.15, 0.16], at: [side * 0.42, 1.24, 0], round: 0.05, color: shirt });
      kit.box({ size: [0.2, 0.11, 0.12], at: [side * 0.71, 1.24, 0], round: 0.04, color: skin });
      kit.ball({ r: 0.08, at: [side * 0.82, 1.24, 0], color: skin });
    }

    // Ben på rulleskøjter
    for (const side of [-1, 1]) {
      const leg = kit.group({
        at: [side * 0.14, 0.8, 0],
        swing: { axis: 'x', deg: 25, speed: 2, phase: side > 0 ? Math.PI : 0 },
        when: 'walk',
      });
      kit.box({ size: [0.2, 0.52, 0.22], at: [0, -0.22, 0], round: 0.05, color: pants, in: leg });
      kit.box({ size: [0.2, 0.18, 0.38], at: [0, -0.55, 0.05], round: 0.05, color: skate, in: leg });
      for (const x of [-0.08, 0.08]) {
        for (const z of [-0.08, 0.18]) {
          kit.cylinder({
            r: 0.08, top: 0.08, h: 0.06, at: [x, -0.72, z], turn: [0, 0, 90],
            color: beanie, in: leg, spin: { axis: 'y', speed: 8 }, when: 'walk',
          });
        }
      }
    }

    kit.gun(0.72, 1.24, 0.16);
  },

  drop(map) {
    return { x: 0, z: 0 };
  },

  start(me, map) {
    this.map = map;
    this.side = 1; // hvilken vej han kører til siden
    this.targetId = null;
    this.seen = null; // hvor han sidst så en modstander
    this.medkit = null; // hvor han sidst så førstehjælp
    this.lap = null;
    this.peek = null;
  },

  think(me, world) {
    const map = this.map;
    const todo = {};

    if (world.enemies.length) this.seen = { x: world.enemies[0].x, z: world.enemies[0].z };
    const kit = world.loot.find((l) => l.what === 'medkit');
    if (kit) this.medkit = { x: kit.x, z: kit.z };
    else if (this.medkit && (distance(me, this.medkit) < REACH || me.still > 7)) this.medkit = null;

    // Kør mod et punkt med næsen forrest, for det er hurtigst
    const skate = (point) => {
      const way = goTo(point);
      todo.move = way;
      todo.aim = { x: me.x + way.x * 5, z: me.z + way.z * 5 };
    };

    // Næste punkt på turen rundt på banen
    const skateLap = () => {
      if (!this.lap) {
        let first = 0;
        for (let i = 1; i < LAP_POINTS; i++) {
          if (distance(me, lapPoint(i, world, map)) < distance(me, lapPoint(first, world, map))) first = i;
        }
        this.lap = { i: first, passed: 0, since: world.time };
      }
      const lap = this.lap;
      // Videre, når han er fremme, eller hvis han ikke kan komme derhen
      if (distance(me, lapPoint(lap.i, world, map)) < 4 || world.time - lap.since > 5) {
        lap.i = (lap.i + 1) % LAP_POINTS;
        lap.passed++;
        lap.since = world.time;
      }
      const point = lapPoint(lap.i, world, map);
      skate(point);
      return point;
    };

    // Saml op, hvad han kører forbi. Han kan bære to våben ud over pistolen.
    const room = me.weapons.length < 3;
    const owns = (what) => me.weapons.some((w) => w.id === what);
    const wanted = (l) => l.what === 'medkit' || l.what === 'ammo' || (room && !owns(l.what));
    if (world.loot.some((l) => wanted(l) && l.distance < REACH)) todo.take = true;

    // Skyd på en fjende, der er inden for våbnets rækkevidde. Giver true, når han skyder.
    const shoot = (enemy) => {
      const loaded = me.weapons.filter((w) => w.ammo + w.reserve > 0);
      const best =
        loaded.find((w) => w.id !== 'pistol' && WEAPONS[w.id].range >= enemy.distance) ||
        loaded.find((w) => w.id === 'pistol');
      const gun = best ? best.id : me.weapon;
      if (gun !== me.weapon) todo.weapon = gun;
      const point = lead(enemy);
      todo.aim = point;
      if (me.ammo === 0) todo.reload = true;
      // En hitbox er 1 meter bred, så han sigter rigtigt inden for en halv meter
      const onTarget = Math.abs(turnTo(angleTo(point))) * enemy.distance < 0.5;
      const inRange = enemy.distance <= WEAPONS[me.weapon].range;
      todo.fire = gun === me.weapon && me.canFire && onTarget && inRange && canSee(enemy);
      return todo.fire;
    };

    // Ud af stormen først
    if (!world.zone.inside) {
      skate(world.zone);
      return todo;
    }

    // Under 60 HP: find liv
    if (me.hp < LOW_HP) {
      this.targetId = null;

      if (me.medkits > 0) {
        todo.heal = true;
        skateLap();
        return todo;
      }

      let goal = null;
      if (this.medkit) {
        this.peek = null;
        goal = this.medkit;
        skate(goal);
      } else {
        // Hele banen rundt uden at finde noget: find en modstander og en væg
        const lapped = this.lap && this.lap.passed >= LAP_POINTS;
        if (lapped && this.seen && peekFromWall(this, me, world, todo, skate, shoot)) return todo;
        goal = skateLap();
      }

      // Brug spurt og teleport til at komme hurtigere frem
      const far = distance(me, goal);
      if (canSee(goal)) {
        if (me.ready.blink && far > 9) todo.use = { id: 'blink', x: goal.x, z: goal.z };
        else if (me.ready.dash && far > 7) todo.use = { id: 'dash', x: goal.x, z: goal.z };
      }
      return todo;
    }

    // 60 HP eller mere: angrib den første, han ser
    this.peek = null;
    if (this.lap) this.lap.passed = 0;
    const enemy = world.enemies.find((e) => e.id === this.targetId) || world.enemies[0];
    if (enemy) {
      this.targetId = enemy.id;
      shoot(enemy);
      const range = WEAPONS[todo.weapon || me.weapon].range;
      if (enemy.distance > range) {
        todo.move = goTo(enemy);
      } else {
        // Fra den ene side til den anden. Han vender, når noget spærrer.
        if (me.blocked && !this.wasBlocked) this.side = -this.side;
        todo.move = around(enemy, this.side);
      }
      this.wasBlocked = me.blocked;
      return todo;
    }

    // Ingen at se: hent et våben, han kan se, eller kør rundt og led
    this.targetId = null;
    const weapon = world.loot.find((l) => l.what !== 'medkit' && l.what !== 'ammo' && wanted(l));
    if (weapon) skate(weapon);
    else skateLap();
    return todo;
  },
};
