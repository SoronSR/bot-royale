export default {
  name: 'Rustflækkeren',
  about: 'Sur hvid kanin med blå bandana og sixpack.',
  color: '#0000ff',
  move: 'wheels',
  abilities: ['blink', 'dash'],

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
    this.attacker = null;
    this.shooters = new Map();
    this.crossfire = false;
    this.hunt = null;
    this.returnAngle = null;
    this.duelId = null;
    this.coverUntil = null;
    this.lastShotAt = null;
    this.firstWeapon = null;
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
    const wheelSpeed = MOVES.wheels.speed;
    const maxStep = wheelSpeed / 16;
    const stepSafe = (from, move, test = safe) => move && test({
      x: from.x + move.x * maxStep,
      z: from.z + move.z * maxStep
    });

    // En væg skal skære linjen mellem punkterne. Uden for synsfeltet
    // og bag en væg er to forskellige ting.
    const walls = this.walls;
    function wallBetween(from, to) {
      return walls.some(wall => {
        let start = 0, end = 1;
        for (const axis of ['x', 'z']) {
          const half = (axis === 'x' ? wall.w : wall.d) / 2;
          const offset = wall[axis] - from[axis];
          const delta = to[axis] - from[axis];
          if (!delta) {
            if (Math.abs(offset) > half) return false;
            continue;
          }
          const a = (offset - half) / delta, b = (offset + half) / delta;
          start = Math.max(start, Math.min(a, b));
          end = Math.min(end, Math.max(a, b));
          if (start > end) return false;
        }
        return true;
      });
    }

    // Find først det indkommende skud, der vil krydse vores hitbox tidligst.
    // Sammenlign også med vores egen bevægelse, når vi allerede er på vej.
    let dodge = null;
    let firstHit = Infinity;
    for (const shot of world.shots) {
      if (returning) break;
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

    // Et træf bagfra giver en retning, også før skytten er i synsfeltet.
    // Husk udgangspunktet, så vores egen bevægelse ikke flytter skudlinjen.
    // Tæl hver identificeret skytte én gang i samme to sekunder som ved modild.
    for (const [id, time] of this.shooters) {
      if (world.time - time > 2) this.shooters.delete(id);
    }
    const identify = attack => {
      const matches = world.enemies.filter(e =>
        this.seenWeapons.get(e.id) === attack.weapon && inLine(e, attack.angle, attack.from)
      );
      if (matches.length === 1) {
        attack.id = matches[0].id;
        this.shooters.set(attack.id, attack.time);
      }
    };
    for (const hit of world.hits) {
      this.attacker = {
        time: world.time, weapon: hit.weapon, angle: hit.angle, from: { x: me.x, z: me.z }
      };
      identify(this.attacker);
    }
    if (this.attacker && world.time - this.attacker.time > 2) this.attacker = null;
    const attack = this.attacker;
    if (!world.hits.length && attack && attack.id == null) identify(attack);

    // Lyden angiver kun et omtrentligt sted. Sammenhold våben og position
    // med de synlige fjenders sigteretning. Det er et skøn over, hvem der skød.
    for (const [id, time] of this.shotAtOthers) {
      if (world.time - time > 3) this.shotAtOthers.delete(id);
    }
    const heard = [];
    let aimedShot = null;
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
      if (!sourceBot) continue;
      if (inLine(me, sourceBot.angle, sourceBot)) {
        if (sourceBot.distance <= this.guns[sourceBot.weapon]?.range) {
          aimedShot = sourceBot;
          this.shooters.set(sourceBot.id, world.time);
        }
        this.shotAtOthers.delete(sourceBot.id);
        continue;
      }
      if (world.enemies.some(e => e.id !== sourceBot.id && inLine(e, sourceBot.angle, sourceBot))) {
        this.shotAtOthers.set(sourceBot.id, world.time);
      }
    }
    if (heard.length || world.enemies.length) {
      this.fights = [...heard, ...world.enemies.map(e => ({ x: e.x, z: e.z }))];
    }

    // Et registreret træf går forud for lyd og synlig sigteretning.
    const shooters = world.enemies.filter(e => this.shooters.has(e.id));
    const crossfire = shooters.length > 1;
    const aggressor = shooters.find(e => e.id === attack?.id) ?? aimedShot ?? shooters[0] ??
      world.enemies.find(e => inLine(me, e.angle, e) && e.distance <= this.guns[e.weapon]?.range);

    // Kun synlige fjender har en kendt sigteretning.
    const behindEnemy = (enemy, point = me) =>
      (point.x - enemy.x) * Math.cos(enemy.angle) + (point.z - enemy.z) * Math.sin(enemy.angle) < 0;

    const huntable = e => e.hp > 0 && (e.hp < me.hp || behindEnemy(e)) && safe(e);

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

    // I kamp vælges et ladt våben inden for rækkevidde før et tomt magasin.
    const available = me.weapons.filter(g => g.ammo > 0 || g.reserve > 0);
    function bestWeapon(enemy) {
      let best = null;
      for (const gun of available) {
        if (enemy && enemy.distance > guns[gun.id].range) continue;
        if (enemy && best && (gun.ammo > 0) !== (best.ammo > 0)) {
          if (gun.ammo > 0) best = gun;
        } else if (!best || better(gun.id, best.id, enemy)) {
          best = gun;
        }
      }
      return best?.id;
    }

    // Tjek både fjenden og det beregnede træfpunkt. En fri skudlinje
    // direkte til fjenden må ikke gå tabt, mens sigtet drejer mod det andet punkt.
    const heldRange = guns[me.weapon].range;
    const candidates = [];
    for (const enemy of world.enemies) {
      const predicted = lead(enemy);
      const clearLead = distance(me, predicted) <= heldRange && canSee(predicted);
      const leadShot = clearLead && inLine(predicted, me.angle);
      const directShot = enemy.distance <= heldRange && inLine(enemy, me.angle);
      const fire = me.canFire && (leadShot || directShot);
      const point = clearLead && (!fire || leadShot) ? predicted : { x: enemy.x, z: enemy.z };
      const id = fire ? me.weapon : bestWeapon(enemy);
      if (!id) continue;
      candidates.push({
        enemy, id, point, fire, back: behindEnemy(enemy),
        critical: shots(id, enemy) <= 2, time: duration(id, enemy)
      });
    }

    // Et klart skud med våbnet i hånden går forud for at skifte våben
    // eller dreje efter en anden. Bevar målrækkefølgen blandt de frie skud.
    const ready = candidates.filter(c => c.fire);
    const options = ready.length ? ready : candidates;
    let focus = null;
    let current = null;
    let shooter = null;
    for (const candidate of options) {
      if (candidate.enemy.id === this.lastShotAt) current = candidate;
      if (candidate.enemy.id === aggressor?.id) shooter = candidate;
      if (!focus || (candidate.critical && !focus.critical)) {
        focus = candidate;
      } else if (candidate.critical === focus.critical) {
        if (!candidate.critical && candidate.back !== focus.back) {
          if (candidate.back) focus = candidate;
        } else if (candidate.enemy.hp < focus.enemy.hp) focus = candidate;
      }
    }
    if (shooter) focus = current && current.time < shooter.time ? current : shooter;
    const weapon = focus?.id ?? bestWeapon(null) ?? me.weapon;
    const target = focus?.enemy;
    // Følg en svagere fjende eller en med ryggen til. Husk kun, hvad vi
    // faktisk har set. Et mål, der er forsvundet, kan aldrig udløse et skud.
    const previous = this.hunt;
    const seen = previous && world.enemies.find(e => e.id === previous.id);
    const quarry = target && huntable(target) ? target :
      (seen && huntable(seen) ? seen : world.enemies.find(huntable));
    let search = null;
    if (quarry) {
      this.hunt = {
        id: quarry.id, x: quarry.x, z: quarry.z, vx: quarry.vx, vz: quarry.vz,
        hp: quarry.hp, back: behindEnemy(quarry), time: world.time, kills: me.kills
      };
    } else if (previous) {
      if (seen || me.kills !== previous.kills || (!previous.back && previous.hp >= me.hp)) {
        this.hunt = null;
      } else {
        // Fortsæt i den sidst observerede bevægelsesretning. Hvis vi er
        // nået foran skønnet, søger vi stadig fremad, aldrig tilbage mod sporet.
        const speed = Math.hypot(previous.vx, previous.vz);
        const dx = speed ? previous.vx / speed : 0;
        const dz = speed ? previous.vz / speed : 0;
        const progress = (me.x - previous.x) * dx + (me.z - previous.z) * dz;
        const ahead = Math.max(speed * (world.time - previous.time), progress + maxStep);
        const point = { x: previous.x + dx * ahead, z: previous.z + dz * ahead };
        if (!safe(point) || (!speed && distance(me, point) <= radius)) this.hunt = null;
        else if (!target && !aggressor && !world.enemies.length) search = point;
      }
    }
    const duel = aggressor ?? quarry ?? (world.enemies.length === 1 ? world.enemies[0] : null);
    const lookForShooter = attack && attack.id == null && !aggressor && !target;

    // Inden for 1,8 m kan vi tage våbnet nu. Inden for 5 m ser vi det
    // hele vejen rundt. Begge afstande er fra BOTS.md.
    const pickupRange = 1.8, nearRange = 5;
    const priority = id => id === 'smg' ? 2 : (id === 'sniper' || id === 'rocket' ? 1 : 0);
    const carried = me.weapons.filter(g => g.id !== 'pistol');
    const needsWeapon = carried.length === 0;
    const slotsFull = carried.length >= 2;
    const spare = carried.filter(g => !priority(g.id))
      .reduce((a, b) => !a || dps(b.id) < dps(a.id) ? b : a, null);
    const hasRocket = carried.some(g => g.id === 'rocket');
    const quiet = !search && !attack && !world.enemies.length && !heard.length && !world.shots.length;

    // Tag det nærmeste første våben. Ved opgraderinger går et våben
    // i opsamlingsafstand forud for et længere væk, også en fjern SMG.
    function preferPickup(item, other) {
      if (!other) return true;
      if (needsWeapon || (item.distance <= pickupRange) !== (other.distance <= pickupRange) ||
          (item.distance <= nearRange) !== (other.distance <= nearRange)) {
        if (item.distance !== other.distance) return item.distance < other.distance;
      }
      const rank = priority(item.what);
      if (rank !== priority(other.what)) return rank > priority(other.what);
      return rank ? item.distance < other.distance : better(item.what, other.what, null);
    }

    let pickup = null;
    for (const item of world.loot) {
      if (!guns[item.what] || item.what === 'pistol' || carried.some(g => g.id === item.what)) continue;
      // Kræv kun ro ved fjerne opgraderinger. Vi kan tage et våben
      // ved stormkanten uden at gå ud efter det.
      if (!needsWeapon && item.distance > nearRange && !quiet) continue;
      if (item.distance > pickupRange && (returning || !safe(item))) continue;

      if (slotsFull) {
        // Behold de foretrukne våben, bortset fra SMG i stedet for raketkaster.
        if (!spare) {
          if (item.what !== 'smg' || !hasRocket) continue;
        } else if (!priority(item.what) && !better(item.what, spare.id, target)) {
          continue;
        }
      } else if (!needsWeapon && item.distance > nearRange &&
                 !priority(item.what) && !better(item.what, weapon, null)) {
        continue;
      }
      if (preferPickup(item, pickup)) pickup = item;
    }

    // Behold kursen mod første våben, når sigtet drejer væk for at skyde.
    // Kun synligt udstyr kan udløse take.
    const remembered = this.firstWeapon;
    if (needsWeapon && pickup) {
      this.firstWeapon = { x: pickup.x, z: pickup.z };
    } else if (!needsWeapon || returning || (remembered && (!safe(remembered) ||
        distance(me, remembered) <= nearRange || Math.abs(turnTo(angleTo(remembered))) <= 2.4 / 2))) {
      this.firstWeapon = null;
    }
    const lootGoal = pickup ?? this.firstWeapon;

    // Med en ledig plads kan vi bede om opsamling og skud samtidig.
    // Ved et bytte må et andet våben tættere på ikke ende i den forkerte plads.
    let equip = weapon;
    if (pickup && pickup.distance <= pickupRange) {
      const closerGun = slotsFull && world.loot.some(item =>
        guns[item.what] && item.distance < pickup.distance);
      const replace = spare?.id ?? 'rocket';
      if (!closerGun && (!slotsFull || me.weapon === replace)) {
        action.take = true;
        equip = me.weapon;
      } else if (!closerGun && !focus?.fire) {
        equip = replace;
      }
    }
    if (equip !== me.weapon) action.weapon = equip;
    else if (!action.take && me.ammo === 0 && !me.reloading) action.reload = true;

    // Tag duellen ved tvivl. Vi kan se våbnet, men ikke modstanderens
    // ammunition eller resterende tid til næste skud.
    function losingDuel(enemy) {
      if (!guns[enemy.weapon]) return false;
      const ours = bestWeapon(enemy);
      if (ours && dps(ours) > dps(enemy.weapon)) return false;
      const theirTime = duration(enemy.weapon, { hp: me.hp, distance: enemy.distance });
      return theirTime < (ours ? duration(ours, enemy) : Infinity);
    }
    const duelId = duel?.id ?? null;
    if (crossfire !== this.crossfire || (!crossfire && duelId !== this.duelId)) {
      this.coverUntil = null;
    }
    this.duelId = duelId;
    this.crossfire = crossfire;

    // Uden en duel kan vi søge mod en fjende med ryggen til eller
    // en, der lige har skudt mod en anden.
    const approach = world.enemies.find(e => safe(e) && behindEnemy(e)) ??
      world.enemies.find(e => safe(e) && this.shotAtOthers.has(e.id));
    const approachId = approach?.id ?? null;
    const avoidFight = !duel && !approach && (heard.length > 0 || world.enemies.length > 1);
    const distanceToFight = point => {
      let nearest = Infinity;
      for (const fight of this.fights) nearest = Math.min(nearest, distance(point, fight));
      return nearest;
    };

    // Vælg kun dækning, hvis selve punktet ved væggen er sikkert.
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

    // Teleportér først. Spurt er kun til dækning og forfølgelse.
    // Blink kan afkortes, mens en spurt skal have plads til alle syv meter.
    const blinkMeters = 9, dashMeters = 7;
    const boostToward = (point, allowDash = false) => {
      const length = distance(me, point);
      if (!length) return null;
      const dir = toward(point);
      for (const id of ['blink', 'dash']) {
        if (!me.ready[id] || (id === 'dash' && !allowDash)) continue;
        const meters = id === 'blink' ? Math.min(blinkMeters, length) : dashMeters;
        const end = { id, x: me.x + meters * dir.x, z: me.z + meters * dir.z };
        if (wallBetween(me, end)) continue;
        if (safe(end)) return end;
        if (returning && distance(end, refuge) < distance(me, refuge) &&
            (!inside(me, zone) || inside(end, zone))) return end;
      }
      return null;
    };

    // Find et punkt i læ på væggens modsatte side af skytten.
    // Tæl kun direkte ruter, så tiden ikke bygger på en ukendt omvej.
    const quickCover = (threats, seconds) => {
      const reach = Math.max(wheelSpeed * seconds, me.ready.blink ? blinkMeters : 0,
        me.ready.dash ? dashMeters : 0);
      const cos = Math.cos(me.angle), sin = Math.sin(me.angle);
      // Ved krydsild vælges den hurtigste dækning, der skærmer mod
      // flest af de identificerede skytter inden for tidsfristen.
      let best = null;
      const consider = (travel, point, boost) => {
        if (travel > seconds) return;
        const blocked = threats.filter(e => wallBetween(point, e)).length;
        if (!blocked) return;
        if (!best || blocked > best.blocked || (blocked === best.blocked && travel < best.travel)) {
          best = { point, boost, blocked, travel };
        }
      };
      for (const enemy of threats) {
        for (const wall of walls) {
          for (const out of ['x', 'z']) {
            const along = out === 'x' ? 'z' : 'x';
            const depth = (out === 'x' ? wall.w : wall.d) / 2;
            const half = (out === 'x' ? wall.d : wall.w) / 2;
            const side = Math.sign(wall[out] - enemy[out]);
            if (Math.abs(wall[out] - enemy[out]) <= depth) continue;
            const face = wall[out] + side * depth;
            const beyond = face + side * radius;
            if (Math.abs(beyond - me[out]) > reach) continue;

            // Projektion af væggens kanter set fra skytten, med plads til hitboxen.
            const scale = (beyond - enemy[out]) / (face - enemy[out]);
            const center = enemy[along] + (wall[along] - enemy[along]) * scale;
            const span = half * scale - radius;
            if (span < 0) continue;
            const offset = Math.max(-span, Math.min(span, me[along] - center));
            const point = { [along]: center + offset, [out]: beyond };
            const meters = distance(me, point);
            if (meters > reach || !safe(point) || !canSee(point)) continue;
            const boost = boostToward(point, true);
            if (boost) {
              consider(0, boost, boost);
              if (best?.boost && best.blocked === threats.length) return best;
            }
            // Hjul kører 5 m/s sidelæns og 8 m/s fremad.
            const dx = point.x - me.x, dz = point.z - me.z;
            const forward = dx * cos + dz * sin;
            const sideways = dz * cos - dx * sin;
            consider(Math.hypot(forward / wheelSpeed, sideways / 5), point, null);
          }
        }
      }
      return best;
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
          if (approach && !behind && behindEnemy(approach) && !behindEnemy(approach, option.corner)) continue;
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

    // Hvis fjenden selv er uden for området, kan vi gå mod den og
    // samtidig overholde campingreglen.
    const mustLeave = behind && (!duel || me.blocked || distance(this.areaStart, duel) <= 5);
    // Samme duel får højst ét sekund i alt til at nå dækning.
    // Et nyt kald til think må ikke starte fristen forfra.
    let cover = null;
    const seekWeapon = lootGoal && !crossfire && !returning && !dodge && safe(lootGoal) &&
      (!behind || distance(this.areaStart, lootGoal) > 5);
    if (seekWeapon) {
      action.move = goTo(lootGoal);
      action.aim = lootGoal;
    } else if (search && !returning && !dodge && !mustLeave && !lookForShooter) {
      action.move = distance(me, search) <= radius ? toward(search) : goTo(search);
      action.aim = search;
    } else if (!returning && !dodge && duel && !mustLeave) {
      if (!behind && (crossfire || (!behindEnemy(duel) && losingDuel(duel)))) {
        this.coverUntil ??= world.time + 1;
        if (world.time < this.coverUntil && !me.blocked) {
          cover = quickCover(crossfire ? shooters : [duel], this.coverUntil - world.time);
        }
        if (!cover) this.coverUntil = world.time;
      }
      action.move = cover ? toward(cover.point) : goTo(duel);
    } else if (!returning && !dodge && walls.length) {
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
    if (!returning && !stepSafe(me, action.move)) {
      delete action.move;
    }

    // Undvig skud, kom ud af stormen og nå dækning uden at opgive et frit skud.
    let boost = cover?.boost;
    const chase = target ?? duel;
    if (returning || dodge || chase || search || lookForShooter || lootGoal) this.returnAngle = null;
    if (returning) {
      boost = boostToward(refuge);
    } else if (dodge) {
      boost = boostToward({ x: me.x + dodge.x * blinkMeters, z: me.z + dodge.z * blinkMeters });
    } else if (!crossfire && !lootGoal && !cover && chase && !mustLeave && (chase.vx || chase.vz) &&
               wallBetween(me, lead(chase))) {
      // Indhent en fjende, der er på vej bag en væg.
      const end = boostToward(chase, true);
      if (end && distance(end, chase) < chase.distance && !wallBetween(end, chase)) boost = end;
    } else if (me.ready.blink && !chase && !search && !lookForShooter && !lootGoal) {
      // Skift retning frem og tilbage mellem kampene. Hold afstand til kendte kampe.
      const angle = this.returnAngle ?? random(0, 2 * Math.PI);
      const meters = random(1, 5);
      const dx = meters * Math.cos(angle), dz = meters * Math.sin(angle);
      const before = distanceToFight(me);
      boost = boostToward({ x: me.x + dx, z: me.z + dz });
      if (avoidFight && boost && distanceToFight(boost) < before) {
        boost = boostToward({ x: me.x - dx, z: me.z - dz });
        if (boost && distanceToFight(boost) < before) boost = null;
      }
      this.returnAngle = boost && this.returnAngle === null ? angleTo(boost) + Math.PI : null;
    }
    if (boost) {
      action.use = boost;
      delete action.move;
    }

    if (target) {
      action.aim = focus.point;
      action.fire = focus.fire;
      if (action.fire) this.lastShotAt = target.id;
    } else {
      this.lastShotAt = null;
      if (lookForShooter) action.aim = attack.angle;
      else if (duel) action.aim = lead(duel);
    }
    return action;
  },
};
