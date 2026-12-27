// Not So Slow: en dreng på rulleskøjter med hue.
// Han holder sig tæt på væggene og leder efter en sniper og førstehjælp.
// Når han har en sniper, går han efter et drab. Bagefter er det tilbage til væggene.
const LOW_HP = 60;
const SMOKE_HP = 20; // under det her kaster han røg og flygter
const WEAK_HP = 30; // en modstander under det her angriber han med det samme
const REACH = 1.8; // så tæt på skal man være for at samle op
const DANGER = 9; // så tæt på en modstander kører han ikke efter liv
const LAP_POINTS = 8; // punkter på en omgang rundt på banen

// Punktet bag en væg, set fra fjenden
function behind(wall, enemy) {
  const dx = wall.x - enemy.x;
  const dz = wall.z - enemy.z;
  const length = Math.hypot(dx, dz) || 1;
  const out = Math.hypot(wall.w, wall.d) / 2 + 1;
  return { x: wall.x + (dx / length) * out, z: wall.z + (dz / length) * out };
}

// Stedet lige ved siden af en væg, der er tættest på punktet
function beside(wall, point) {
  const halfW = wall.w / 2 + 1;
  const halfD = wall.d / 2 + 1;
  return {
    x: Math.max(wall.x - halfW, Math.min(wall.x + halfW, point.x)),
    z: Math.max(wall.z - halfD, Math.min(wall.z + halfD, point.z)),
  };
}

// Er punktet inde i både buret og ringen?
function isSafe(p, world, map) {
  return Math.hypot(p.x, p.z) < map.size - 1 && distance(p, world.zone) < world.zone.r;
}

// Steder langs væggene, nærmeste først
function wallSpots(point, world, map) {
  return map.walls
    .map((wall) => beside(wall, point))
    .filter((p) => isSafe(p, world, map))
    .sort((a, b) => distance(point, a) - distance(point, b));
}

// Punkt nummer i på omgangen: stedet ved en væg, der er tættest på en cirkel
// midt mellem ringens midte og kant
function lapPoint(i, world, map) {
  const angle = (i / LAP_POINTS) * Math.PI * 2;
  const r = Math.min(map.size, world.zone.r) / 2;
  const point = { x: world.zone.x + Math.cos(angle) * r, z: world.zone.z + Math.sin(angle) * r };
  return wallSpots(point, world, map)[0] || point;
}

// Hvor tæt punktet p er på den lige vej fra a til b
function distanceToPath(p, a, b) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / lengthSquared));
  return distance(p, { x: a.x + dx * t, z: a.z + dz * t });
}

// Steder bag vægge, som fjenden ikke kan se. Nærmeste først.
function coverFrom(enemy, me, world, map) {
  return map.walls
    .map((wall) => behind(wall, enemy))
    .filter((p) => isSafe(p, world, map))
    .sort((a, b) => distance(me, a) - distance(me, b));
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
    const spots = coverFrom(bot.seen, me, world, map);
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
  abilities: ['dash', 'radar', 'smoke'],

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

  drop() {
    return { x: 0, z: 0 };
  },

  start(me, map) {
    this.map = map;
    this.side = 1; // hvilken vej han kører til siden
    this.seen = null; // hvor den nærmeste modstander er
    this.medkit = null; // hvor han sidst så førstehjælp
    this.sniper = null; // hvor han sidst så en sniper
    this.known = {}; // hvor alle modstandere sidst var, set eller fundet med radar
    this.cover = null; // stedet bag en væg, han er på vej til
    this.lapWay = 1; // hvilken vej han kører rundt på banen
    this.hop = null; // den næste væg på vejen
    this.kills = me.kills;
    this.recover = false; // henter liv efter et drab
    this.neededLife = false;
    this.skip = {}; // ting, han ikke kunne få fat i
    this.radarAnswer = ''; // det seneste svar fra radaren
    this.scanAt = 0; // hvornår han sidst brugte radaren
    this.lastAim = null;
    this.lap = null;
    this.peek = null;
  },

  think(me, world) {
    const map = this.map;
    const todo = {};

    // Radaren kører, hver gang den er klar. Røg og spurt kan komme i stedet for.
    if (me.ready.radar) {
      todo.use = 'radar';
      this.scanAt = world.time;
    }

    // Et nyt svar fra radaren erstatter alt, hvad han huskede. Den viser alle bots,
    // så han springer sig selv over.
    if (world.radar && world.radar.length) {
      const answer = JSON.stringify(world.radar);
      if (answer !== this.radarAnswer) {
        this.radarAnswer = answer;
        this.known = {};
        for (const b of world.radar) {
          if (distance(me, b) > 1.5) this.known[b.id] = { x: b.x, z: b.z };
        }
      }
    }
    // Tæt på ser han hele vejen rundt. Er modstanderen der ikke længere, så glem pladsen.
    for (const id of Object.keys(this.known)) {
      if (distance(me, this.known[id]) < 4 && canSee(this.known[id])) delete this.known[id];
    }
    for (const e of world.enemies) this.known[e.id] = { x: e.x, z: e.z };
    const dangers = Object.values(this.known).sort((a, b) => distance(me, a) - distance(me, b));
    const nearest = dangers[0] || null;
    if (nearest) this.seen = nearest;

    // Alt, der ligger ude i stormen, findes ikke for ham
    const inStorm = (p) => distance(p, world.zone) >= world.zone.r;
    const loot = world.loot.filter((l) => !inStorm(l));
    if (this.medkit && inStorm(this.medkit)) this.medkit = null;
    if (this.sniper && inStorm(this.sniper)) this.sniper = null;

    // Står han fast ved en ting, så glem den
    if (me.still > 7) for (const l of loot) if (l.distance < 5) this.skip[l.id] = true;
    const kit = loot.find((l) => l.what === 'medkit' && !this.skip[l.id]);
    if (kit) this.medkit = { x: kit.x, z: kit.z };
    else if (this.medkit && (distance(me, this.medkit) < REACH || me.still > 7)) this.medkit = null;

    // Kør mod et punkt med næsen forrest, for det er hurtigst
    const skate = (point) => {
      const way = goTo(point);
      todo.move = way;
      todo.aim = { x: me.x + way.x * 5, z: me.z + way.z * 5 };
    };

    // Næste punkt på turen rundt på banen
    const nextLapPoint = () => {
      if (!this.lap) {
        let first = 0;
        for (let i = 1; i < LAP_POINTS; i++) {
          if (distance(me, lapPoint(i, world, map)) < distance(me, lapPoint(first, world, map))) first = i;
        }
        this.lap = { i: first, passed: 0, since: world.time };
      }
      const lap = this.lap;
      // Videre, når han er fremme, eller hvis han ikke kan komme derhen
      if (distance(me, lapPoint(lap.i, world, map)) < 4 || world.time - lap.since > 8) {
        lap.i = (lap.i + this.lapWay + LAP_POINTS) % LAP_POINTS;
        lap.passed++;
        lap.since = world.time;
      }
      return lapPoint(lap.i, world, map);
    };

    // Saml op, hvad han kører forbi. Han kan bære to våben ud over pistolen.
    const room = me.weapons.length < 3;
    const owns = (what) => me.weapons.some((w) => w.id === what);
    const sniper = loot.find((l) => l.what === 'sniper' && !this.skip[l.id]);
    // En sniper uden skud tæller ikke. Så skal han finde en ny.
    const armed = me.weapons.some((w) => w.id === 'sniper' && w.ammo + w.reserve > 0);
    if (armed) this.sniper = null;
    else if (sniper) this.sniper = { x: sniper.x, z: sniper.z };
    else if (this.sniper && distance(me, this.sniper) < REACH) this.sniper = null;
    // Kan han ikke få fat i den, så glem den
    if (this.sniper && me.still > 7) this.sniper = null;

    const wanted = (l) => (l.what === 'sniper' && !armed) || l.what === 'medkit' || l.what === 'ammo' || (room && !owns(l.what));
    if (loot.some((l) => wanted(l) && l.distance < REACH)) todo.take = true;

    // Skyd på en fjende, der er inden for våbnets rækkevidde. Giver true, når han skyder.
    const shoot = (enemy) => {
      // Sniper først. Ellers beholder han sit våben, så længe det rækker.
      const loaded = me.weapons.filter((w) => w.ammo + w.reserve > 0);
      const reaches = loaded.filter((w) => w.id !== 'pistol' && WEAPONS[w.id].range >= enemy.distance);
      const best =
        loaded.find((w) => w.id === 'sniper') ||
        reaches.find((w) => w.id === me.weapon) ||
        reaches[0] ||
        loaded.find((w) => w.id === 'pistol');
      const gun = best ? best.id : me.weapon;
      if (gun !== me.weapon) todo.weapon = gun;
      if (me.ammo === 0) todo.reload = true;

      // Hvor meget sigtepunktet har flyttet sig, set fra ham selv, siden sidste gang
      const point = lead(enemy);
      const x = point.x - me.x;
      const z = point.z - me.z;
      const last = this.lastAim;
      const same = last && last.id === enemy.id && last.weapon === me.weapon && world.time - last.time < 0.2;
      const drift = same ? { x: x - last.x, z: z - last.z } : { x: 0, z: 0 };
      this.lastAim = { id: enemy.id, weapon: me.weapon, time: world.time, x, z };

      // Han skyder kun, når løbet peger højst 45 cm forkert, og der er frit både til
      // modstanderen og til det sted, skuddet skal ramme
      const reach = Math.hypot(x, z);
      const onTarget = Math.abs(turnTo(angleTo(point))) * reach < 0.45;
      const inRange = Math.max(reach, enemy.distance) <= WEAPONS[me.weapon].range;
      todo.fire = gun === me.weapon && me.canFire && onTarget && inRange && canSee(enemy) && canSee(point);
      // Indtil da sigter han foran, så løbet er på plads næste gang
      todo.aim = todo.fire ? point : { x: point.x + drift.x, z: point.z + drift.z };
      return todo.fire;
    };

    // Fra den ene side til den anden foran modstanderen. Han vender, når noget spærrer.
    const attack = (enemy) => {
      this.cover = null;
      this.hop = null;
      this.peek = null;
      shoot(enemy);
      if (me.blocked && !this.wasBlocked) this.side = -this.side;
      this.wasBlocked = me.blocked;
      todo.move = around(enemy, this.side);
    };

    // En modstander under 30 HP, som et af hans våben kan nå
    const longest = Math.max(0, ...me.weapons.filter((w) => w.ammo + w.reserve > 0).map((w) => WEAPONS[w.id].range));
    const weak = world.enemies.find((e) => e.hp < WEAK_HP && e.distance <= longest);

    // Ud af stormen først
    if (!world.zone.inside) {
      skate(world.zone);
      if (weak || world.enemies[0]) shoot(weak || world.enemies[0]);
      return todo;
    }

    // Er en modstander svag, så glem alt andet
    if (weak) {
      attack(weak);
      return todo;
    }

    // Den modstander, han kommer for tæt på, hvis han kører lige mod punktet.
    // Er han allerede tæt på, tæller det kun, hvis vejen fører endnu tættere på.
    const inTheWay = (point) =>
      dangers.find((e) => distanceToPath(e, me, point) < Math.min(DANGER, distance(me, e) - 0.5));

    // Brug spurt til at komme hurtigere frem, men aldrig mod en modstander.
    // Er radaren klar, bruger han den først. Ellers tjekker han de pladser, han husker.
    const speedUp = (point) => {
      if (me.hp < SMOKE_HP && me.ready.smoke) return; // røgen kommer først
      if (me.ready.radar || world.time - this.scanAt < 0.12) return; // vent på svar fra radaren
      if (!me.ready.dash || distance(me, point) <= 7 || !canSee(point) || inTheWay(point)) return;
      todo.use = { id: 'dash', x: point.x, z: point.z };
    };

    // Kør mod målet fra væg til væg, så der altid er en at smutte om bag
    const followWalls = (goal) => {
      const hop = this.hop;
      const stale =
        !hop || distance(hop.goal, goal) > 1 || distance(me, hop.spot) < 1.5 || world.time - hop.since > 5;
      if (stale) {
        // Den nærmeste væg, der bringer ham mindst 3 meter tættere på
        const spot = map.walls
          .map((wall) => beside(wall, goal))
          .filter((p) => isSafe(p, world, map) && !inTheWay(p))
          .filter((p) => distance(me, p) > 1.5 && distance(p, goal) + 3 < distance(me, goal))
          .sort((a, b) => distance(me, a) - distance(me, b))[0];
        this.hop = { goal, spot: spot || goal, since: world.time };
      }
      skate(this.hop.spot);
      speedUp(this.hop.spot);
    };

    // Led efter noget langs væggene. Er en modstander i vejen, så om bag en væg.
    const hunt = (found) => {
      if (this.cover) {
        if (distance(me, this.cover) < 1.5 || world.time - this.coverSince > 5) {
          // Videre den anden vej rundt, væk fra modstanderen
          this.cover = null;
          this.medkit = null;
          this.sniper = null;
          this.lapWay = -this.lapWay;
          if (this.lap) {
            this.lap.i = (this.lap.i + this.lapWay + LAP_POINTS) % LAP_POINTS;
            this.lap.since = world.time;
          }
          found = null;
        } else {
          skate(this.cover);
          speedUp(this.cover);
          return;
        }
      }

      const goal = found || nextLapPoint();
      const danger = inTheWay(goal);
      const spots = danger
        ? coverFrom(danger, me, world, map).filter((p) => distance(me, p) > 5 && !inTheWay(p))
        : [];
      if (spots.length) {
        this.cover = spots[0];
        this.coverSince = world.time;
        this.hop = null;
        skate(this.cover);
        speedUp(this.cover);
      } else {
        followWalls(goal);
      }
    };

    // Efter et drab henter han liv, til han har 100 HP eller har været hele banen rundt
    if (me.kills > this.kills) {
      this.recover = true;
      this.neededLife = false;
    }
    this.kills = me.kills;
    // En ny jagt på liv begynder med en ny omgang
    const needsLife = me.hp < LOW_HP || this.recover;
    if (needsLife && !this.neededLife && this.lap) this.lap.passed = 0;
    this.neededLife = needsLife;
    const lapped = this.lap && this.lap.passed >= LAP_POINTS;
    if (me.hp >= 100 || lapped) this.recover = false;

    // Under 60 HP, eller lige efter et drab: find liv
    if (me.hp < LOW_HP || this.recover) {
      // Under 20 HP: røg, om bag en væg, og så tilbage til jagten
      const smoke = me.hp < SMOKE_HP && me.ready.smoke;
      if (smoke) {
        const spots = this.seen ? coverFrom(this.seen, me, world, map) : wallSpots(me, world, map);
        this.cover = spots.find((p) => distance(me, p) > 1.5 && !inTheWay(p)) || spots[0] || null;
        this.coverSince = world.time;
        this.peek = null;
      }

      if (me.medkits > 0 || this.cover) {
        if (me.medkits > 0) todo.heal = true;
        hunt(null);
        if (smoke) todo.use = 'smoke';
        return todo;
      }
      if (this.medkit) this.peek = null;
      // Hele banen rundt uden at finde noget: find en modstander og en væg
      else if (!smoke && lapped && this.seen && peekFromWall(this, me, world, todo, skate, shoot)) return todo;
      hunt(this.medkit);
      // Han skyder også på vej efter liv, men ikke når han flygter om bag en væg
      if (world.enemies[0] && !this.cover) shoot(world.enemies[0]);
      if (smoke) todo.use = 'smoke';
      return todo;
    }

    this.peek = null;
    const enemy = world.enemies[0]; // den nærmeste

    // Han har en sniper: gå efter et drab
    if (armed && enemy) {
      attack(enemy);
      if (enemy.distance > WEAPONS.sniper.range) todo.move = goTo(enemy);
      return todo;
    }

    // Kan han ikke se nogen, kører han mod den nærmeste, han husker, med front mod den
    const prey = dangers.find((e) => !inStorm(e));
    if (armed && prey) {
      this.cover = null;
      this.hop = null;
      todo.move = goTo(prey);
      todo.aim = prey;
      return todo;
    }

    // Ellers langs væggene efter en sniper, så liv, så et andet våben.
    // Han skyder på dem, han møder, men bliver ved med at køre.
    const other = loot.find((l) => l.what !== 'medkit' && l.what !== 'ammo' && wanted(l) && !this.skip[l.id]);
    hunt(this.sniper || this.medkit || (other ? { x: other.x, z: other.z } : null));
    if (enemy) shoot(enemy);
    return todo;
  },
};
