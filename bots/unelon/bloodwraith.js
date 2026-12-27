// Bloodwraith: en nekromantiker med sit eget lille følge af monstre.
// Monstrene, blodet og parasitten er pynt. Al skade kommer fra spillets våben, som reglerne kræver.
const RAAB = ['Rejs jer, mine døde!', 'Dit blod er mit!', 'Jeg forbander dig!', 'Mine monstre er sultne!', 'Blodfængslet venter dig!', 'Døden er kun begyndelsen!'];
const UDVIKLET = ['', 'Monstrene vokser!', 'De bliver stærkere!', 'Tredje udvikling!', 'Parasitkongen vågner!', 'Bøj jer for kongen!'];

// Raketten rammer alt inden for 4 meter, også ham selv, så tættere på end det her bruger han noget andet
const RAKET_MIN = 8;

export default {
  name: 'Bloodwraith',
  about: 'Nekromantiker, der jager raketstyret og den svageste',
  color: '#b3122e',
  move: 'hover',
  abilities: ['blink', 'decoy', 'smoke'],

  design(kit) {
    const robe = '#3a1530',
      deep = '#1b0a18',
      blood = '#c4122f',
      glow = '#ff1f3d',
      bone = '#efe4c8',
      ghoul = '#6f9a4a';
    // kåben med flosset kant
    kit.lathe({ points: [[0.02, 0.34], [0.5, 0.26], [0.47, 0.42], [0.34, 0.85], [0.29, 1.12], [0.37, 1.32], [0.22, 1.44], [0, 1.46]], color: robe, rough: 0.8 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      kit.cone({ r: 0.13, h: 0.36, sides: 5, at: [Math.cos(a) * 0.4, 0.17, Math.sin(a) * 0.4], turn: [180, 0, 0], color: i % 2 ? robe : deep, rough: 0.9, swing: { axis: 'z', deg: 10, speed: 0.8, phase: i } });
    }
    kit.ball({ r: 0.2, at: [0, 0.3, 0], stretch: [1.4, 0.5, 1.4], color: glow, glow: 1 });
    kit.ring({ r: 0.32, thick: 0.035, at: [0, 0.98, 0], turn: [90, 0, 0], color: blood, rough: 0.3 });
    kit.crystal({ r: 0.085, faces: 8, at: [0, 0.98, 0.35], color: glow, glow: 1.2 });
    // ribben
    for (const [y, r] of [[1.1, 0.2], [1.2, 0.23], [1.3, 0.2]]) kit.ring({ r, thick: 0.022, arc: 180, at: [0, y, 0.12], turn: [90, 0, 0], color: bone });

    // hætte og kranie
    kit.ball({ r: 0.33, at: [0, 1.66, -0.05], stretch: [0.95, 1.02, 0.95], color: robe, rough: 0.8 });
    kit.cone({ r: 0.2, h: 0.4, at: [0, 1.9, -0.24], turn: [-52, 0, 0], color: robe, rough: 0.8 });
    kit.ring({ r: 0.25, thick: 0.05, at: [0, 1.65, 0.19], stretch: [0.9, 1.08, 1], color: deep });
    kit.ball({ r: 0.22, at: [0, 1.7, 0.14], stretch: [0.9, 0.95, 0.95], color: bone, rough: 0.5 });
    kit.box({ size: [0.2, 0.13, 0.16], at: [0, 1.52, 0.24], round: 0.04, color: bone });
    kit.cone({ r: 0.03, h: 0.06, sides: 3, at: [0, 1.63, 0.35], color: deep });
    for (const x of [-0.055, 0, 0.055]) kit.box({ size: [0.012, 0.08, 0.02], at: [x, 1.52, 0.32], color: deep });
    for (const s of [-1, 1]) {
      kit.ball({ r: 0.062, at: [s * 0.085, 1.71, 0.31], color: deep });
      kit.ball({ r: 0.034, at: [s * 0.085, 1.71, 0.36], color: glow, glow: 1.6 });
      // skuldre med torne, ærmer og knoglehænder
      kit.ball({ r: 0.15, at: [s * 0.37, 1.36, 0], stretch: [1.1, 0.7, 1], color: deep, metal: 0.5, rough: 0.35 });
      kit.cone({ r: 0.06, h: 0.3, sides: 6, at: [s * 0.45, 1.52, 0], turn: [0, 0, s * -28], color: bone });
      kit.cone({ r: 0.13, h: 0.5, at: [s * 0.45, 1.13, 0.2], turn: [-48, 0, s * 12], color: robe, rough: 0.8 });
      kit.ball({ r: 0.075, at: [s * 0.48, 0.98, 0.4], color: bone });
    }

    // leen
    const le = kit.group({ at: [-0.5, 1.0, 0.42], turn: [6, 0, 5], swing: { axis: 'x', deg: 5, speed: 0.6 } });
    kit.cylinder({ in: le, r: 0.03, h: 1.75, at: [0, 0.05, 0], color: '#4a3527' });
    kit.plate({ in: le, points: [[0, 0.02], [0.22, 0.1], [0.44, 0.04], [0.6, -0.16], [0.4, -0.06], [0.2, -0.05], [0, -0.09]], thick: 0.03, at: [0, 0.88, 0], turn: [0, -70, 0], color: '#cfd8dc', metal: 0.9, rough: 0.2 });
    kit.crystal({ in: le, r: 0.09, faces: 20, at: [0, 0.94, 0], color: glow, glow: 1.2, spin: { axis: 'y', speed: 2 } });

    // parasitkongen på ryggen
    const orm = kit.group({ at: [0.14, 1.2, -0.3], swing: { axis: 'z', deg: 9, speed: 0.7 } });
    kit.tube({ in: orm, points: [[0, 0, 0], [0.12, 0.2, -0.12], [0.3, 0.38, -0.06], [0.3, 0.6, 0.06]], r: 0.075, color: '#d6577e', rough: 0.25 });
    kit.ball({ in: orm, r: 0.12, at: [0.3, 0.66, 0.08], color: '#e87a9a', rough: 0.25 });
    kit.ball({ in: orm, r: 0.045, at: [0.31, 0.68, 0.18], color: '#fff34d', glow: 1 });
    for (const x of [-0.06, 0, 0.06]) kit.cone({ in: orm, r: 0.03, h: 0.1, sides: 4, at: [0.3 + x, 0.8, 0.07], color: '#ffc61a', metal: 0.8, rough: 0.25 });

    // de små monstre kredser om ham
    const flok = kit.group({ at: [0, 0.42, 0], spin: { axis: 'y', speed: 1.6 } });
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2,
        m = kit.group({ in: flok, at: [Math.cos(a) * 0.74, 0, Math.sin(a) * 0.74], turn: [0, (-a * 180) / Math.PI, 0], bob: { by: 0.07, speed: 1.6, phase: i * 1.7 } });
      kit.ball({ in: m, r: 0.13, stretch: [0.9, 1.1, 1], color: i % 2 ? ghoul : '#8a4f9a', rough: 0.5 });
      for (const s of [-1, 1]) {
        kit.ball({ in: m, r: 0.032, at: [s * 0.05, 0.04, -0.12], color: '#fff34d', glow: 1.2 });
        kit.cone({ in: m, r: 0.03, h: 0.13, sides: 5, at: [s * 0.075, 0.16, 0], turn: [0, 0, s * -22], color: bone });
      }
    }
    // blodringen
    kit.ring({ r: 0.62, thick: 0.02, at: [0, 0.04, 0], turn: [90, 0, 0], color: glow, glow: 1 });
    kit.gun(0.5, 1.0, 0.5);
  },

  drop() {
    const a = random(0, 6.28);
    return { x: Math.cos(a) * 30, z: Math.sin(a) * 30 };
  },

  start() {
    this.side = 1;
    this.goal = null;
    this.still = 0;
    this.kills = 0;
  },

  // raketstyret kommer først på mellemafstand, og længere ude når fjenderne står i klump
  pick(me, d, crowd = false) {
    const order = d < RAKET_MIN ? ['shotgun', 'smg', 'rifle', 'pistol', 'sniper'] : d < (crowd ? 32 : 24) ? ['rocket', 'rifle', 'smg', 'sniper', 'pistol', 'shotgun'] : ['sniper', 'rifle', 'rocket', 'smg', 'pistol', 'shotgun'];
    const have = (f) => order.find((g) => me.weapons.some((w) => w.id === g && f(w)));
    return have((w) => w.ammo > 0) || have((w) => w.reserve > 0) || 'pistol';
  },

  think(me, world) {
    const z = world.zone,
      t = world.time;
    if (random() < 0.03 || (me.blocked && random() < 0.2)) this.side *= -1;
    let say = '';
    if (me.kills > this.kills) {
      this.kills = me.kills;
      say = UDVIKLET[Math.min(5, me.kills)];
    }
    // jager den svageste af dem, der er nogenlunde lige tæt på
    const e = [...world.enemies].sort((a, b) => a.distance + a.hp * 0.12 - b.distance - b.hp * 0.12)[0];
    if (!z.inside) return { move: goTo(z.next), aim: e ? lead(e) : z.next, fire: !!e && (me.weapon !== 'rocket' || e.distance >= RAKET_MIN), use: { id: 'blink', x: z.next.x, z: z.next.z }, say };

    // raketstyr på jorden: har han fuldt, tager han det dårligste våben i hånden, så det er det, der bliver byttet ud
    const raket = me.weapons.some((w) => w.id === 'rocket') ? null : world.loot.find((l) => l.what === 'rocket'),
      swap = raket && raket.distance < 3 && me.weapons.length > 2 ? ['sniper', 'shotgun', 'smg', 'rifle'].find((g) => me.weapons.some((w) => w.id === g)) : null;

    if (e) {
      const crowd = world.enemies.some((o) => o !== e && distance(o, e) < 4),
        gun = swap || this.pick(me, e.distance, crowd),
        safe = gun !== 'rocket' || (e.distance >= RAKET_MIN && canSee(lead(e, gun)) && !world.enemies.some((o) => o.distance < 6)),
        grab = raket && raket.distance < 10 && raket.distance < e.distance,
        range = WEAPONS[gun].range,
        back = away(e),
        round = around(e, this.side),
        weak = me.hp < 50 && e.hp > me.hp,
        pull = weak ? back : e.distance > Math.min(22, range * 0.7) ? toward(e) : e.distance < (gun === 'shotgun' ? 3 : 9) ? back : { x: 0, z: 0 },
        off = Math.abs(turnTo(angleTo(lead(e, gun))));
      let use = null;
      if (weak && me.ready.blink) use = { id: 'blink', x: me.x + (back.x + round.x) * 9, z: me.z + (back.z + round.z) * 9 };
      else if (weak && me.ready.smoke) use = { id: 'smoke', x: me.x + toward(e).x * 4, z: me.z + toward(e).z * 4 };
      else if (world.hits.length || me.hp < 80) use = 'decoy';
      return {
        move: grab ? goTo(raket) : e.distance > range ? goTo(e) : { x: round.x + pull.x * 0.9, z: round.z + pull.z * 0.9 },
        aim: lead(e, gun),
        weapon: gun,
        fire: safe && e.distance < range * 0.95 && off < (gun === 'rocket' ? 0.07 : 0.2),
        take: !!grab,
        use,
        say: say || RAAB[Math.floor(random(0, RAAB.length))],
      };
    }

    if (me.hp <= 60 && me.medkits) return { heal: true, say };
    if (world.hits.length) this.still = 0;
    if (t < this.still) return { aim: me.angle + 0.5 };
    if (me.hp <= 75 && me.ready.repair && !world.hits.length) {
      this.still = t + 3.1;
      return { use: 'repair', say: 'Jeg drikker jeres liv' };
    }
    const loot = raket || world.loot.find((l) =>
      l.what === 'medkit' ? me.medkits < 3 : l.what === 'ammo' ? me.weapons.some((w) => w.id !== 'pistol' && w.reserve < WEAPONS[w.id].mag) : me.weapons.length < 3 && !me.weapons.some((w) => w.id === l.what),
    );
    if (loot) return { move: goTo(loot), aim: loot, take: true, weapon: swap, use: loot.distance < 11 ? 'magnet' : null, say };

    const seen = world.radar.sort((a, b) => distance(a) - distance(b))[0];
    if (seen && me.hp > 60 && me.weapons.length > 1) this.goal = seen;
    if (!this.goal || distance(this.goal) < 3 || distance(this.goal, z.next) > z.next.r) {
      const a = random(0, 6.28),
        r = Math.sqrt(random()) * z.next.r * 0.9;
      this.goal = { x: z.next.x + Math.cos(a) * r, z: z.next.z + Math.sin(a) * r };
    }
    const near = world.hits[0] || world.sounds[0],
      low = me.weapons.find((w) => w.ammo < WEAPONS[w.id].mag * 0.6 && w.reserve > 0);
    return { move: goTo(this.goal), aim: near ? near.angle : this.goal, use: 'radar', reload: true, weapon: low ? low.id : this.pick(me, 18), say };
  },
};
