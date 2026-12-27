// Vampyren: lander midt i våbnene, trækker dem til sig, kravler uden om skud og går tæt på.
// Den healer kun med de medkits, den har fundet.

// Hvor godt et våben er på en afstand. Højere er bedre
const POWER = {
  pistol: (d) => (d < 30 ? 30 : 5),
  smg: (d) => (d < 9 ? 72 : d < 18 ? 50 : d < 28 ? 25 : 0),
  shotgun: (d) => (d < 5 ? 85 : d < 9 ? 55 : d < 13 ? 25 : 0),
  rifle: (d) => (d < 30 ? 75 : d < 46 ? 50 : 0),
  sniper: (d) => (d < 8 ? 25 : d < 70 ? 45 : 0),
  rocket: (d) => (d < 6 ? 0 : d < 22 ? 46 : d < 38 ? 20 : 0),
};
// En god afstand til hvert våben. I kamp går den dobbelt så tæt på, så skuddene er svære at nå at undvige
const RANGE = { pistol: 12, smg: 7, shotgun: 4, rifle: 17, sniper: 26, rocket: 13 };
// Hvor gerne den vil have hvert våben
const WANT = { rifle: 10, smg: 8, shotgun: 6, sniper: 5, rocket: 4 };

// Hvor meget den går efter svage fjender, og efter fjender, der har travlt med en anden
const WEAK = 0.12,
  BUSY = 3;
// To, der slås, holder den afstand til, indtil en af dem er nede på så mange HP. Så går den efter den svage
const RIPE = 45;

// Så mange sekunder før campingstraffen begynder den at flytte sig
const MOVE = 2;

// Rammer linjen fra a til b en væg?
function crosses(a, b, w, grow = 0) {
  let from = 0,
    to = 1;
  for (const [p, q, mid, size] of [
    [a.x, b.x, w.x, w.w],
    [a.z, b.z, w.z, w.d],
  ]) {
    const low = mid - size / 2 - grow,
      high = mid + size / 2 + grow,
      d = q - p;
    if (Math.abs(d) < 1e-6) {
      if (p < low || p > high) return false;
      continue;
    }
    const t1 = (low - p) / d,
      t2 = (high - p) / d;
    from = Math.max(from, Math.min(t1, t2));
    to = Math.min(to, Math.max(t1, t2));
    if (from > to) return false;
  }
  return true;
}
const add = (a, b, k = 1) => ({ x: a.x + b.x * k, z: a.z + b.z * k });
// Peger a mod b?
const faces = (a, b) => Math.abs(turnTo(angleTo(b, a), a.angle)) < 0.35;
// En dobbeltgænger går altid lige frem med farten 5
const fake = (e) => Math.abs(Math.hypot(e.vx, e.vz) - 5) < 0.02 && Math.abs(turnTo(Math.atan2(e.vz, e.vx), e.angle)) < 0.03;
const unit = (v) => {
  const l = Math.hypot(v.x, v.z);
  return l > 1 ? { x: v.x / l, z: v.z / l } : v;
};

export default {
  name: 'Vampyren',
  about: 'Slår igen, forsvinder i mørket og kommer tilbage med mere liv',
  color: '#c1121f',
  move: 'spider',
  abilities: ['magnet', 'dash', 'blink'],

  design(kit) {
    const black = '#17131f',
      suit = '#2a2335',
      red = '#c1121f',
      skin = '#dcd6e8',
      eye = '#ff1e2d',
      gold = '#e0b13c';

    // ben, der går
    for (const s of [-1, 1]) {
      const leg = kit.group({ at: [0.15 * s, 0.76, 0], swing: { axis: 'x', deg: 28 * s, speed: 2, when: 'walk' } });
      kit.capsule({ in: leg, r: 0.105, h: 0.46, at: [0, -0.34, 0], color: suit });
      kit.box({ in: leg, size: [0.2, 0.13, 0.36], round: 0.05, at: [0, -0.69, 0.06], color: black, rough: 0.2 });
    }

    // krop med rød vest, guldknapper og sløjfe
    kit.lathe({ points: [[0.01, 0.68], [0.25, 0.7], [0.24, 0.9], [0.31, 1.22], [0.24, 1.37], [0.08, 1.42]], stretch: [1, 1, 0.75], color: suit });
    kit.plate({ points: [[-0.15, 1.34], [0.15, 1.34], [0.13, 0.9], [0, 0.78], [-0.13, 0.9]], thick: 0.06, at: [0, 0, 0.215], color: red, rough: 0.35 });
    for (const y of [0.95, 1.07, 1.19]) kit.ball({ r: 0.024, at: [0, y, 0.26], color: gold, metal: 1, rough: 0.2 });
    for (const s of [-1, 1]) kit.cone({ r: 0.07, h: 0.13, sides: 4, at: [0.07 * s, 1.35, 0.25], turn: [0, 0, 90 * s], color: black });
    kit.crystal({ r: 0.05, faces: 8, at: [0, 1.35, 0.28], color: eye, glow: 0.7 });

    // arme
    for (const s of [-1, 1]) {
      kit.ball({ r: 0.13, at: [0.34 * s, 1.27, 0], color: suit });
      kit.capsule({ r: 0.085, h: 0.32, at: [0.42 * s, 1.08, 0.08], turn: [-25, 0, 14 * s], color: suit });
      kit.capsule({ r: 0.07, h: 0.2, at: [0.46 * s, 0.94, 0.24], turn: [75, 0, 0], color: suit });
      kit.ball({ r: 0.08, at: [0.46 * s, 0.95, 0.4], color: skin });
    }

    // kappe med flagermuseflige: sort udenpå, rød indeni
    const cape = kit.group({ at: [0, 1.38, -0.2], turn: [9, 0, 0], swing: { axis: 'x', deg: 5, speed: 0.7 } });
    const wing = [[-0.24, 0], [0.24, 0], [0.6, -0.42], [0.9, -1.12], [0.62, -0.98], [0.42, -1.24], [0.21, -1.02], [0, -1.28], [-0.21, -1.02], [-0.42, -1.24], [-0.62, -0.98], [-0.9, -1.12], [-0.6, -0.42]];
    kit.plate({ in: cape, points: wing, thick: 0.04, at: [0, 0, -0.04], color: black, rough: 0.7 });
    kit.plate({ in: cape, points: wing.map(([x, y]) => [x * 0.94, y * 0.95]), thick: 0.03, at: [0, -0.02, 0], color: red, rough: 0.5 });

    // høj krave
    for (const s of [-1, 1]) {
      const collar = [[0.04 * s, 0], [0.3 * s, 0.02], [0.44 * s, 0.4], [0.2 * s, 0.2]];
      kit.plate({ points: collar, thick: 0.05, at: [0, 1.35, -0.17], turn: [0, -18 * s, 0], color: black });
      kit.plate({ points: collar.map(([x, y]) => [x * 0.9, y * 0.88]), thick: 0.03, at: [0, 1.36, -0.13], turn: [0, -18 * s, 0], color: red });
    }

    // hoved med hår, spidse ører, røde øjne og hugtænder
    const head = kit.group({ at: [0, 1.64, 0.02] });
    kit.ball({ in: head, r: 0.225, stretch: [0.92, 1.12, 0.95], color: skin, rough: 0.5 });
    kit.ball({ in: head, r: 0.235, at: [0, 0.075, -0.045], stretch: [0.95, 1.02, 0.95], color: black, rough: 0.2 });
    kit.cone({ in: head, r: 0.075, h: 0.17, sides: 3, at: [0, 0.14, 0.165], turn: [155, 0, 0], color: black, rough: 0.2 });
    for (const s of [-1, 1]) {
      kit.cone({ in: head, r: 0.05, h: 0.2, sides: 8, at: [0.225 * s, 0.03, 0], turn: [0, 0, -38 * s], color: skin });
      kit.ball({ in: head, r: 0.042, at: [0.085 * s, 0.0, 0.198], stretch: [1.3, 0.7, 0.6], color: eye, glow: 0.9 });
      kit.box({ in: head, size: [0.11, 0.025, 0.04], at: [0.085 * s, 0.052, 0.21], turn: [0, 0, 20 * s], color: black });
      kit.cone({ in: head, r: 0.017, h: 0.075, sides: 8, at: [0.042 * s, -0.145, 0.19], turn: [180, 0, 0], color: '#ffffff', glow: 0.4 });
    }
    kit.box({ in: head, size: [0.13, 0.022, 0.03], at: [0, -0.105, 0.195], color: '#5c0a14' });

    kit.gun(0.46, 0.97, 0.45);
  },

  // Banen er ens fra fire sider. Vælg et af de fire steder, hvor magneten når flest ting
  drop(map) {
    const [x, z] = map.sides === 8 ? [24, 13] : [17, 28];
    return [{ x, z }, { x: -z, z: x }, { x: -x, z: -z }, { x: z, z: -x }][Math.floor(random(0, 4))];
  },

  start(me, map) {
    this.walls = map.walls;
    this.size = map.size;
    this.foes = new Map(); // hvordan hver fjende plejer at bevæge sig
    this.seen = new Map(); // ting på jorden, den kan huske
    this.side = 1;
    this.turnAt = 0;
    this.hitAt = -9;
    this.hitFrom = 0;
    this.threat = null; // det sted, den sidst så en fjende
    this.prey = null;
    this.hide = null;
    this.hideUntil = 0;
    this.goal = null;
    this.goalUntil = 0;
    this.camp = { x: me.x, z: me.z }; // her startede uret for camping
    this.exit = null;
    this.deal = null; // det våben, den er ved at bytte sig til
    this.nope = new Set(); // våben, den ikke kunne få fat i
  },

  think(me, world) {
    const now = world.time,
      out = {};
    this.x = me.x;
    this.z = me.z;
    this.remember(me, world);
    if (world.hits.length) {
      const h = world.hits[world.hits.length - 1];
      this.hitAt = now;
      this.hitFrom = h.angle;
      if (!world.enemies.length) this.threat = { x: me.x + Math.cos(h.angle) * 15, z: me.z + Math.sin(h.angle) * 15, at: now };
    }

    // Dobbeltgængere er kun gode til at vise, hvor ejeren cirka er
    const real = world.enemies.filter((e) => !fake(e));
    if (!real.length && world.enemies.length) this.threat = { x: world.enemies[0].x, z: world.enemies[0].z, at: now };
    world.enemies = real;
    for (const e of world.enemies) this.study(me, e, now);

    const foe = this.pick(world.enemies),
      duel = foe && this.duel(me, world);
    if (foe) this.threat = { x: foe.x, z: foe.z, at: now };
    this.arm(me, foe, out);

    const missing = 100 - me.hp,
      late = this.clock(me, world), // sekunder, til den skal være væk herfra
      canHeal = me.medkits > 0 && missing >= 40 && (late > 2.7 || me.healing),
      quiet = !foe && now - this.hitAt > 0.6 && !world.shots.some((s) => s.distance < 5),
      zone = world.zone,
      edge = zone.r - distance(me, zone),
      storm = !zone.inside || (zone.closing && edge < 4);

    const leave = late < MOVE && !me.healing ? this.away(me, world, foe) : (this.exit = null);

    if (foe || storm) this.deal = null;

    // Lige efter landing: træk alt i nærheden hen til sig, og bliv stående, til det er samlet op
    const magnet = me.ready.magnet && (now < RULES.fallTime + 0.2 || (!foe && [...this.seen.values()].some((l) => distance(l) < 11.5 && distance(l) > 2 && this.value(me, l) >= 4)));
    if (magnet) this.gather = now + 0.4;
    if (now < (this.gather || 0) && !this.hot(me, world)) out.move = { x: 0, z: 0 };
    else if (duel && !storm) this.lurk(me, world, duel, out, missing);
    else if (foe) this.fight(me, world, foe, out, canHeal);
    else if (storm) this.travel(me, out, zone.next.r > 0.5 ? zone.next : zone);
    else if ((this.deal = this.better(me, now))) this.trade(me, world, out);
    else if (leave) {
      out.move = goTo(leave);
      out.aim = add(me, out.move, 10);
    } else if (canHeal && quiet) this.heal(me, out, missing);
    else if (me.healing && now - this.hitAt > 0.3) this.heal(me, out, missing);
    else if (this.hide && now < this.hideUntil && distance(this.hide) > 0.8) {
      out.move = goTo(this.hide);
      if (this.threat) out.aim = this.threat;
    } else this.roam(me, world, out);

    // Ingen må campe: midt i en kamp trækker det mere og mere i den for at komme videre
    if (leave && foe) out.move = unit(add(out.move || { x: 0, z: 0 }, toward(leave), 0.6 + (MOVE - late) * 0.6));
    if (leave && late < 1 && me.ready.dash) out.use = { id: 'dash', x: leave.x, z: leave.z };
    if (magnet) out.use = 'magnet';

    // Styr uden om skud, når den ikke er ved at heale
    if (!out.heal) {
      out.move = this.slip(me, world.shots, out.move || { x: 0, z: 0 });
      if (this.pain >= Math.min(8, me.hp)) {
        const way = this.leave(me, world, foe);
        if (way) out.use = way;
      }
    }
    this.grab(me, world, out, foe);
    return out;
  },

  // Hvor længe må den blive her, før det koster HP?
  clock(me, world) {
    if (me.still < 0.1) this.camp = { x: me.x, z: me.z };
    return world.zone.r <= RULES.camp.ring ? 99 : RULES.camp.time - me.still;
  },

  // Et frit sted lige uden for campingcirklen, helst tæt på, inde i ringen og i den retning, den alligevel er på vej
  away(me, world, foe) {
    if (this.exit && !this.stuck(this.exit, 0.6)) return this.exit;
    let best = null,
      low = Infinity;
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        p = { x: this.camp.x + Math.cos(a) * (RULES.camp.r + 1.5), z: this.camp.z + Math.sin(a) * (RULES.camp.r + 1.5) };
      if (this.stuck(p, 0.7)) continue;
      const s = distance(p) + (this.walls.some((w) => crosses(me, p, w, 0.5)) ? 6 : 0) + Math.max(0, distance(p, world.zone) - world.zone.r + 2) * 3 + distance(p, world.zone.next) * 0.1 + (foe ? Math.max(0, 5 - distance(p, foe)) : 0);
      if (s < low) {
        low = s;
        best = p;
      }
    }
    return (this.exit = best);
  },

  // Husk ting på jorden, og glem dem, når de er væk
  remember(me, world) {
    const here = new Set(world.loot.map((l) => l.id));
    for (const l of world.loot) this.seen.set(l.id, l);
    for (const [id, l] of this.seen) if (!here.has(id) && distance(l) < 4 && canSee(l)) this.seen.delete(id);
  },

  // Er to fjender i gang med hinanden uden at have set Vampyren? Så giv dem begge tilbage
  duel(me, world) {
    const now = world.time,
      E = world.enemies;
    if (now - this.hitAt < 2 || E[0].distance < 9) return null;
    for (const a of E)
      for (const b of E)
        if (a.id < b.id && distance(a, b) < 25 && faces(a, b) && faces(b, a)) {
          if (E.some((e) => e !== a && e !== b && faces(e, me))) return null;
          if (Math.min(a.hp, b.hp) <= RIPE) return null; // nu er en af dem svag nok
          if (now - (this.duelSeen ?? -99) > 3) this.duelFrom = now;
          this.duelSeen = now;
          return now - this.duelFrom < 7 ? [a, b] : null;
        }
    return null;
  },

  // Hold afstand, mens de slås, og skyd på den svageste. Mangler den selv liv, så heal imens
  lurk(me, world, [a, b], out, missing) {
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 },
      d = distance(mid),
      mine = me.weapons.find((w) => w.id === me.weapon);
    const weak = a.hp < b.hp ? a : b;
    out.aim = this.shootAt(me, weak);
    out.fire = weak.distance < WEAPONS[me.weapon].range && Math.abs(turnTo(angleTo(out.aim))) < Math.max(0.05, Math.atan2(0.42, weak.distance));
    out.say = 'Slås I bare';
    if (me.medkits > 0 && missing >= 40) {
      this.heal(me, out, missing);
      out.aim = mid;
      out.fire = false;
      return;
    }
    if (!mine.ammo && mine.reserve > 0) out.reload = true;
    out.move = d > 20 ? goTo(mid) : d < 14 ? away(mid) : around(mid, this.side);
    if (me.blocked) this.side = -this.side;
  },

  // Ligger der et bedre våben tæt på end det dårligste, den bærer? Så peg på det bedste af dem
  better(me, now) {
    if (me.weapons.length <= RULES.slots) return null;
    const worst = Math.min(...me.weapons.slice(1).map((w) => WANT[w.id]));
    let best = null;
    for (const l of this.seen.values()) {
      if (!(WANT[l.what] >= worst + 2) || this.nope.has(l.id) || distance(l) > 5 || !canSee(l) || me.weapons.some((w) => w.id === l.what)) continue;
      if (!best || WANT[l.what] > WANT[best.what] || (l.what === best.what && distance(l) < distance(best))) best = l;
    }
    if (best && (!this.deal || this.deal.id !== best.id)) this.dealFrom = now;
    if (best && now - this.dealFrom > 2.5) {
      this.nope.add(best.id);
      return null;
    }
    return best;
  },

  // Byt det dårligste våben ud. Spillet tager altid det nærmeste, og hver ordre gælder i to trin.
  // Derfor stiller den sig lige uden for rækkevidde på den side, hvor det gode våben er nærmest, og griber i skridtet ind
  trade(me, world, out) {
    const l = this.deal,
      worst = me.weapons.slice(1).sort((a, b) => WANT[a.id] - WANT[b.id])[0],
      wall = RULES.reach + 0.03,
      rest = world.loot.filter((q) => q.id !== l.id && this.tempts(me, q));
    let spot = null,
      low = Infinity;
    for (let i = 0; i < 24; i++) {
      const a = (i * Math.PI) / 12,
        p = { x: l.x + Math.cos(a) * wall, z: l.z + Math.sin(a) * wall };
      if (this.stuck(p, 0.6)) continue;
      const free = Math.min(9, ...rest.map((q) => distance(q, p))) - wall,
        s = distance(p) + (free < 0.08 ? 20 - free * 5 : 0);
      if (s < low) {
        low = s;
        spot = p;
      }
    }
    if (!spot) return void this.nope.add(l.id);
    out.weapon = worst.id;
    out.reload = false;
    out.aim = l;
    // Hvor langt når den ind i det første trin, hvis den går lige mod våbnet?
    const m = MOVES[this.move],
      d = distance(l),
      k = 1 - Math.exp(-m.grip * RULES.tick),
      inward = toward(l),
      now = me.vx * inward.x + me.vz * inward.z,
      step = (now + (m.speed - now) * k) * RULES.tick,
      first = Math.min(9, ...rest.map((q) => distance(q)));
    if (me.weapon === worst.id && d > RULES.reach + 0.005 && d - step < RULES.reach - 0.01 && first > d) {
      out.move = inward;
      out.take = true;
      return;
    }
    const far = distance(spot),
      pace = Math.min(1, far / 0.35);
    out.move = far < 0.02 ? { x: 0, z: 0 } : { x: toward(spot).x * pace, z: toward(spot).z * pace };
  },

  // Ville spillet samle den her op, hvis den var nærmest?
  tempts(me, l) {
    if (l.what === 'medkit') return me.medkits < 3;
    if (l.what === 'ammo') return me.weapons.some((w) => w.id !== 'pistol' && w.reserve < WEAPONS[w.id].reserve);
    const own = me.weapons.find((w) => w.id === l.what);
    return !own || own.reserve < WEAPONS[l.what].reserve;
  },

  // Er der skud tæt på?
  hot(me, world) {
    return world.shots.some((s) => s.distance < 8);
  },

  // Kan skuddet ikke nå at blive undveget til fods? Så spurt eller teleportér ud af skudlinjen
  leave(me, world, foe) {
    const id = me.ready.dash ? 'dash' : me.ready.blink ? 'blink' : null;
    if (!id) return null;
    let best = null,
      top = 0;
    for (let i = 0; i < 12; i++) {
      const d = { x: Math.cos((i * Math.PI) / 6), z: Math.sin((i * Math.PI) / 6) };
      let far = 0;
      while (far < 8.5 && !this.stuck(add(me, d, far + 0.5), 0.55)) far += 0.5;
      if (far < 2.5) continue;
      const p = add(me, d, far);
      let s = 6 + far * 0.4;
      for (const q of this.near) {
        const move = id === 'blink' ? far : Math.min(far, 30 * q.T);
        if (Math.abs(q.side + move * (d.x * q.nx + d.z * q.nz)) < (q.rocket ? 4 : 0.6)) s -= q.hurt * 0.5;
      }
      if (distance(p, world.zone) > world.zone.r - 0.5) s -= 4;
      if (foe) {
        if (this.walls.some((w) => crosses(foe, p, w))) s += me.hp < 50 ? 6 : 1;
        s -= Math.abs(distance(p, foe) - RANGE[me.weapon]) * 0.15;
      }
      if (s > top) {
        top = s;
        best = p;
      }
    }
    return best && { id, x: best.x, z: best.z };
  },

  // Saml kun op, når den ender med noget bedre. Hver ordre gælder i to trin, så begge bliver regnet ud først
  grab(me, world, out, foe) {
    if (this.deal || !world.loot.some((l) => l.distance < RULES.reach + 0.5)) return;
    const worst = me.weapons.slice(1).sort((a, b) => WANT[a.id] - WANT[b.id])[0],
      hands = [out.weapon];
    if (worst && (!foe || me.weapons.length <= RULES.slots)) hands.push(worst.id);
    let top = 0;
    for (const hand of hands) {
      const gain = this.haul(me, world, out.move || { x: 0, z: 0 }, hand);
      if (gain <= top) continue;
      top = gain;
      out.take = true;
      if (hand) out.weapon = hand;
    }
  },

  // Hvor meget bedre udrustet er den efter to trin, hvis den griber med det her våben i hånden?
  // Ligger flere ting næsten lige tæt på, ved den ikke, hvad spillet tager. Så regner den med det dårligste
  haul(me, world, move, hand) {
    const m = MOVES[this.move],
      k = 1 - Math.exp(-m.grip * RULES.tick),
      spots = [me, { x: me.x + (me.vx + (move.x * m.speed - me.vx) * k) * RULES.tick, z: me.z + (me.vz + (move.z * m.speed - me.vz) * k) * RULES.tick }],
      worth = (bag) => bag.reduce((s, w) => s + (WANT[w.id] || 0), 0),
      had = worth(me.weapons);
    const step = (n, bag, cur, kits, loot, extra) => {
      if (n === spots.length) return worth(bag) < had ? -1 : worth(bag) - had + extra;
      const p = spots[n],
        held = bag.findIndex((w) => w.id === hand),
        now = held < 0 ? cur : held,
        L = loot.filter((q) => distance(q, p) < RULES.reach && this.tempts({ medkits: kits, weapons: bag }, q)),
        near = Math.min(...L.map((q) => distance(q, p)));
      if (!L.length) return step(n + 1, bag, now, kits, loot, extra);
      let low = Infinity;
      for (const l of L) {
        if (distance(l, p) > near + 0.04) continue;
        const rest = loot.filter((q) => q !== l),
          own = bag.some((w) => w.id === l.what);
        let next = bag,
          at = now;
        if (l.what === 'ammo' || own) next = bag.map((w) => (w.id !== 'pistol' && (l.what === 'ammo' || w.id === l.what) ? { ...w, reserve: WEAPONS[w.id].reserve } : w));
        else if (WANT[l.what]) {
          at = bag.length > RULES.slots ? now || 1 : bag.length;
          if (at < bag.length) rest.push({ id: 'gammel', what: bag[at].id, x: p.x, z: p.z });
          next = bag.slice();
          next[at] = { id: l.what, reserve: WEAPONS[l.what].reserve };
        }
        low = Math.min(low, step(n + 1, next, at, kits + (l.what === 'medkit' ? 1 : 0), rest, extra + (next === bag || own || l.what === 'ammo' ? 0.1 : 0)));
      }
      return low;
    };
    return step(0, me.weapons, me.weapons.findIndex((w) => w.id === me.weapon), me.medkits, world.loot.filter((l) => l.distance < RULES.reach + 0.5), 0);
  },
  // Vælg den fjende, der er tæt på, svag og har travlt, men skift ikke hele tiden
  pick(enemies) {
    let best = null,
      low = Infinity;
    for (const e of enemies) {
      const busy = enemies.some((o) => o.id !== e.id && faces(e, o)) && !faces(e, { x: this.x, z: this.z }),
        s = e.distance + e.hp * WEAK - (busy ? BUSY : 0) - (e.id === this.prey ? 4 : 0);
      if (s < low) {
        low = s;
        best = e;
      }
    }
    this.prey = best ? best.id : null;
    return best;
  },

  // Vælg våben efter afstand, og lad, når der er ro
  arm(me, foe, out) {
    const d = foe ? foe.distance : 18,
      worth = (w) => {
        if (w.ammo + w.reserve <= 0) return -1;
        return POWER[w.id](d) * (w.ammo > 0 ? 1 : foe ? 0.3 : 0.9) + (w.id === me.weapon ? 12 : 0);
      };
    let best = null;
    for (const w of me.weapons) if (!best || worth(w) > worth(best)) best = w;
    if (best && best.id !== me.weapon) out.weapon = best.id;
    const mine = me.weapons.find((w) => w.id === me.weapon);
    if (!foe && mine && mine.ammo < WEAPONS[me.weapon].mag * 0.7 && mine.reserve > 0) out.reload = true;
  },

  fight(me, world, foe, out, canHeal) {
    const now = world.time,
      target = this.shootAt(me, foe),
      off = Math.abs(turnTo(angleTo(target))),
      d = foe.distance;
    out.aim = target;
    // Den når at dreje det sidste stykke, før skuddet går af. Derfor de ekstra 0.18
    out.fire = d < WEAPONS[me.weapon].range && off < Math.max(0.05, Math.atan2(0.42, d)) + 0.18 && !(me.weapon === 'rocket' && d < 5) && canSee(target);

    // Skift side en gang imellem, så den er svær at ramme
    if (now > this.turnAt || me.blocked) {
      this.side = me.blocked ? -this.side : random() < 0.5 ? 1 : -1;
      this.turnAt = now + random(0.2, 0.6);
    }

    // Tilbage i mørket, når den er ved at tabe og har noget at heale med
    const losing = canHeal && me.hp < 50 && foe.hp > me.hp - 12;
    if (losing) {
      if (!this.hide || now > this.hideUntil) {
        this.hide = this.cover(me, foe, world.zone);
        this.hideUntil = now + 3;
      }
      if (this.hide) {
        out.move = goTo(this.hide);
        if (me.ready.dash && distance(this.hide) > 3) out.use = { id: 'dash', ...add(me, out.move, 7) };
        return;
      }
    }

    // Hold den afstand, våbnet er bedst på, og gå sidelæns imens
    const want = Math.max(3, RANGE[me.weapon] / 2),
      push = foe.hp < 30 && me.hp > 40 ? 1 : Math.max(-1, Math.min(1, (d - want) / 4)),
      inward = toward(foe),
      step = add({ x: inward.x * push, z: inward.z * push }, around(foe, this.side), 0.9),
      zone = world.zone;
    if (distance(add(me, step, 3), zone) > zone.r - 1.5) {
      const l = distance(me, zone) || 1;
      step.x += ((zone.x - me.x) / l) * 1.6;
      step.z += ((zone.z - me.z) / l) * 1.6;
    }
    out.move = unit(step);

    // Spurt væk fra raketter, eller hen til en svag fjende
    const rocket = world.shots.find((s) => s.rocket && s.distance < 9);
    if (me.ready.dash) {
      if (rocket) out.use = { id: 'dash', ...add(me, around(rocket, this.side), 7) };
      else if (foe.hp < 35 && me.hp > foe.hp && d > want + 5 && d < 18) out.use = { id: 'dash', x: foe.x, z: foe.z };
    }
  },

  // Lær, hvordan fjenden bevæger sig: hvor meget af farten lige nu (a) og farten i snit (b)
  // forklarer det stykke, den nåede, mens et skud ville have været i luften? Mindste kvadraters metode
  study(me, e, now) {
    let f = this.foes.get(e.id);
    if (!f || now - f.at > 0.4) {
      f = { a: f ? f.a : 0.75, b: f ? f.b : 0, past: [], mx: e.vx, mz: e.vz, uu: 0, uw: 0, ww: 0, ud: 0, wd: 0 };
      this.foes.set(e.id, f);
    }
    f.at = now;
    f.mx += (e.vx - f.mx) * 0.12;
    f.mz += (e.vz - f.mz) * 0.12;
    const fly = Math.max(0.12, Math.min(0.7, e.distance / WEAPONS[me.weapon].speed));
    f.past.push({ t: now, x: e.x, z: e.z, vx: e.vx, vz: e.vz, mx: f.mx, mz: f.mz });
    while (f.past.length > 2 && now - f.past[1].t >= fly) f.past.shift();
    const o = f.past[0],
      T = now - o.t;
    if (T < fly * 0.7) return;
    const ux = o.vx * T,
      uz = o.vz * T,
      wx = o.mx * T,
      wz = o.mz * T,
      dx = e.x - o.x,
      dz = e.z - o.z,
      keep = 0.985;
    f.uu = f.uu * keep + ux * ux + uz * uz;
    f.uw = f.uw * keep + ux * wx + uz * wz;
    f.ww = f.ww * keep + wx * wx + wz * wz;
    f.ud = f.ud * keep + ux * dx + uz * dz;
    f.wd = f.wd * keep + wx * dx + wz * dz;
    // Uden målinger er gættet, at fjenden når tre fjerdedele af det, farten lover
    const sure = 12,
      A = f.uu + sure,
      C = f.ww + sure,
      p = f.ud + sure * 0.75,
      det = A * C - f.uw * f.uw;
    f.a = Math.max(-0.4, Math.min(1.3, (p * C - f.wd * f.uw) / det));
    f.b = Math.max(-0.8, Math.min(1, (A * f.wd - f.uw * p) / det));
  },

  // Det punkt, skuddet skal mod for at møde fjenden
  shootAt(me, e) {
    const f = this.foes.get(e.id);
    if (!f) return lead(e);
    const v = WEAPONS[me.weapon].speed,
      vx = e.vx * f.a + f.mx * f.b,
      vz = e.vz * f.a + f.mz * f.b;
    let T = e.distance / v,
      p = e;
    for (let i = 0; i < 3; i++) {
      p = { x: e.x + vx * T, z: e.z + vz * T };
      T = distance(p) / v;
    }
    return this.stuck(p, 0.3) ? { x: (p.x + e.x) / 2, z: (p.z + e.z) / 2 } : p;
  },

  // Er punktet inde i en væg eller uden for buret?
  stuck(p, grow) {
    return Math.hypot(p.x, p.z) > this.size - grow || this.walls.some((w) => Math.abs(p.x - w.x) < w.w / 2 + grow && Math.abs(p.z - w.z) < w.d / 2 + grow);
  },

  // Regn ud, hvor den er, når hvert skud når frem, for hver retning den kan vælge. Tag den billigste
  slip(me, shots, want) {
    const near = (this.near = []);
    this.pain = 0;
    for (const s of shots) {
      const v = Math.hypot(s.vx, s.vz),
        dx = s.vx / v,
        dz = s.vz / v,
        rx = me.x - s.x,
        rz = me.z - s.z,
        T = (rx * dx + rz * dz) / v,
        side = rx * -dz + rz * dx;
      if (T > 0 && T < 0.75 && Math.abs(side) < (s.rocket ? 7 : 4)) near.push({ T, side, nx: -dz, nz: dx, rocket: s.rocket, hurt: s.rocket ? 45 : v > 95 ? 62 : v > 60 ? 17 : 10 });
    }
    if (!near.length) return want;
    const m = MOVES[this.move],
      grip = m.grip * (m.air ? 0.5 : 1),
      go = (c, v0, T) => c * T + ((v0 - c) * (1 - Math.exp(-grip * T))) / grip;
    let best = want,
      low = Infinity;
    for (let i = -2; i < 16; i++) {
      const d = i === -2 ? want : i === -1 ? { x: 0, z: 0 } : { x: Math.cos((i * Math.PI) / 8), z: Math.sin((i * Math.PI) / 8) },
        cx = d.x * (m.air || m.speed),
        cz = d.z * (m.air || m.speed),
        spot = { x: me.x + go(cx, me.vx, 0.35), z: me.z + go(cz, me.vz, 0.35) };
      let pain = 0;
      let cost = -2 * (d.x * want.x + d.z * want.z) + (this.stuck(spot, 0.5) ? 9 : 0);
      for (const s of near) {
        const miss = Math.abs(s.side + go(cx, me.vx, s.T) * s.nx + go(cz, me.vz, s.T) * s.nz),
          safe = s.rocket ? 4.5 : 0.8;
        const hurt = s.hurt * Math.max(0, Math.min(1, (safe - miss) / (s.rocket ? 4 : 0.4)));
        cost += hurt;
        if (s.T < 0.22) pain += hurt;
      }
      if (cost < low) {
        low = cost;
        best = d;
        this.pain = pain;
      }
    }
    return best;
  },

  // Find et sted i nærheden, hvor en væg står mellem den og fjenden
  cover(me, foe, zone) {
    let best = null,
      low = Infinity;
    for (const w of this.walls) {
      if (distance(w) > 22) continue;
      const a = angleTo(w, foe);
      for (const turn of [-0.25, 0, 0.25]) {
        const far = Math.hypot(w.w, w.d) / 2 + 1.1,
          p = { x: w.x + Math.cos(a + turn) * far, z: w.z + Math.sin(a + turn) * far };
        if (Math.hypot(p.x, p.z) > this.size - 1.5 || distance(p, zone) > zone.r - 1.5) continue;
        if (!this.walls.some((q) => crosses(foe, p, q))) continue;
        if (this.walls.some((q) => crosses(p, p, q, 0.6))) continue;
        const s = distance(p) - distance(p, foe) * 0.4;
        if (s < low) {
          low = s;
          best = p;
        }
      }
    }
    return best;
  },

  // Stå stille, og brug et medkit. Bliver den ramt, stopper spillet healingen
  heal(me, out, missing) {
    out.move = { x: 0, z: 0 };
    out.reload = false;
    if (this.threat) out.aim = this.threat;
    if (me.medkits > 0 && (missing >= 40 || me.healing)) out.heal = true;
  },

  travel(me, out, p) {
    out.move = goTo(p);
    out.aim = add(me, out.move, 10);
    if (me.ready.dash && distance(p) > 14) out.use = { id: 'dash', ...add(me, out.move, 7) };
  },

  // Ingen fjender: hent medkits og våben, eller gå på jagt
  roam(me, world, out) {
    const now = world.time,
      zone = world.zone,
      inside = (p) => distance(p, zone.next) < Math.max(zone.next.r - 1, 2) || (!zone.closing && zone.seconds > 9 && distance(p, zone) < zone.r - 2);
    let best = null,
      top = 0;
    for (const l of this.seen.values()) {
      const v = this.value(me, l);
      if (v <= 0 || !inside(l)) continue;
      const s = v / (distance(l) + 4);
      if (s > top) {
        top = s;
        best = l;
      }
    }
    if (best) {
      out.move = goTo(best);
      out.aim = add(me, out.move, 10);
      return;
    }

    // Blev den lige ramt, så vend den siden til skytten, og find vedkommende
    if (this.threat && now - this.threat.at < 5 && me.hp > 45 && inside(this.threat) && distance(this.threat) > 2) {
      out.move = goTo(this.threat);
      out.aim = this.threat;
      return;
    }

    // Ellers gå rundt inden for den næste ring, og kig til begge sider
    if (!this.goal || now > this.goalUntil || distance(this.goal) < 2 || !inside(this.goal)) {
      const a = random(0, Math.PI * 2),
        r = Math.sqrt(random()) * Math.max(0, Math.min(zone.next.r, 30) - 1.5);
      this.goal = { x: zone.next.x + Math.cos(a) * r, z: zone.next.z + Math.sin(a) * r };
      this.goalUntil = now + 7;
    }
    out.move = goTo(this.goal);
    const shot = world.sounds.find((s) => s.distance < 25);
    if (shot) {
      this.listen = shot.angle;
      this.listenUntil = now + 0.8;
    }
    out.aim = now < (this.listenUntil || 0) ? this.listen : Math.atan2(out.move.z, out.move.x) + Math.sin(now * 1.8) * 1.2;
  },

  // Hvor meget den vil have en ting
  value(me, l) {
    if (l.what === 'medkit') return me.medkits < 3 ? 12 - me.medkits * 2 : 0;
    if (l.what === 'ammo') return me.weapons.some((w) => w.id !== 'pistol' && w.reserve < WEAPONS[w.id].mag) ? 5 : 0;
    const own = me.weapons.find((w) => w.id === l.what);
    if (own) return own.reserve < WEAPONS[l.what].mag ? 4 : 0;
    if (me.weapons.length < 3) return WANT[l.what];
    const worst = Math.min(...me.weapons.slice(1).map((w) => WANT[w.id]));
    return distance(l) > 2.2 && WANT[l.what] > worst + 1 ? WANT[l.what] - worst : 0;
  },
};
