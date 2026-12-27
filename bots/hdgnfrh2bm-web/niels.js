export default {
  name: 'Niels',
  about: 'Holder afstand og jagter loot.',
  color: '#ffc61a',

  move: 'wheels',
  abilities: ['decoy', 'blink', 'smoke'],

  design(kit) {
    kit.box({
      size: [1.5, 0.55, 0.8],
      at: [0, 0.75, 0],
      round: 0.12,
      color: '#ffc61a',
    });
    kit.box({
      size: [0.95, 0.65, 0.95],
      at: [0, 1.25, 0],
      round: 0.18,
      color: '#fff1a4',
    });
    kit.ball({
      r: 0.24,
      at: [0.32, 1.28, 0.48],
      color: '#1b2638',
      glow: 0.2,
    });
    kit.ball({
      r: 0.24,
      at: [-0.32, 1.28, 0.48],
      color: '#1b2638',
      glow: 0.2,
    });
    kit.cylinder({
      r: 0.42,
      top: 0.42,
      h: 0.55,
      sides: 12,
      at: [0, 1.75, 0],
      turn: [0, 0, 0],
      color: '#d99b16',
    });
  },

  drop(map) {
    const angle = random(0, Math.PI * 2);
    return {
      x: Math.cos(angle) * 18,
      z: Math.sin(angle) * 18,
    };
  },

  start(me, map) {
    this.strafe = 1;
    this.nextStrafe = 0;
    this.dodgeSide = 1;
    this.nextDodge = 0;
  },

  think(me, world) {
    const enemy = world.enemies[0];
    let dodge = null;
    let dodgePoint = null;
    let shotThreat = false;
    let imminentShot = false;
    let smokeThreat = false;
    const setDodge = (x, z) => {
      const side = this.dodgeSide || 1;
      dodge = { x: x * side, z: z * side };
      dodgePoint = { x: me.x + dodge.x * 8.5, z: me.z + dodge.z * 8.5 };
      if (world.time >= this.nextDodge) {
        this.dodgeSide = -side;
        this.nextDodge = world.time + random(0.35, 0.65);
      }
    };

    for (const shot of world.shots) {
      const rx = me.x - shot.x;
      const rz = me.z - shot.z;
      const vx = me.vx - shot.vx;
      const vz = me.vz - shot.vz;
      const speed2 = vx * vx + vz * vz;
      if (speed2 < 0.01) continue;

      const time = -(rx * vx + rz * vz) / speed2;
      if (time <= 0 || time > 0.8) continue;
      const miss = Math.hypot(rx + vx * time, rz + vz * time);
      if (miss > (shot.rocket ? 4.5 : 1.5)) continue;

      const relativeSpeed = Math.hypot(vx, vz) || 1;
      setDodge(-vz / relativeSpeed, vx / relativeSpeed);
      shotThreat = true;
      imminentShot = true;
      break;
    }

    if (!dodge) {
      const sound = world.sounds.find(
        (event) => event.kind === 'shot' || (event.kind === 'boom' && event.distance < 12),
      );
      if (sound) {
        setDodge(-Math.sin(sound.angle), Math.cos(sound.angle));
        shotThreat = true;
      }
    }

    if (!dodge && world.hits.length) {
      const hit = world.hits.reduce((strongest, current) =>
        current.damage > strongest.damage ? current : strongest,
      );
      setDodge(-Math.sin(hit.angle), Math.cos(hit.angle));
      shotThreat = true;
    }

    if (!dodge) {
      const attacker = world.enemies.find((foe) => {
        const facingUs = Math.atan2(me.z - foe.z, me.x - foe.x);
        const angle = Math.atan2(Math.sin(facingUs - foe.angle), Math.cos(facingUs - foe.angle));
        return Math.abs(angle) < 0.35 && foe.distance < (WEAPONS[foe.weapon]?.range || 45);
      });
      if (attacker) {
        const angle = Math.atan2(me.z - attacker.z, me.x - attacker.x);
        setDodge(-Math.sin(angle), Math.cos(angle));
        smokeThreat = true;
      }
    }

    const smokeUse =
      me.ready.smoke &&
      enemy &&
      enemy.distance < 25 &&
      smokeThreat &&
      (!shotThreat || !me.ready.blink);
    const decoyUse =
      me.ready.decoy && (shotThreat || (enemy && enemy.distance < 25))
        ? enemy && enemy.distance < 25
          ? { id: 'decoy', x: enemy.x, z: enemy.z }
          : 'decoy'
        : undefined;
    let dodgeUse;
    if (dodgePoint) {
      if (imminentShot && me.ready.blink) {
        dodgeUse = { id: 'blink', x: dodgePoint.x, z: dodgePoint.z };
      } else if (decoyUse) {
        dodgeUse = decoyUse;
      } else if (smokeUse) {
        dodgeUse = 'smoke';
      } else if (me.ready.blink) {
        dodgeUse = { id: 'blink', x: dodgePoint.x, z: dodgePoint.z };
      }
    }

    if (!dodge && me.hp < 45 && me.medkits > 0) {
      return { heal: true };
    }

    if (enemy) {
      const available = (id) =>
        me.weapons.some((owned) => owned.id === id && (owned.ammo > 0 || owned.reserve > 0));
      let targetWeapon = 'pistol';
      if (enemy.distance < WEAPONS.shotgun.range && available('shotgun')) {
        targetWeapon = 'shotgun';
      } else if (
        enemy.distance >= WEAPONS.shotgun.range &&
        enemy.distance <= WEAPONS.sniper.range &&
        available('sniper')
      ) {
        targetWeapon = 'sniper';
      } else if (enemy.distance >= 5 && enemy.distance <= WEAPONS.rocket.range && available('rocket')) {
        targetWeapon = 'rocket';
      } else if (available('rifle')) {
        targetWeapon = 'rifle';
      } else if (available('smg')) {
        targetWeapon = 'smg';
      }

      if (targetWeapon !== me.weapon) {
        return {
          weapon: targetWeapon,
          move: dodge,
          aim: lead(enemy, targetWeapon),
          use: dodgeUse || decoyUse,
        };
      }

      if (me.ammo === 0 && !me.reloading) {
        return { reload: true, move: dodge, aim: lead(enemy), use: dodgeUse || decoyUse };
      }

      if (enemy.distance < 10) {
        const retreat = away(enemy);
        if (dodge) {
          return {
            move: dodge,
            aim: lead(enemy),
            fire: me.canFire,
            use: dodgeUse,
          };
        }
        if (decoyUse) {
          return { move: retreat, aim: lead(enemy), fire: me.canFire, use: decoyUse };
        }
        if (me.ready.smoke) {
          return { move: retreat, aim: lead(enemy), fire: me.canFire, use: 'smoke' };
        }
        return { move: dodge || retreat, aim: lead(enemy), fire: me.canFire };
      }

      if (dodge) {
        return {
          move: dodge,
          aim: lead(enemy),
          fire: me.canFire,
          use: dodgeUse,
        };
      }

      if (world.time >= this.nextStrafe) {
        this.strafe *= -1;
        this.nextStrafe = world.time + random(0.35, 0.75);
      }
      return {
        move: around(enemy, this.strafe),
        aim: lead(enemy),
        fire: me.canFire,
        use: decoyUse,
      };
    }

    if (dodge) {
      return {
        move: dodge,
        use: dodgeUse,
      };
    }

    if (world.radar && world.radar.length) {
      const target = world.radar[0];
      return { move: goTo(target), aim: target };
    }

    const loot = world.loot[0];
    if (loot) {
      return {
        move: goTo(loot),
        take: true,
        aim: loot,
      };
    }

    if (world.zone && world.zone.next) {
      return { move: goTo(world.zone.next), aim: world.zone.next };
    }

    return {};
  },
};
