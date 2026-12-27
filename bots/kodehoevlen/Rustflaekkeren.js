export default {
  name: 'Rustflækkeren',
  about: 'En rusten tundåse med en lille raketmotor.',
  color: '#0000ff',
  move: 'walker',
  abilities: ['blink', 'dash', 'magnet'],

  design(kit) {
    const steel = { color: '#b5aca0', metal: 0.72, rough: 0.36 };
    const rust = { color: '#87381c', rough: 0.95 };
    const cream = '#fff0bd';
    const band = (y, r, h, finish) =>
      kit.cylinder({ at: [0, y, 0], r, h, sides: 48, ...finish });

    // Dåsen med ombukkede metalkanter og blå etiket.
    band(0.58, 0.846, 1.08, rust);
    band(0.58, 0.854, 0.82, { color: '#1043aa', rough: 0.68 });
    for (const side of [-1, 1]) {
      band(0.58 + side * 0.52, 0.89, 0.11, steel);
      band(0.58 + side * 0.46, 0.864, 0.036, { color: '#572915' });
      band(0.58 + side * 0.37, 0.859, 0.035, { color: cream });
    }

    // TUN følger dåsens runding på begge sider.
    const letters = [
      [[-14,16],[14,16],[14,9],[4,9],[4,-16],[-4,-16],[-4,9],[-14,9]],
      [[-14,16],[-6,16],[-6,-7],[0,-10],[6,-7],[6,16],[14,16],[14,-10],[7,-16],[-7,-16],[-14,-10]],
      [[-14,-16],[-14,16],[-6,16],[6,-2],[6,16],[14,16],[14,-16],[6,-16],[-6,2],[-6,-16]]
    ];
    for (const face of [0, 180]) {
      letters.forEach((shape, i) => {
        const angle = face + (i - 1) * 24;
        const a = angle * Math.PI / 180;
        kit.plate({
          at: [0.86 * Math.sin(a), 0.695, 0.86 * Math.cos(a)], turn: [0, angle, 0],
          points: shape.map(([x, y]) => [x / 100, y / 100]), thick: 0.018, color: cream
        });
      });
      if (face === 180) continue; // På bagsiden sidder motoren under teksten.
      const label = kit.group({ turn: [0, face, 0] });
      kit.plate({
        in: label, at: [0, 0.393, 0.858], color: cream, thick: 0.018,
        points: [[-0.31,0.1],[-0.18,0.025],[-0.02,0.082],[0.02,0.127],[0.085,0.08],
          [0.215,0.052],[0.31,0],[0.18,-0.063],[0.03,-0.08],[-0.18,-0.025],[-0.31,-0.1],[-0.27,0]]
      });
      kit.ball({ in: label, at: [0.197, 0.409, 0.874], r: 0.019, color: '#102242' });
    }

    // Motorens lokale y-akse peger bagud langs dåsens negative z-akse.
    const motor = kit.group({ at: [0, 0.31, -0.8], turn: [-90, 0, 0] });
    const iron = { in: motor, color: '#303b4b', metal: 0.85, rough: 0.36 };
    kit.cylinder({ ...iron, at: [0, 0.045, 0], r: 0.224, h: 0.118, sides: 10 });
    kit.lathe({ in: motor, ...steel, points: [
      [0.19,0.095],[0.19,0.13],[0.16,0.14],[0.16,0.24],
      [0.18,0.25],[0.18,0.28],[0.12,0.32],[0.12,0.36]
    ] });
    kit.cylinder({ ...iron, at: [0,0.19,0], r: 0.166, h: 0.078, sides: 24, color: '#cd5521' });
    for (const side of [-1, 1]) {
      kit.tube({ ...iron, r: 0.026, color: '#e48b42', points: [
        [side * 0.32,-0.05,0.06], [side * 0.32,0.09,0.06],
        [side * 0.25,0.19,0.06], [side * 0.14,0.19,0.06]
      ] });
    }
    kit.cylinder({ in: motor, at: [0,0.34,0], r: 0.131, h: 0.043, sides: 24, color: '#36ceff', glow: 1.4 });
    kit.lathe({ ...iron, points: [[0.109,0.35],[0.14,0.44],[0.204,0.54],[0.17,0.54],[0.11,0.43]] });
    kit.lathe({ in: motor, ...steel, points: [[0.19,0.515],[0.214,0.53],[0.214,0.56],[0.17,0.56],[0.17,0.52]] });
    kit.cylinder({ ...iron, at: [0,0.523,0], r: 0.175, h: 0.04, sides: 24, color: '#101622' });
    kit.cylinder({ in: motor, at: [0,0.544,0], r: 0.12, h: 0.009, sides: 24, color: '#288dff', glow: 1.5 });

    // Strålen ligger inde i dysen i hvile og pulserer ud bagud under kørsel.
    const jet = kit.group({ in: motor, at: [0,0.27,0], bob: { by: 0.34, speed: 32, when: 'walk' } });
    kit.cone({ in: jet, r: 0.114, h: 0.55, sides: 16, color: '#a8faff', glow: 2.4 });
    for (const side of [-1, 1]) {
      kit.cone({ in: jet, at: [side * 0.084,0.06,0], r: 0.055, h: 0.38, sides: 10,
        turn: [0,0,side * 7], color: '#138cff', glow: 1.8 });
    }

    // Synlige stykker tun under et halvt åbent låg.
    band(1.13, 0.793, 0.05, { color: '#77392f' });
    for (const [x, z, size, angle] of [
      [-0.46,0.04,0.26,22],[0.46,0.03,0.25,-15],[0,0.04,0.26,13],
      [-0.32,0.4,0.24,-20],[0.12,0.48,0.26,24],[0.48,0.34,0.16,18]
    ]) {
      kit.box({ at: [x,1.155,z], size: [size * 1.67,0.145,size * 1.28],
        round: 0.058, turn: [0,angle,0], color: angle > 20 ? '#ee997a' : '#cf7059' });
    }
    const lid = kit.group({ at: [0,1.72,-0.29], turn: [-48,0,0] });
    for (const [r, h, color] of [
      [0.79,0.044,'#994221'],[0.752,0.061,'#bdb39d'],[0.669,0.069,'#686459'],
      [0.639,0.078,'#d4c8ad'],[0.51,0.084,'#a29781'],[0.483,0.092,'#c7bca4']
    ]) {
      kit.cylinder({ in: lid, ...steel, r, h, color, sides: 48 });
    }
    kit.tube({ in: lid, ...steel, r: 0.056, points: [
      [0,0.104,0.45],[-0.15,0.104,0.34],[-0.165,0.104,0.04],[0,0.104,-0.06],
      [0.165,0.104,0.04],[0.15,0.104,0.34],[0,0.104,0.45]
    ] });
    kit.cylinder({ in: lid, at: [0,0.127,0.46], r: 0.078, h: 0.064, ...steel });

    // Rustpletter med lyse kanter og mørke, ujævne kerner.
    for (const [angle, y, w, h] of [
      [-15,1.05,0.13,0.078],[32,0.14,0.12,0.09],[-42,0.29,0.08,0.18],
      [46,0.9,0.11,0.19],[54,0.71,0.046,0.08],[78,0.31,0.16,0.17],
      [87,0.53,0.053,0.08],[112,1.01,0.15,0.11],[139,0.37,0.09,0.14],
      [178,0.12,0.17,0.06],[217,0.95,0.12,0.14],[245,0.55,0.15,0.21],
      [255,0.33,0.07,0.09],[282,0.16,0.14,0.12],[304,0.91,0.12,0.18]
    ]) {
      const a = angle * Math.PI / 180;
      for (const inner of [false, true]) {
        const d = (y < 0.2 || y > 1 ? 0.872 : 0.85) + (inner ? 0.014 : 0);
        const scale = inner ? 0.73 : 1;
        kit.ball({ at: [d * Math.sin(a), y + (inner ? 0.014 : 0), d * Math.cos(a)],
          r: 1, stretch: [w * scale,h * scale,0.03], turn: [0,angle,angle % 38 - 19],
          color: inner ? '#702a12' : '#d36b24', rough: 1 });
      }
    }
  },

  start(me, map) {
    this.celebratedKills = me.kills ?? 0;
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
    this.focus = null;
    this.weaponGoal = null;
    this.seenWeapons = new Map();
    // Våbnenes faste tal fra BOTS.md. Hagl og raketter er angivet
    // ved fuld træffer. Det er spillet, der afgør den faktiske skade.
    this.weaponRank = { sniper: 6, rifle: 5, smg: 4, shotgun: 3, pistol: 2, rocket: 1 };
    this.guns = {
      pistol:  { damage: 12,    rate: 3.3, range: 34 },
      smg:     { damage: 8,     rate: 10,  range: 30 },
      shotgun: { damage: 9 * 7, rate: 1.1, range: 15 },
      rifle:   { damage: 17,    rate: 5,   range: 50 },
      sniper:  { damage: 40,    rate: 0.6, range: 80 },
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
    const walkSpeed = MOVES.walker.speed;
    const maxStep = walkSpeed / 16;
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
    let incoming = false;
    let firstHit = Infinity;
    for (const shot of world.shots) {
      const dx = me.x - shot.x, dz = me.z - shot.z;
      const vx = shot.vx - me.vx, vz = shot.vz - me.vz;
      const speed = Math.hypot(vx, vz);
      if (!speed) continue;
      const time = (dx * vx + dz * vz) / (speed * speed);
      if (time <= 0 || time >= firstHit) continue;
      const offset = (dz * vx - dx * vz) / speed;
      if (Math.abs(offset) > (shot.rocket ? 4 : radius)) continue;
      incoming = true;
      if (returning) break;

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
    const locked = world.enemies.find(e => e.id === this.focus?.id && e.hp > 0);
    const shooters = world.enemies.filter(e => this.shooters.has(e.id));
    const crossfire = shooters.length > 1;
    const aggressor = shooters.find(e => e.id === attack?.id) ??
      shooters.find(e => e.id === locked?.id) ?? aimedShot ?? shooters[0] ??
      world.enemies.find(e => inLine(me, e.angle, e) && e.distance <= this.guns[e.weapon]?.range);

    // Kun synlige fjender har en kendt sigteretning.
    const behindEnemy = (enemy, point = me) =>
      (point.x - enemy.x) * Math.cos(enemy.angle) + (point.z - enemy.z) * Math.sin(enemy.angle) < 0;

    const startHunt = e => e.hp > 0 && (e.hp < me.hp || behindEnemy(e)) && safe(e);

    // Samme prioritet ved våbenvalg, opsamling og udskiftning.
    const rank = this.weaponRank;
    // Skade og skudhastighed bruges stadig til at vurdere duellen.
    const guns = this.guns;
    const dps = id => guns[id].damage * guns[id].rate;
    const shots = (id, enemy) => Math.ceil(enemy.hp / guns[id].damage);
    function duration(id, enemy) {
      if (!enemy) return 0;
      if (enemy.distance > guns[id].range) return Infinity;
      return (shots(id, enemy) - 1) / guns[id].rate;
    }
    // I kamp vælges et ladt våben inden for rækkevidde før et tomt magasin.
    const available = me.weapons.filter(g => g.ammo > 0 || g.reserve > 0);
    const loaded = new Set(available.filter(g => g.ammo > 0).map(g => g.id));
    if (me.reloading || me.ammo === 0) loaded.delete(me.weapon);
    function bestWeapon(enemy) {
      let best = null;
      for (const gun of available) {
        if (enemy && enemy.distance > guns[gun.id].range) continue;
        if (enemy && best && loaded.has(gun.id) !== loaded.has(best.id)) {
          if (loaded.has(gun.id)) best = gun;
        } else if (!best || rank[gun.id] > rank[best.id]) {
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
      if (enemy.hp <= 0) continue;
      const predicted = lead(enemy);
      const clearLead = distance(me, predicted) <= heldRange && canSee(predicted);
      const leadShot = clearLead && inLine(predicted, me.angle);
      const directShot = enemy.distance <= heldRange && inLine(enemy, me.angle);
      const aligned = loaded.has(me.weapon) && (leadShot || directShot);
      // Tag det frie skud nu. Mellem skud kan et bedre våben vælges.
      const id = aligned && me.canFire ? me.weapon : bestWeapon(enemy);
      if (!id) continue;
      // Hold aftrækkeren inde, når vi beholder våbnet og har en fri skudlinje.
      const fire = aligned && id === me.weapon;
      const point = clearLead && (!fire || leadShot) ? predicted : { x: enemy.x, z: enemy.z };
      candidates.push({
        enemy, id, point, fire, back: behindEnemy(enemy),
        critical: shots(id, enemy) <= 2, time: duration(id, enemy)
      });
    }

    // Ved første kontakt går et frit skud forud for våbenskift og genladning.
    const ready = candidates.filter(c => c.fire);
    const armed = candidates.filter(c => loaded.has(c.id));
    const options = ready.length ? ready : armed.length ? armed : candidates;
    let focus = null;
    for (const candidate of options) {
      if (!focus || (candidate.critical && !focus.critical)) {
        focus = candidate;
      } else if (candidate.critical === focus.critical) {
        if (!candidate.critical && candidate.back !== focus.back) {
          if (candidate.back) focus = candidate;
        } else if (candidate.enemy.hp < focus.enemy.hp) focus = candidate;
      }
    }
    // Lavere HP eller ryggen til starter jagten. En ændring i HP under
    // jagten må ikke få os til at slippe et levende mål i sikker zone.
    const previous = this.hunt;
    const seen = previous && world.enemies.find(e => e.id === previous.id);
    const tracked = seen && seen.hp > 0 && safe(seen) ? seen : null;
    // Husk duellen fra første sigte, også under vendinger og mellem skud.
    // En anden fjende på skudlinjen kan rammes uden at overtage fokus.
    const opening = focus?.fire ? focus : null;
    const current = candidates.find(c => c.enemy.id === locked?.id);
    const shooter = candidates.find(c => c.enemy.id === aggressor?.id);
    const hunted = options.find(c => c.enemy.id === tracked?.id);
    focus = current ?? hunted ?? focus;
    if (shooter && (!current || (this.shooters.has(shooter.enemy.id) && shooter.time <= current.time))) {
      focus = shooter;
    }
    const shot = focus?.fire ? focus : me.canFire ? opening : null;
    const weapon = shot ? me.weapon : focus?.id ?? bestWeapon(null) ?? me.weapon;
    const target = focus?.enemy;
    // Et forsvundet mål kan give en søgeretning, aldrig et skud.
    const huntTarget = target ?? world.enemies.find(startHunt);
    const quarry = tracked ?? (huntTarget && startHunt(huntTarget) ? huntTarget : null);
    let search = null;
    if (quarry) {
      this.hunt = {
        id: quarry.id, x: quarry.x, z: quarry.z, vx: quarry.vx, vz: quarry.vz,
        time: world.time, kills: me.kills
      };
    } else if (previous) {
      if (seen || me.kills !== previous.kills) {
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
    const opponent = target ?? locked ?? duel;
    if (opponent) {
      this.focus = { id: opponent.id, x: opponent.x, z: opponent.z, kills: me.kills };
    } else if (this.focus && (me.kills !== this.focus.kills || distance(me, this.focus) <= radius ||
               inLine(this.focus, me.angle))) {
      // Vi har kigget tilbage på det sidst sete sted uden at genfinde fjenden.
      this.focus = null;
    }

    // Inden for 1,8 m kan vi tage udstyret nu. Inden for 5 m ser vi det
    // hele vejen rundt. Begge afstande er fra BOTS.md.
    const pickupRange = 1.8, nearRange = 5, magnetRange = 12;
    const carried = me.weapons.filter(g => g.id !== 'pistol');
    const slotsFull = carried.length >= 2;
    const hasSniper = carried.some(g => g.id === 'sniper');
    const spare = carried.reduce((a, b) => !a || rank[b.id] < rank[a.id] ? b : a, null);
    const underFire = incoming || !!attack || this.shooters.size > 0;
    const quiet = !search && !underFire && !this.shotAtOthers.size &&
      !world.enemies.length && !heard.length && !world.shots.length;

    // Saml op i forbifarten. Ved samme mulighed gælder våbenrækkefølgen.
    function preferPickup(item, other) {
      if (!other) return true;
      if ((item.distance <= pickupRange) !== (other.distance <= pickupRange)) {
        return item.distance <= pickupRange;
      }
      if (item.what === other.what) return item.distance < other.distance;
      if (item.what === 'medkit' || other.what === 'medkit') {
        if (item.what === 'sniper' || other.what === 'sniper') return item.what === 'sniper';
        return item.distance < other.distance;
      }
      return rank[item.what] > rank[other.what];
    }

    let pickup = null;
    let pullSniper = false;
    let pullOther = false;
    const nearby = [];
    for (const item of world.loot) {
      const medkit = item.what === 'medkit';
      if (!medkit && (!guns[item.what] || item.what === 'pistol')) continue;
      if (item.what === 'sniper' && hasSniper) continue;
      const canPull = me.ready.magnet && item.distance > pickupRange && item.distance <= magnetRange;
      // Magneten kan hente snigskytteriflen over stormkanten uden at vi går derud.
      if (item.what === 'sniper' && canPull) pullSniper = true;
      // Udstyr ved stormkanten kan tages uden at bevæge os ud efter det.
      if (item.distance > pickupRange && (returning || !safe(item))) continue;
      // Under beskydning accepterer vi kun kasser under to meter væk.
      // Vi skal stadig helt ind på 1,8 m, før spillet kan samle dem op.
      if (medkit && underFire && item.distance >= 2) continue;
      const seekKit = medkit && (item.distance < 2 || (!underFire && !search && !duel));
      // Førstehjælp optager ingen våbenplads.
      if (!medkit && slotsFull) {
        if (carried.some(g => g.id === item.what)) continue;
        if (rank[item.what] <= rank[spare.id]) continue;
      }
      if (canPull && item.what !== 'sniper') pullOther = true;
      if (!quiet && !seekKit && item.distance > nearRange) continue;
      if (!quiet && !seekKit && item.distance > pickupRange) nearby.push(item);
      else if (preferPickup(item, pickup)) pickup = item;
    }

    // Glem våbenruten ved kontakt, så den ikke trækker os ud af dækning.
    const remembered = this.weaponGoal;
    if (!quiet || returning || slotsFull || pickup?.what === 'medkit' || pickup?.distance <= pickupRange) {
      this.weaponGoal = null;
    } else if (pickup) {
      this.weaponGoal = { x: pickup.x, z: pickup.z, count: carried.length };
    } else if (remembered && (remembered.count !== carried.length || !safe(remembered) ||
        distance(me, remembered) <= nearRange || Math.abs(turnTo(angleTo(remembered))) <= 2.4 / 2)) {
      this.weaponGoal = null;
    }
    const seekMedkit = pickup?.what === 'medkit' && pickup.distance > pickupRange;
    const lootGoal = !returning && (quiet || seekMedkit) ? (pickup ?? this.weaponGoal) : null;

    // Med en ledig plads kan vi bede om opsamling og skud samtidig.
    // Ved et bytte må et andet våben tættere på ikke ende i den forkerte plads.
    let equip = weapon;
    const preparingShot = target && (weapon !== me.weapon || me.ammo === 0);
    if (pickup && pickup.distance <= pickupRange && !preparingShot) {
      const closerGun = slotsFull && world.loot.some(item =>
        guns[item.what] && item.distance < pickup.distance);
      if (!closerGun) {
        if (pickup.what === 'medkit' || !slotsFull) {
          action.take = true;
        } else if (!shot) {
          const replace = spare.id;
          if (me.weapon === replace) action.take = true;
          else if (!target) equip = replace;
        }
      }
      if (action.take) equip = me.weapon;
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

    // Teleportér først. Brug spurt til dækning, forfølgelse eller snigskytteriflen.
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
      const reach = Math.max(walkSpeed * seconds, me.ready.blink ? blinkMeters : 0,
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
            // Gang er 4 m/s sidelæns og 6 m/s fremad.
            const dx = point.x - me.x, dz = point.z - me.z;
            const forward = dx * cos + dz * sin;
            const sideways = dz * cos - dx * sin;
            consider(Math.hypot(forward / walkSpeed, sideways / 4), point, null);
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
    const seekLoot = lootGoal && !crossfire && !returning && !dodge && safe(lootGoal) &&
      (!behind || distance(this.areaStart, lootGoal) > 5);
    if (seekLoot) {
      action.move = goTo(lootGoal);
      action.aim = lootGoal;
    } else if (search && !returning && !dodge && !mustLeave && !lookForShooter) {
      action.move = distance(me, search) <= radius ? toward(search) : goTo(search);
      action.aim = search;
    } else if (!returning && !dodge && duel && !mustLeave) {
      const keepChasing = duel.id === tracked?.id && me.hp <= duel.hp;
      const seekCover = crossfire || (!keepChasing && !behindEnemy(duel) && losingDuel(duel));
      if (!behind && seekCover) {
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

    // Ved kontakt følger vi den valgte rute. Udstyr lidt ved siden af
    // kan nås ved at forskyde passagen højst ét normalt skridt sidelæns.
    let passing = null;
    if (nearby.length && !pickup && action.move && !crossfire && !cover && !dodge &&
        !returning && !behind && this.shooters.size < 2) {
      const speed = Math.hypot(action.move.x, action.move.z);
      if (speed > 0) {
        const ux = action.move.x / speed, uz = action.move.z / speed;
        for (const item of nearby) {
          const dx = item.x - me.x, dz = item.z - me.z;
          const along = dx * ux + dz * uz;
          const side = dz * ux - dx * uz;
          if (along <= 0 || Math.abs(side) > pickupRange + maxStep) continue;
          if (avoidFight && distanceToFight(item) < distanceToFight(me)) continue;
          if (passing && !preferPickup(item, passing.item)) continue;
          const gap = Math.max(0, Math.abs(side) - (pickupRange - maxStep));
          const shift = Math.sign(side) * Math.min(maxStep, gap);
          const ahead = Math.max(along, pickupRange);
          const point = { x: me.x + ux * ahead - uz * shift, z: me.z + uz * ahead + ux * shift };
          if (!safe(point) || wallBetween(me, point)) continue;
          passing = { item, point };
        }
        if (passing) {
          const dir = toward(passing.point);
          action.move = { x: dir.x * speed, z: dir.z * speed };
        }
      }
    }

    // Afbryd førstehjælp allerede mens vi drejer sigtet mod målet.
    if (me.hp < 100 && (me.medkits > 0 || me.healing) && !underFire && !target) {
      action.heal = true;
    }

    // Undvig skud, kom ud af stormen og nå dækning uden at opgive et frit skud.
    let boost = cover?.boost;
    const chase = target ?? duel;
    const collecting = lootGoal || passing || pickup;
    // Gem magneten til snigskytteriflen, mens vi nærmer os den.
    const seekingSniper = seekLoot && pickup?.what === 'sniper';
    const pullLoot = pullSniper || (pullOther && !seekingSniper);
    if (returning || dodge || this.focus || search || lookForShooter || collecting) this.returnAngle = null;
    if (returning) {
      boost = boostToward(refuge);
    } else if (dodge) {
      boost = boostToward({ x: me.x + dodge.x * blinkMeters, z: me.z + dodge.z * blinkMeters });
    } else if (seekingSniper && !pullSniper && pickup.distance > pickupRange + maxStep) {
      // Lad Magnet hente riflen, hvis den kan nå. Ellers må en spurt
      // højst føre os så langt forbi, at vi stadig kan samle riflen op.
      const canDash = pickup.distance + pickupRange >= dashMeters;
      boost = boostToward(pickup, canDash);
    } else if (!pullSniper && !crossfire && !collecting && !cover && chase && !mustLeave && (chase.vx || chase.vz) &&
               wallBetween(me, lead(chase))) {
      // Indhent en fjende, der er på vej bag en væg.
      const end = boostToward(chase, true);
      if (end && distance(end, chase) < chase.distance && !wallBetween(end, chase)) boost = end;
    } else if (me.ready.blink && !this.focus && !search && !lookForShooter && !collecting && !pullLoot && !action.heal) {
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
    } else if (pullLoot) {
      action.use = 'magnet';
    }

    // Gå og sigt uafhængigt. Sæt sigtet til sidst, også efter blink og spurt.
    // Kun en synlig fjende på skudlinjen kan udløse et skud.
    if (focus) {
      action.aim = shot?.point ?? focus.point;
      action.fire = !!shot;
    } else if (lookForShooter) action.aim = attack.angle;
    else if (opponent) action.aim = lead(opponent);
    else if (search) action.aim = search;
    else if (this.focus) action.aim = { x: this.focus.x, z: this.focus.z };
    // Ét nyt drab pr. taleboble, også hvis flere registreres samtidig.
    if (me.kills > this.celebratedKills) {
      const lines = ['Læg dig, nob', 'Haha. fuck du stinker', 'Hahah kæmpe noob jo', 'DØ'];
      const index = Math.floor(random(0, lines.length));
      action.say = lines[Math.min(index, lines.length - 1)];
      this.celebratedKills++;
    }
    return action;
  },
};
