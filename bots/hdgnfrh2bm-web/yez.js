export default {
  name: 'YEZ',
  about: 'Hurtig jager, der holder afstand og lukker kampen.',
  color: '#b8ff29',

  move: 'wheels',
  abilities: ['blink', 'smoke', 'decoy'],

  design(kit) {
    kit.box({
      size: [1.5, 0.42, 0.82],
      at: [0, 0.62, 0],
      round: 0.16,
      color: '#b8ff29',
      metal: 0.35,
      rough: 0.25,
    });
    kit.box({
      size: [0.92, 0.72, 0.86],
      at: [0, 1.12, 0],
      round: 0.16,
      color: '#151923',
      metal: 0.45,
      rough: 0.2,
    });
    kit.ring({
      r: 0.38,
      thick: 0.06,
      at: [0, 1.16, 0.43],
      turn: [90, 0, 0],
      color: '#b8ff29',
      glow: 0.7,
    });
    kit.ball({
      r: 0.19,
      at: [-0.22, 1.18, 0.46],
      color: '#ecffbc',
      glow: 1,
    });
    kit.ball({
      r: 0.19,
      at: [0.22, 1.18, 0.46],
      color: '#ecffbc',
      glow: 1,
    });

    for (const side of [-1, 1]) {
      kit.cylinder({
        r: 0.33,
        top: 0.33,
        h: 0.18,
        sides: 12,
        at: [side * 0.73, 0.38, 0.05],
        turn: [0, 0, 90],
        color: '#30394a',
        metal: 0.5,
      });
      kit.box({
        size: [0.38, 0.18, 0.62],
        at: [side * 0.48, 1.58, 0],
        round: 0.08,
        color: '#b8ff29',
        metal: 0.3,
        spin: { axis: 'z', speed: side * 1.4 },
      });
    }

    kit.crystal({
      r: 0.14,
      faces: 8,
      at: [0, 1.75, 0],
      color: '#dfff96',
      glow: 1.2,
      spin: { axis: 'y', speed: 3 },
    });
    kit.gun(0, 1.02, 0.48);
  },

  drop(map) {
    const angle = random(0, Math.PI * 2);
    const radius = map.size * 0.45;
    return {
      x: Math.cos(angle) * radius,
      z: Math.sin(angle) * radius,
    };
  },

  start() {
    this.side = 1;
    this.nextStrafe = 0;
    this.goal = null;
    this.spinAngle = 0;
  },

  pickWeapon(me, distance) {
    const canUse = (id) =>
      me.weapons.some((weapon) => weapon.id === id);

    if (distance <= WEAPONS.shotgun.range && canUse('shotgun')) return 'shotgun';
    if (distance >= 30 && canUse('sniper')) return 'sniper';
    if (distance >= 10 && distance <= WEAPONS.rocket.range && canUse('rocket')) return 'rocket';
    if (distance <= WEAPONS.rifle.range && canUse('rifle')) return 'rifle';
    if (distance <= WEAPONS.smg.range && canUse('smg')) return 'smg';
    return me.weapon;
  },

  think(me, world) {
    const zone = world.zone;

    if (!zone.inside) {
      const enemy = world.enemies[0];
      return {
        move: goTo(zone.next),
        aim: enemy ? lead(enemy) : zone.next,
        use: me.ready.blink
          ? { id: 'blink', x: zone.next.x, z: zone.next.z }
          : null,
      };
    }

    this.spinAngle = ((this.spinAngle || me.angle) + 0.32) % (Math.PI * 2);
    const orbit = {
      x: Math.cos(this.spinAngle),
      z: Math.sin(this.spinAngle),
    };

    if (me.hp <= 50 && me.medkits > 0 && !world.hits.length) {
      return { heal: true, move: orbit, aim: this.spinAngle };
    }

    const enemy = [...world.enemies].sort((a, b) =>
      a.distance + a.hp * 0.08 - (b.distance + b.hp * 0.08),
    )[0];

    if (enemy) {
      const distance = enemy.distance;
      let gun = this.pickWeapon(me, distance);
      if (gun === 'rocket' && distance < 8) {
        gun = me.weapons.some((weapon) => weapon.id === 'shotgun')
          ? 'shotgun'
          : 'smg';
      }

      if (gun !== me.weapon) {
        return {
          weapon: gun,
          aim: lead(enemy, gun),
          move: orbit,
        };
      }

      if (me.ammo === 0 && !me.reloading) {
        return {
          reload: true,
          aim: lead(enemy),
          move: orbit,
        };
      }

      let use = null;
      if (world.hits.length && me.ready.decoy) {
        use = 'decoy';
      } else if (distance < 20 && me.ready.smoke && world.hits.length) {
        use = 'smoke';
      } else if (distance < 13 && me.ready.blink) {
        const back = away(enemy);
        use = {
          id: 'blink',
          x: me.x + back.x * 9,
          z: me.z + back.z * 9,
        };
      }

      const safeDistance =
        gun !== 'rocket' ||
        (distance >= 8 && !world.enemies.some((foe) => foe.distance < 6));

      return {
        move: orbit,
        aim: this.spinAngle,
        fire:
          me.canFire &&
          distance < WEAPONS[gun].range * 0.95 &&
          safeDistance,
        use,
        say: distance < 12 ? 'YEZ taker over!' : 'YEZ sees you.',
      };
    }

    if (me.hp < 75 && me.medkits > 0) {
      return { heal: true, say: 'YEZ heals.' };
    }

    let lowestAmmo = null;
    for (const weapon of me.weapons) {
      if (weapon.id === 'pistol') continue;
      if (
        weapon.reserve > 0 &&
        weapon.ammo < WEAPONS[weapon.id].mag * 0.35 &&
        (!lowestAmmo || weapon.ammo < lowestAmmo.ammo)
      ) {
        lowestAmmo = weapon;
      }
    }

    if (me.reloading) {
      return {};
    }

    const loot = world.loot
      .filter((item) => item.distance < 40)
      .sort((a, b) => {
        const score = (item) =>
          item.what === 'medkit'
            ? me.medkits < 3 ? 0 : 5
            : item.what === 'ammo'
              ? lowestAmmo ? 1 : 5
              : me.weapons.length < 3 &&
                !me.weapons.some((weapon) => weapon.id === item.what)
                ? 0
                : 5;
        return score(a) - score(b) || a.distance - b.distance;
      })[0];

    if (loot) {
      return {
        move: orbit,
        aim: loot,
        take: loot.distance < 1.8,
        say: 'YEZ needs that.',
      };
    }

    if (!this.goal || distance(this.goal) < 4) {
      const angle = random(0, Math.PI * 2);
      const radius = Math.sqrt(random()) * zone.next.r * 0.75;
      this.goal = {
        x: zone.next.x + Math.cos(angle) * radius,
        z: zone.next.z + Math.sin(angle) * radius,
      };
    }

    return {
      move: goTo(this.goal),
      aim: this.spinAngle,
      reload: !!lowestAmmo,
      weapon: lowestAmmo ? lowestAmmo.id : me.weapon,
    };
  },
};
