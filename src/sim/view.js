// Det, en bot får at vide: sig selv og det, den kan se og høre. Aldrig mere.
import { RULES, WEAPONS, ABILITIES, ZONE } from '../rules.js';
import { hitRound } from './world.js';
const r2 = (v) => Math.round(v * 100) / 100,
  TAU = Math.PI * 2;
export const gap = (a, b) => {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
};

export function canSee(g, b, e) {
  const dx = e.x - b.x,
    dz = e.z - b.z,
    l = Math.hypot(dx, dz);
  if (l > RULES.view) return false;
  if (l > RULES.near && Math.abs(gap(b.angle, Math.atan2(dz, dx))) > RULES.fov / 2) return false;
  for (const s of g.smokes) if (hitRound(s.x, s.z, s.r, b.x, b.z, dx, dz) < 2 && l > 1.5) return false;
  return g.world.sees(b.x, b.z, e.x, e.z);
}

export function selfView(g, b) {
  const w = b.weapons[b.cur],
    t = g.time;
  return {
    x: r2(b.x),
    z: r2(b.z),
    y: r2(b.y),
    vx: r2(b.vx),
    vz: r2(b.vz),
    angle: r2(b.angle),
    hp: Math.ceil(b.hp),
    weapon: w.id,
    ammo: w.ammo,
    weapons: b.weapons.map((q) => ({ id: q.id, ammo: q.ammo, reserve: q.reserve === Infinity ? 999 : q.reserve })),
    medkits: b.medkits,
    canFire: t >= b.next && !b.reloadAt && !b.healAt && w.ammo > 0,
    reloading: !!b.reloadAt,
    healing: !!b.healAt,
    slowed: t < b.slowUntil,
    onGround: b.ground,
    blocked: b.bumped,
    kills: b.kills,
    ready: Object.fromEntries(b.spec.abilities.map((a) => [a, t >= (b.cool[a] || 0)])),
    cooldown: Object.fromEntries(b.spec.abilities.map((a) => [a, r2(Math.max(0, (b.cool[a] || 0) - t))])),
  };
}

export function worldView(g, b) {
  const t = g.time,
    dist = (o) => r2(Math.hypot(o.x - b.x, o.z - b.z)),
    near = (a, c) => a.distance - c.distance,
    enemies = [];
  for (const e of g.bots) {
    if (e === b || !e.alive || !canSee(g, b, e)) continue;
    enemies.push({
      id: e.tag,
      x: r2(e.x),
      z: r2(e.z),
      vx: r2(e.vx),
      vz: r2(e.vz),
      angle: r2(e.angle),
      hp: Math.ceil(e.hp),
      weapon: e.weapons[e.cur].id,
      distance: dist(e),
    });
  }
  for (const d of g.decoys)
    if (d.by !== b && canSee(g, b, d))
      enemies.push({
        id: d.tag,
        x: r2(d.x),
        z: r2(d.z),
        vx: r2(d.vx),
        vz: r2(d.vz),
        angle: r2(d.angle),
        hp: d.hp,
        weapon: d.weapon,
        distance: dist(d),
      });
  const z = g.zone,
    v = {
      time: r2(t),
      alive: g.alive,
      enemies: enemies.sort(near),
      loot: g.loot
        .filter((l) => Math.hypot(l.x - b.x, l.z - b.z) < 35 && canSee(g, b, l))
        .map((l) => ({ id: l.id, what: l.what, x: r2(l.x), z: r2(l.z), distance: dist(l) }))
        .sort(near)
        .slice(0, 24),
      shots: g.shots
        .filter((s) => s.by !== b && Math.hypot(s.x - b.x, s.z - b.z) < 25 && canSee(g, b, s))
        .map((s) => ({ x: r2(s.x), z: r2(s.z), vx: r2(s.dx * s.w.speed), vz: r2(s.dz * s.w.speed), rocket: !!s.w.blast, distance: dist(s) }))
        .sort(near)
        .slice(0, 12),
      sounds: b.sounds,
      hits: b.hits,
      radar: b.radar,
      traps: g.traps
        .filter((q) => q.by !== b && Math.hypot(q.x - b.x, q.z - b.z) < 9 && canSee(g, b, q))
        .map((q) => ({ x: r2(q.x), z: r2(q.z), r: ABILITIES.trap.r })),
      zone: {
        x: r2(z.x),
        z: r2(z.z),
        r: r2(z.r),
        next: { x: r2(z.nx), z: r2(z.nz), r: r2(z.nr) },
        closing: z.closing,
        seconds: r2(Math.max(0, z.at - t)),
        damage: ZONE[z.stage].damage,
        inside: Math.hypot(b.x - z.x, b.z - z.z) < z.r,
      },
    };
  b.sounds = [];
  b.hits = [];
  b.radar = [];
  return v;
}

// kortet, som alle får udleveret inden kampen. Hvor våbnene ligger, står der ikke
export const mapView = (map) => ({
  size: r2(map.R),
  walls: map.boxes.filter((b) => !b.low).map(({ x, z, w, d }) => ({ x: r2(x), z: r2(z), w: r2(w), d: r2(d) })),
  low: map.boxes.filter((b) => b.low).map(({ x, z, w, d }) => ({ x: r2(x), z: r2(z), w: r2(w), d: r2(d) })),
});
export const weaponView = Object.fromEntries(
  Object.entries(WEAPONS).map(([id, w]) => [id, { id, ...w, reserve: w.reserve === Infinity ? 999 : w.reserve, blast: w.blast || 0 }]),
);
