// Flæskemaskinen: halvt maskine, halvt bacon og helt uden bordmanerer.
// Pigge, laserkanoner og bobler er pynt. Al skade kommer fra spillets våben, som reglerne kræver.
const KAEFT = ['Spis den, din frikadelle!', 'BÆÆÆÆÆÆØØØV!', 'Dut dut dut dut dut!', 'Rundbarberet!', 'Smag på flæsket!', 'Øf øf, taber!', 'Vil du ha sovs på?', 'WIIIIIIIIIIIII!', 'Bomber væk!', 'Kig op, dit pattegris!', 'Frikadelle fra oven!'];

export default {
  name: 'Flæskemaskinen',
  about: 'Flyvende flæsk. Svæver ind over dig, smider bomber og er væk igen',
  color: '#ff5f8f',
  move: 'hover',
  abilities: ['blink', 'decoy', 'magnet'],

  design(kit) {
    const steel = '#8b9aa3',
      dark = '#27323a',
      meat = '#c8323c',
      fat = '#ffd9c4',
      skin = '#eda588',
      red = '#d9604f',
      brown = '#7a4222',
      laser = '#ff0a2a';
    // peger en kegle udad: v rundt om kroppen, op er hældningen (grader)
    const out = (v, op) => [0, -v, op - 90];
    const spot = (v, op, r, y) => {
      const a = (v * Math.PI) / 180,
        b = (op * Math.PI) / 180;
      return [Math.cos(b) * Math.cos(a) * r, y + Math.sin(b) * r, Math.cos(b) * Math.sin(a) * r];
    };
    // en bølget strimmel bacon: rødt, fedt, rødt
    const bacon = (o, len, wide, waves = 2.5) => {
      const g = kit.group(o),
        n = 13,
        top = [],
        low = [];
      for (let i = 0; i < n; i++) {
        const k = i / (n - 1),
          y = Math.sin(k * waves * Math.PI * 2) * 0.045;
        top.push([k * len, y + 0.022]);
        low.unshift([k * len, y - 0.022]);
      }
      [meat, fat, meat].forEach((color, i) => kit.plate({ in: g, points: [...top, ...low], thick: wide / 3, at: [0, 0, ((i - 1) * wide) / 3], color, rough: 0.35 }));
      return g;
    };

    // maven: venstre halvdel er stål, højre er bacon
    kit.ball({ r: 0.56, at: [-0.03, 0.78, 0], stretch: [1, 0.86, 0.95], color: steel, metal: 0.75, rough: 0.35 });
    kit.ball({ r: 0.56, at: [0.03, 0.78, 0], stretch: [1, 0.86, 0.95], color: meat, rough: 0.35 });
    kit.ring({ r: 0.525, thick: 0.025, at: [0, 0.78, 0], turn: [0, 90, 0], stretch: [1, 0.93, 1], color: dark, metal: 0.6 });
    for (const y of [0.56, 0.78, 1.0]) {
      const r = 0.6 * Math.sqrt(Math.max(0.1, 1 - ((y - 0.78) / 0.5) ** 2)),
        points = [];
      for (let i = 0; i <= 8; i++) {
        const a = -1.35 + (i / 8) * 2.7;
        points.push([0.03 + Math.cos(a) * r * 0.97, y + Math.sin(i * 1.7) * 0.03, Math.sin(a) * r * 0.92]);
      }
      kit.tube({ points, r: 0.04, color: fat, rough: 0.3 });
    }
    const gear = kit.cylinder({ r: 0.17, h: 0.07, sides: 8, at: [-0.27, 0.84, 0.46], turn: [80, 0, 28], color: '#ffc61a', metal: 0.8, rough: 0.3, spin: { axis: 'y', speed: 5 } });
    kit.cylinder({ in: gear, r: 0.06, h: 0.1, color: dark });

    // piggene
    for (const [v, op] of [[25, -5], [65, -22], [115, -22], [155, -5], [205, 5], [245, -10], [270, 22], [295, -10], [335, 5]])
      kit.cone({ r: 0.09, h: 0.42, sides: 7, at: spot(v, op, 0.68, 0.78), turn: out(v, op), color: v > 90 && v < 270 ? '#dfe7ea' : fat, metal: v > 90 && v < 270 ? 0.9 : 0, rough: 0.2 });

    // hovedet: en grim, tyk mand
    kit.ball({ r: 0.33, at: [0, 1.52, 0.04], stretch: [1.12, 0.95, 1], color: skin });
    kit.ball({ r: 0.3, at: [0, 1.24, 0.12], stretch: [1.35, 0.5, 1], color: skin });
    kit.ball({ r: 0.1, at: [0.02, 1.56, 0.4], stretch: [1.15, 0.9, 1], color: red });
    kit.ball({ r: 0.028, at: [0.17, 1.44, 0.345], color: brown });
    for (const s of [-1, 1]) {
      kit.ball({ r: 0.16, at: [s * 0.23, 1.4, 0.18], color: '#e8907a' });
      kit.ball({ r: 0.075, at: [s * 0.37, 1.53, 0.0], stretch: [0.5, 1.2, 0.9], color: red });
      kit.ball({ r: s < 0 ? 0.085 : 0.06, at: [s * 0.13, 1.65, 0.29], color: '#fff3d6', rough: 0.2 });
      kit.ball({ r: 0.032, at: [s * 0.115, 1.64 + s * 0.012, s < 0 ? 0.37 : 0.345], color: '#101a20', rough: 0.1 });
    }
    kit.box({ size: [0.4, 0.055, 0.07], at: [0, 1.755, 0.3], turn: [0, 0, 7], round: 0.02, color: '#3a2417' });
    // den åbne mund med frikadeller
    kit.ball({ r: 0.115, at: [0, 1.375, 0.33], stretch: [1.25, 0.85, 0.6], color: '#3d0d12' });
    kit.ring({ r: 0.115, thick: 0.03, at: [0, 1.375, 0.385], stretch: [1.25, 0.85, 1], color: red });
    for (const [x, y, z, r, p] of [[0, 1.36, 0.45, 0.075, 0], [-0.1, 1.32, 0.56, 0.06, 2], [0.09, 1.38, 0.62, 0.065, 4]]) kit.ball({ r, at: [x, y, z], color: brown, rough: 0.9, bob: { by: 0.035, speed: 3, phase: p } });
    // baconfrisuren er redt hen over den skaldede isse
    for (const [z, t] of [[0.1, 10], [-0.1, -8]]) bacon({ at: [-0.3, 1.83, z], turn: [0, t, -4] }, 0.62, 0.17);

    // en arm af stål og en af bacon
    const arm = kit.group({ at: [-0.52, 1.08, 0.05], swing: { axis: 'x', deg: 35, speed: 2, when: 'walk' } });
    kit.capsule({ in: arm, r: 0.075, h: 0.32, at: [-0.08, -0.2, 0.05], turn: [-15, 0, -18], color: dark, metal: 0.7 });
    kit.ball({ in: arm, r: 0.13, at: [-0.15, -0.44, 0.1], color: steel, metal: 0.85, rough: 0.25 });
    bacon({ at: [0.5, 1.1, 0.08], turn: [0, 0, -68], swing: { axis: 'x', deg: 30, speed: 2, phase: 3, when: 'walk' } }, 0.62, 0.24, 1.5);

    // benene
    for (const s of [-1, 1]) {
      const leg = kit.group({ at: [s * 0.24, 0.42, 0], swing: { axis: 'x', deg: 30 * s, speed: 2, when: 'walk' } });
      kit.capsule({ in: leg, r: 0.1, h: 0.2, at: [0, -0.17, 0], color: s < 0 ? dark : meat, metal: s < 0 ? 0.7 : 0 });
      kit.box({ in: leg, size: [0.24, 0.12, 0.38], at: [0, -0.36, 0.07], round: 0.05, color: s < 0 ? steel : fat, metal: s < 0 ? 0.8 : 0 });
    }

    // laserkanonerne kører i ring om ham
    const orbit = kit.group({ at: [0, 1.12, 0], spin: { axis: 'y', speed: 5 } });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2,
        c = kit.group({ in: orbit, at: [Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7], turn: [0, (-a * 180) / Math.PI, 0] });
      kit.cylinder({ in: c, r: 0.06, h: 0.2, turn: [0, 0, 90], color: dark, metal: 0.8, rough: 0.3 });
      kit.cylinder({ in: c, r: 0.03, h: 0.24, at: [0.2, 0, 0], turn: [0, 0, 90], color: laser, glow: 0.9 });
    }

    // lyserøde bobler
    for (const [x, y, z, r, p] of [[0.5, 1.55, -0.35, 0.11, 0], [-0.55, 1.45, -0.3, 0.09, 1.5], [0.62, 1.75, 0.15, 0.07, 3], [-0.6, 1.8, 0.1, 0.1, 4.5], [0.1, 1.85, -0.5, 0.08, 6]])
      kit.ball({ r, at: [x, y, z], color: '#ff8fc8', clear: 0.3, rough: 0.05, glow: 0.25, bob: { by: 0.1, speed: 0.7, phase: p } });

    kit.gun(0, 1.36, 0.5); // våbnet sidder i munden
  },

  // lander ved våben i udkanten, hvor der er lidt ro til at begynde med
  drop() {
    const a = random(0, 6.28);
    return { x: Math.cos(a) * 29, z: Math.sin(a) * 29 };
  },

  start() {
    this.side = 1;
    this.goal = null;
    this.spinEnd = 0;
    this.spinAt = 0;
    this.fooled = false; // er den første klon sendt af sted?
    this.leap = { x: 0, z: 0 };
  },

  shout() {
    return KAEFT[Math.floor(random(0, KAEFT.length))];
  },

  // bomber først, hvis den ikke selv står i eksplosionen. Ellers det bedste våben til afstanden
  pick(me, d) {
    const bomb = me.weapons.find((w) => w.id === 'rocket');
    if (bomb && d > 5.5 && (bomb.ammo > 0 || (bomb.reserve > 0 && d > 12))) return 'rocket';
    const order = d < 8 ? ['shotgun', 'smg', 'rifle', 'pistol', 'sniper'] : d < 24 ? ['rifle', 'smg', 'sniper', 'pistol', 'shotgun'] : ['sniper', 'rifle', 'smg', 'pistol', 'shotgun'],
      have = (f) => order.find((g) => me.weapons.some((w) => w.id === g && f(w)));
    return have((w) => w.ammo > 0) || have((w) => w.reserve > 0) || 'pistol';
  },

  // hvor gerne vil den have en ting? Raketstyret og ammunition til det kommer først
  want(me, l) {
    const have = me.weapons.find((w) => w.id === l.what),
      bomb = me.weapons.find((w) => w.id === 'rocket');
    if (l.what === 'rocket') return !bomb ? 14 : bomb.reserve < 6 ? 9 : 0;
    if (l.what === 'ammo') return bomb && bomb.reserve < 4 ? 8 : me.weapons.some((w) => w.id !== 'pistol' && w.reserve < WEAPONS[w.id].mag) ? 3 : 0;
    if (l.what === 'medkit') return me.medkits < 3 ? 5 : 0;
    return me.weapons.length < 3 && !have ? 4 : 0;
  },

  think(me, world) {
    const z = world.zone,
      t = world.time;
    if (random() < 0.04 || (me.blocked && random() < 0.2)) this.side *= -1;
    const near = world.loot.find((l) => l.distance < RULES.reach),
      take = !!near && this.want(me, near) > 0,
      jumpTo = (d) => ({ x: me.x + d.x * 9, z: me.z + d.z * 9 }),
      safe = (p) => distance(p, z) < z.r - 1.5;

    // den svageste tæt på, og helst en, der står klods op ad andre, så bomben rammer flere
    const score = (e) => e.distance + e.hp * 0.12 - 6 * world.enemies.filter((q) => q !== e && distance(q, e) < 4).length,
      e = [...world.enemies].sort((a, b) => score(a) - score(b))[0];

    if (!z.inside) {
      const d = goTo(z.next),
        gun = e ? this.pick(me, e.distance) : me.weapon;
      return { move: d, aim: e ? lead(e, gun) : z.next, weapon: gun, fire: !!e && !(gun === 'rocket' && e.distance < 5.5), take, use: me.ready.blink ? { id: 'blink', ...jumpTo(d) } : null };
    }

    // snurretur: rundt og rundt, mens den skyder i alle retninger. Aldrig med bomber
    if (t < this.spinEnd && me.weapon !== 'rocket') return { move: this.leap, aim: me.angle + 1.5, fire: true, say: 'WIIIIIIIIIIIII!' };

    if (e) {
      const gun = this.pick(me, e.distance),
        range = WEAPONS[gun].range,
        target = lead(e, gun),
        back = away(e),
        round = around(e, this.side),
        over = toward(e),
        bomb = world.shots.find((s) => s.rocket && s.distance < 9);
      let use = null;
      // lige hen over hovedet på den og videre, så der er plads til en bombe i nakken
      if (e.distance < 8 && me.ready.blink && safe(jumpTo(over))) use = { id: 'blink', ...jumpTo(over) };
      else if (bomb && me.ready.blink) use = { id: 'blink', ...jumpTo(around(bomb, this.side)) };
      // klonen flyver den modsatte vej, så de skal gætte
      else if (me.ready.decoy) use = { id: 'decoy', ...jumpTo(around(e, -this.side)) };
      if (!use && e.distance < 6 && t > this.spinAt && me.weapon !== 'rocket' && me.ammo > 2) {
        this.spinEnd = t + 0.9;
        this.spinAt = t + 6;
        this.leap = { x: round.x + back.x * 0.4, z: round.z + back.z * 0.4 };
        return { move: this.leap, aim: me.angle + 1.5, fire: true, say: this.shout() };
      }
      const weak = me.hp < 50 && e.hp > me.hp,
        far = gun === 'rocket' ? 18 : Math.min(22, range * 0.7),
        close = gun === 'rocket' ? 9 : gun === 'shotgun' ? 3 : 7,
        pull = weak || e.distance < close ? back : e.distance > far ? over : { x: 0, z: 0 };
      return {
        move: e.distance > range ? goTo(e) : { x: round.x + pull.x * 0.9, z: round.z + pull.z * 0.9 },
        aim: target,
        weapon: gun,
        fire: e.distance < range * 0.95 && Math.abs(turnTo(angleTo(target))) < (gun === 'rocket' ? 0.12 : 0.25),
        take,
        use,
        say: this.shout(),
      };
    }

    // den første klon kommer, så snart reglerne tillader det, også selv om ingen er i nærheden
    if (!this.fooled && me.ready.decoy) {
      this.fooled = true;
      const d = goTo(this.goal || z.next);
      return { move: d, use: { id: 'decoy', x: me.x - d.x * 9, z: me.z - d.z * 9 }, say: 'Hvem af os er flæsket?' };
    }

    if (me.hp <= 60 && me.medkits && !world.hits.length) return { move: goTo(z.next), heal: true };

    const loot = world.loot
      .filter((l) => this.want(me, l) > 0 && distance(l, z) < z.r - 1)
      .sort((a, b) => this.want(me, b) / (b.distance + 4) - this.want(me, a) / (a.distance + 4))[0];
    if (loot) return { move: goTo(loot), aim: loot, take, use: loot.distance > 3 && loot.distance < 11 ? 'magnet' : null };

    // ingen at se: flyv rundt i ringen efter et nyt mål
    if (!this.goal || distance(this.goal) < 3 || distance(this.goal, z.next) > z.next.r) {
      const a = random(0, 6.28),
        r = Math.sqrt(random()) * z.next.r * 0.9;
      this.goal = { x: z.next.x + Math.cos(a) * r, z: z.next.z + Math.sin(a) * r };
    }
    const noise = world.hits[0] || world.sounds[0],
      low = [...me.weapons].reverse().find((w) => w.ammo < WEAPONS[w.id].mag * 0.6 && w.reserve > 0);
    return { move: goTo(this.goal), aim: noise ? noise.angle : this.goal, reload: true, weapon: low ? low.id : this.pick(me, 18) };
  },
};
