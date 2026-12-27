// Not So Slow: en dreng på rulleskøjter med hue.
// Han holder sig tæt på væggene og leder efter en sniper og førstehjælp.
// Når han har en sniper, går han efter et drab. Bagefter er det tilbage til væggene.
const LOW_HP = 60;
const SMOKE_HP = 40; // under det her kaster han røg og flygter
const WEAK_HP = 30; // en modstander under det her angriber han med det samme
const REACH = 1.8; // så tæt på skal man være for at samle op
const KEEP_AWAY = 50; // så langt fra modstandere holder han sig, når han har en sniper
const JIGGLE = 0.5; // meter frem og tilbage, mens han skyder
const SECTOR = Math.PI / 4; // så langt til hver side tæller en modstander med i en flugtretning
const AHEAD = 1.5; // sekunder, han ser fremad, før han kigger sig omkring igen
const CLOSE = 50; // så tæt på søger han skjul, mens han skyder, når han har en sniper
const MAGNET = 12; // så langt rækker magneten
const NEAR = 15; // en sniper så tæt på kører han direkte efter
const DANGER = 15; // så tæt på en modstander kører han ikke, når han leder efter ting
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
function peekFromWall(bot, me, world, todo, skate, shoot, dance) {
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
    if (world.enemies[0]) shoot(world.enemies[0]);
    if (distance(me, peek.spot) < 1.5) peek.out = true;
    return true;
  }

  const enemy = world.enemies[0];
  if (enemy) {
    if (shoot(enemy)) peek.out = false;
    todo.move = enemy.distance > WEAPONS[me.weapon].range ? goTo(enemy) : dance(enemy);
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
  abilities: ['dash', 'radar', 'smoke', 'magnet'],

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
    this.weapon = null; // hvor han sidst så et andet våben, han mangler
    this.known = {}; // hvor alle modstandere sidst var, set eller fundet med radar
    this.cover = null; // stedet bag en væg, han er på vej til
    this.lapWay = 1; // hvilken vej han kører rundt på banen
    this.hop = null; // den næste væg på vejen
    this.kills = me.kills;
    this.recover = false; // henter liv efter et drab
    this.neededLife = false;
    this.skip = {}; // ting, han ikke kunne få fat i
    this.hp = me.hp;
    this.slowSince = null; // hvornår han gik i stå under en flugt
    this.stuckUntil = 0; // så længe prøver han ikke at løbe igen
    this.lock = null; // den modstander, han er låst på med sin riffel
    this.fleeing = false; // stikker af, fordi han har mistet liv
    this.turnedFrom = { x: me.x, z: me.z }; // hvor han sidst skiftede side
    this.look = { step: 0, since: 0 }; // hvilken vej han kigger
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
          if (distance(me, b) > 1.5) this.known[b.id] = { id: b.id, x: b.x, z: b.z, time: world.time };
        }
      }
    }
    // Tæt på ser han hele vejen rundt. Er modstanderen der ikke længere, så glem pladsen.
    for (const id of Object.keys(this.known)) {
      if (distance(me, this.known[id]) < 4 && canSee(this.known[id])) delete this.known[id];
    }
    for (const e of world.enemies) this.known[e.id] = { id: e.id, x: e.x, z: e.z, time: world.time };
    const dangers = Object.values(this.known).sort((a, b) => distance(me, a) - distance(me, b));
    const nearest = dangers[0] || null;
    if (nearest) this.seen = nearest;

    // Alt, der ligger ude i stormen, findes ikke for ham
    const inStorm = (p) => distance(p, world.zone) >= world.zone.r;
    const loot = world.loot.filter((l) => !inStorm(l));
    if (this.medkit && inStorm(this.medkit)) this.medkit = null;
    if (this.sniper && inStorm(this.sniper)) this.sniper = null;
    if (this.weapon && inStorm(this.weapon)) this.weapon = null;

    // Står han fast ved en ting, så glem den
    if (me.still > 7) for (const l of loot) if (l.distance < 5) this.skip[l.id] = true;
    // Hold fast i det samme mål, til han har det, eller det er væk. Han skifter kun,
    // hvis der dukker et op, som er mere end dobbelt så tæt på.
    const keepTarget = (old, matches) => {
      const found = loot.filter((l) => matches(l) && !this.skip[l.id]).sort((a, b) => a.distance - b.distance)[0];
      if (old) {
        // Kan han se stedet, og ligger tingen der ikke, er den taget eller trukket væk af magneten
        const far = distance(me, old);
        const inView = far < 4 || (far < 45 && Math.abs(turnTo(angleTo(old))) < 1.1);
        const gone = inView && canSee(old) && !loot.some((l) => matches(l) && distance(l, old) < 1);
        if (gone || far < 0.5 || (me.still > 7 && far < 5)) old = null;
      }
      if (found && (!old || found.distance * 2 < distance(me, old))) return { x: found.x, z: found.z };
      return old;
    };
    this.medkit = keepTarget(this.medkit, (l) => l.what === 'medkit');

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
    // En sniper uden skud tæller ikke. Så skal han finde en ny.
    const armed = me.weapons.some((w) => w.id === 'sniper' && w.ammo + w.reserve > 0);
    this.sniper = armed ? null : keepTarget(this.sniper, (l) => l.what === 'sniper');

    const wanted = (l) => (l.what === 'sniper' && !armed) || l.what === 'medkit' || l.what === 'ammo' || (room && !owns(l.what));
    this.weapon = keepTarget(this.weapon, (l) => l.what !== 'medkit' && l.what !== 'ammo' && wanted(l));
    if (this.weapon && !room) this.weapon = null;
    if (loot.some((l) => wanted(l) && l.distance < REACH)) todo.take = true;

    // Magneten trækker liv og snipere hen til ham, hver gang han er tæt på. Har han en sniper
    // med skud i, gælder det kun liv.
    const pullable = (l) => l.distance < MAGNET && (l.what === 'medkit' || (l.what === 'sniper' && !armed));
    if (me.ready.magnet && loot.some(pullable)) todo.use = 'magnet';

    // Skyd på en fjende, der er inden for våbnets rækkevidde. Giver true, når han skyder.
    // Med only bruger han kun det våben.
    const shoot = (enemy, only) => {
      // Våben med skud i går forud, så han ikke står og lader, mens han kan skyde.
      // Sniper først. Ellers beholder han sit våben, så længe det rækker.
      const loaded = me.weapons.filter((w) => w.ammo + w.reserve > 0);
      const reaches = (w) => WEAPONS[w.id].range >= enemy.distance;
      const choose = (list) =>
        list.find((w) => w.id === 'sniper') ||
        list.find((w) => w.id === me.weapon && w.id !== 'pistol') ||
        list.find((w) => w.id !== 'pistol') ||
        list[0];
      const best =
        loaded.find((w) => w.id === only) ||
        choose(loaded.filter((w) => w.ammo > 0 && reaches(w))) ||
        choose(loaded.filter(reaches)) ||
        loaded[0];
      const gun = best ? best.id : me.weapon;
      // Hvor meget sigtepunktet har flyttet sig, set fra ham selv, siden sidste gang
      const point = lead(enemy);
      const x = point.x - me.x;
      const z = point.z - me.z;
      const last = this.lastAim;
      const same = last && last.id === enemy.id && last.weapon === me.weapon && world.time - last.time < 0.2;
      const drift = same ? { x: x - last.x, z: z - last.z } : { x: 0, z: 0 };
      this.lastAim = { id: enemy.id, weapon: me.weapon, time: world.time, x, z };

      // Han skyder kun, når løbet peger højst 1 meter forkert, og der er frit både til
      // modstanderen og til det sted, skuddet skal ramme
      const reach = Math.hypot(x, z);
      const onTarget = Math.abs(turnTo(angleTo(point))) * reach < 1;
      const inRange = Math.max(reach, enemy.distance) <= WEAPONS[me.weapon].range;
      todo.fire = me.canFire && onTarget && inRange && canSee(enemy) && canSee(point);
      // Han skyder med det, han har i hånden, og skifter eller lader kun, når han ikke kan skyde nu
      if (!todo.fire && gun !== me.weapon) todo.weapon = gun;
      else if (!todo.fire && me.ammo === 0) todo.reload = true;
      // Indtil da sigter han foran, så løbet er på plads næste gang
      todo.aim = todo.fire ? point : { x: point.x + drift.x, z: point.z + drift.z };
      return todo.fire;
    };

    // Den modstander, han kommer for tæt på, hvis han kører lige mod punktet.
    // Er han allerede tæt på, tæller det kun, hvis vejen fører endnu tættere på.
    const inTheWay = (point) =>
      dangers.find((e) => distanceToPath(e, me, point) < Math.min(DANGER, distance(me, e) - 0.5));

    // En halv meter frem og tilbage på tværs af modstanderen, så han er svær at ramme. Har han været
    // for længe det samme sted, bliver han ved til samme side, for ellers koster det liv.
    const jiggle = (enemy) => {
      const across = around(enemy, 1);
      const moved =
        ((me.x - this.turnedFrom.x) * across.x + (me.z - this.turnedFrom.z) * across.z) * this.side;
      // Hjulene skrider, når han vender. Mål først den halve meter fra det sted, hvor han er vendt helt om.
      if (moved < 0) this.turnedFrom = { x: me.x, z: me.z };
      if ((me.still < 6 && moved >= JIGGLE) || (me.blocked && !this.wasBlocked)) {
        this.side = -this.side;
        this.turnedFrom = { x: me.x, z: me.z };
      }
      this.wasBlocked = me.blocked;
    };
    const mix = (a, b) => {
      const length = Math.hypot(a.x + b.x, a.z + b.z) || 1;
      return { x: (a.x + b.x) / length, z: (a.z + b.z) / length };
    };

    // Frem og tilbage foran modstanderen. Med sniper bakker han, til der er 50 meter.
    // Siden tæller dobbelt, så han sætter hårdt af, også når han samtidig skal et andet sted hen.
    const hard = (way) => ({ x: way.x * 2, z: way.z * 2 });
    const dance = (enemy, keepAway = armed) => {
      jiggle(enemy);
      const gap = distance(me, enemy);
      const sideways = around(enemy, this.side);
      if (keepAway && gap > WEAPONS.sniper.range) return goTo(enemy);
      // Når han bakker, er det vigtigst at komme væk. Siden er kun for at være svær at ramme.
      const back = hard(away(enemy));
      const ways =
        keepAway && gap < KEEP_AWAY ? [mix(back, sideways), away(enemy), mix(back, around(enemy, -this.side))] : [];
      ways.push(sideways, around(enemy, -this.side));
      // Ikke ud i stormen, ud til kanten eller hen til en anden modstander
      const open = (way) => {
        const next = { x: me.x + way.x * 4, z: me.z + way.z * 4 };
        return isSafe(next, world, map) && canSee(next) && !inTheWay(next);
      };
      return ways.find(open) || sideways;
    };

    // Kig i alle retninger: først fremad, så bagud til den ene side og den anden.
    // Tre blikke dækker hele vejen rundt.
    const lookAround = (ahead) => {
      const look = this.look;
      const angle = angleTo(ahead) + [0, 1, -1][look.step] * ((Math.PI * 2) / 3);
      const there = Math.abs(turnTo(angle)) < 0.2;
      if (look.step === 0 ? world.time - look.since > AHEAD : there || world.time - look.since > 1) {
        look.step = (look.step + 1) % 3;
        look.since = world.time;
      }
      todo.aim = { x: me.x + Math.cos(angle) * 5, z: me.z + Math.sin(angle) * 5 };
    };

    const attack = (enemy, keepAway = armed) => {
      this.cover = null;
      this.fleeing = false;
      this.hop = null;
      this.peek = null;
      shoot(enemy);
      todo.move = dance(enemy, keepAway);
    };

    // Skyd, mens han kører videre, og sving fra side til side imens
    const shootOnTheMove = (enemy) => {
      shoot(enemy);
      if (!canSee(enemy) || enemy.distance > WEAPONS[me.weapon].range) return;
      jiggle(enemy);
      todo.move = mix(todo.move, hard(around(enemy, this.side)));
    };

    // Ingen at skyde på: gør sniperen klar til næste gang
    // Ikke mens han heler, for det kan afbryde helingen.
    const healing = me.healing || (me.medkits > 0 && (me.hp < LOW_HP || this.recover));
    if (armed && !world.enemies.length && !healing) {
      const own = me.weapons.find((w) => w.id === 'sniper');
      if (me.weapon !== 'sniper') todo.weapon = 'sniper';
      else if (own.ammo === 0) todo.reload = true;
    }
    // Han skyder altid, når han kan se nogen, også på flugt og på vej efter ting
    const alwaysShoot = () => {
      const target = world.enemies.find((e) => e.distance <= WEAPONS[me.weapon].range) || world.enemies[0];
      if (target) shoot(target);
    };

    // En modstander under 30 HP, som et af hans våben kan nå
    const longest = Math.max(0, ...me.weapons.filter((w) => w.ammo + w.reserve > 0).map((w) => WEAPONS[w.id].range));
    const weak = world.enemies.find((e) => e.hp < WEAK_HP && e.distance <= longest);

    // Har han mistet liv siden sidst? Stormen tæller ikke med.
    const hurt = me.hp < this.hp && world.zone.inside;
    this.hp = me.hp;

    // Kill mode: har han en riffel med skud i og mere liv end modstanderen, låser han sig fast,
    // til modstanderen er død, eller han ikke længere har mest liv.
    const rifle = me.weapons.some((w) => w.id === 'rifle' && w.ammo + w.reserve > 0);
    const locked = this.lock && world.enemies.find((e) => e.id === this.lock.id);
    if (locked) this.lock.hp = locked.hp;
    if (this.lock && (!rifle || this.lock.hp >= me.hp || !this.known[this.lock.id])) this.lock = null;
    if (!this.lock && rifle) {
      const target = world.enemies.find((e) => e.hp < me.hp);
      if (target) this.lock = { id: target.id, hp: target.hp };
    }
    const prize = this.lock && world.enemies.find((e) => e.id === this.lock.id);

    // Ud af stormen først
    if (!world.zone.inside) {
      skate(world.zone);
      if (prize) shoot(prize, 'rifle');
      else if (weak || world.enemies[0]) shoot(weak || world.enemies[0]);
      return todo;
    }

    // Kill mode går forud for alt andet
    if (this.lock) {
      this.cover = null;
      this.fleeing = false;
      this.hop = null;
      this.peek = null;
      if (prize) {
        shoot(prize, 'rifle');
        todo.move = prize.distance > WEAPONS.rifle.range ? goTo(prize) : dance(prize, false);
        return todo;
      }
      // Ude af syne: kør hen, hvor han sidst var, medmindre det er ude i stormen
      const last = this.known[this.lock.id];
      if (!inStorm(last)) {
        skate(last);
        alwaysShoot();
        return todo;
      }
      this.lock = null;
    }

    // Er en modstander svag, så glem alt andet
    if (weak) {
      attack(weak);
      return todo;
    }

    // Brug spurt til at komme hurtigere frem, men aldrig mod en modstander.
    // Er radaren klar, bruger han den først. Ellers tjekker han de pladser, han husker.
    const speedUp = (point) => {
      if (me.hp < SMOKE_HP && me.ready.smoke) return; // røgen kommer først
      if (todo.use === 'magnet') return;
      if (me.ready.radar || world.time - this.scanAt < 0.12) return; // vent på svar fra radaren
      if (!me.ready.dash || distance(me, point) <= 7 || !canSee(point) || inTheWay(point)) return;
      todo.use = { id: 'dash', x: point.x, z: point.z };
    };

    // Hvor mange modstandere han kender i retning af punktet
    const crowd = (point) => {
      const way = angleTo(point);
      return dangers.filter((e) => {
        const turn = angleTo(e) - way;
        return Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) < SECTOR;
      }).length;
    };
    // Flugten går i den retning, hvor der er færrest modstandere, og helst om bag en væg.
    // Er der lige mange, vælger han stedet, der er langt fra dem og tæt på ham selv.
    const bestCover = () => {
      const walls = nearest ? coverFrom(nearest, me, world, map) : wallSpots(me, world, map);
      const open = [0, 1, 2, 3, 4, 5, 6, 7]
        .map((i) => ({ x: me.x + Math.cos((i * Math.PI) / 4) * 10, z: me.z + Math.sin((i * Math.PI) / 4) * 10 }))
        .filter((p) => isSafe(p, world, map) && canSee(p));
      const score = (p) => Math.min(100, ...dangers.map((e) => distance(p, e))) - distance(me, p);
      const pick = (spots) =>
        spots
          .filter((p) => distance(me, p) > 5 && !inTheWay(p))
          .sort((a, b) => crowd(a) - crowd(b) || score(b) - score(a))[0];
      return pick(walls) || pick(open) || null;
    };
    const runTo = (spot) => {
      this.cover = spot;
      this.coverSince = world.time;
      this.hop = null;
      this.peek = null;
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
          // Højst en lille omvej, så han ikke flakker rundt
          .filter((p) => distance(me, p) + distance(p, goal) < distance(me, goal) * 1.2)
          .sort((a, b) => distance(me, a) - distance(me, b))[0];
        this.hop = { goal, spot: spot || goal, since: world.time };
      }
      skate(this.hop.spot);
      speedUp(this.hop.spot);
    };

    // Led efter noget langs væggene. Er en modstander i vejen, så om bag en væg.
    const sniperNear = this.sniper && distance(me, this.sniper) < NEAR;
    const hunt = (found) => {
      // En sniper tæt på: direkte derhen, uden om vægge og uden at vige for modstandere
      if (sniperNear && !this.fleeing) {
        this.cover = null;
        this.hop = null;
        skate(this.sniper);
        speedUp(this.sniper);
        // Langsommere det sidste stykke, så han ikke skrider forbi
        if (distance(me, this.sniper) < 3) todo.move = { x: todo.move.x / 2, z: todo.move.z / 2 };
        return;
      }
      if (this.cover) {
        if (distance(me, this.cover) < 1.5 || world.time - this.coverSince > 5) {
          // Videre den anden vej rundt, væk fra modstanderen
          this.cover = null;
          this.fleeing = false;
          if (this.medkit && inTheWay(this.medkit)) this.medkit = null;
          if (this.sniper && inTheWay(this.sniper)) this.sniper = null;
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
      const spot = inTheWay(goal) ? bestCover() : null;
      if (spot) {
        runTo(spot);
        skate(this.cover);
        speedUp(this.cover);
      } else {
        followWalls(goal);
      }
    };

    // Har han mistet liv, stikker han af med det samme. Under 40 HP kaster han også røg.
    const smoke = me.hp < SMOKE_HP && me.ready.smoke;
    const reached = this.cover && distance(me, this.cover) < 1.5;
    // Har han en sniper, og er en modstander under 50 meter væk, søger han også skjul og skyder imens.
    // Kan han ikke komme væk, kæmper han.
    const close = armed && world.enemies[0] && world.enemies[0].distance < CLOSE;

    // Går han i stå under flugten, opgiver han den og kæmper i stedet.
    if (!this.fleeing || Math.hypot(me.vx, me.vz) > 1) this.slowSince = null;
    else if (this.slowSince === null) this.slowSince = world.time;
    else if (world.time - this.slowSince > 0.5) {
      this.fleeing = false;
      this.cover = null;
      this.slowSince = null;
      this.stuckUntil = world.time + 2;
    }
    const canRun = world.time >= this.stuckUntil;
    if (((hurt || close) && !this.fleeing && canRun) || smoke || (this.fleeing && reached && world.enemies.length)) {
      const spot = bestCover();
      if (spot) {
        runTo(spot);
        this.fleeing = true;
      }
    }
    if (smoke) todo.use = 'smoke';
    if (this.fleeing) {
      // Han heler først, når ingen kan ses, for ellers skal han skyde
      if (me.medkits > 0 && me.hp < LOW_HP && !world.enemies.length) todo.heal = true;
      hunt(null);
      alwaysShoot();
      if (smoke) todo.use = 'smoke';
      return todo;
    }

    if (close) {
      attack(world.enemies[0]);
      return todo;
    }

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
      // En sniper tæt på tager han med, også når han mangler liv
      if (me.medkits > 0 || this.cover || sniperNear) {
        if (me.medkits > 0 && !world.enemies.length) todo.heal = true;
        hunt(me.medkits > 0 ? this.sniper : this.medkit);
        if (world.enemies.length) alwaysShoot();
        else if (!this.cover && !sniperNear) lookAround(todo.aim);
        return todo;
      }
      const life = this.medkit || this.sniper;
      if (life) this.peek = null;
      // Hele banen rundt uden at finde noget: find en modstander og en væg
      else if (lapped && this.seen && peekFromWall(this, me, world, todo, skate, shoot, dance)) return todo;
      hunt(life);
      if (this.cover) alwaysShoot();
      else if (world.enemies[0]) shootOnTheMove(world.enemies[0]);
      else lookAround(todo.aim);
      return todo;
    }

    this.peek = null;
    const enemy = world.enemies[0]; // den nærmeste

    // Han har en sniper: gå efter et drab
    if (armed && enemy) {
      attack(enemy);
      return todo;
    }

    // Han kan kun se 45 meter frem. Længere væk bruger han de pladser, han husker:
    // han holder 50 meters afstand og skyder, når radaren lige har fundet modstanderen.
    const prey = dangers.find((e) => !inStorm(e));
    if (armed && prey) {
      this.cover = null;
      this.hop = null;
      const gap = distance(me, prey);
      if (world.time - prey.time < 0.5) shoot({ ...prey, vx: 0, vz: 0, distance: gap });
      else lookAround(prey);
      todo.move = gap > KEEP_AWAY + 5 ? goTo(prey) : dance(prey);
      return todo;
    }

    // Ellers langs væggene efter en sniper, så liv, så et andet våben.
    // Han skyder på dem, han møder, men bliver ved med at køre.
    hunt(this.sniper || this.medkit || this.weapon);
    if (sniperNear || this.cover) alwaysShoot();
    else if (enemy) shootOnTheMove(enemy);
    else lookAround(todo.aim);
    return todo;
  },
};
