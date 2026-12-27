// Denne kode kører inde i sandkassen før botten. Den giver botten dens hjælpere og byggesættet til design.
// Den må ikke bruge noget herudefra: den bliver sendt ind som tekst.
function inside() {
  const { __log: L, __path: P, __see: S, __rnd: N, __data: D } = globalThis;
  for (const k of ['__log', '__path', '__see', '__rnd', '__data']) delete globalThis[k];
  const { WEAPONS, ABILITIES, MOVES, RULES } = JSON.parse(D),
    parse = JSON.parse,
    str = JSON.stringify,
    out = (v) => {
      const s = str(v ?? null);
      return s === undefined || s.length > 60000 ? 'null' : s;
    };
  const say = (v) => (typeof v === 'string' ? v : v instanceof Error ? `${v.name}: ${v.message}` : (str(v) ?? String(v)));
  const log = (...a) => L(a.map(say).join(' ').slice(0, 200));
  let me = { x: 0, z: 0, angle: 0, weapon: 'pistol' };
  Math.random = N;
  Object.assign(globalThis, {
    console: { log, warn: log, error: log, info: log },
    log,
    WEAPONS,
    ABILITIES,
    MOVES,
    RULES,
    random: (a = 0, b = 1) => a + (b - a) * N(),
    distance: (a, b = me) => Math.hypot(a.x - b.x, a.z - b.z),
    angleTo: (p, from = me) => Math.atan2(p.z - from.z, p.x - from.x),
    turnTo: (a, b = me.angle) => Math.atan2(Math.sin(a - b), Math.cos(a - b)),
    toward: (p) => {
      const l = Math.hypot(p.x - me.x, p.z - me.z) || 1;
      return { x: (p.x - me.x) / l, z: (p.z - me.z) / l };
    },
    away: (p) => {
      const l = Math.hypot(p.x - me.x, p.z - me.z) || 1;
      return { x: (me.x - p.x) / l, z: (me.z - p.z) / l };
    },
    around: (p, side = 1) => {
      const l = Math.hypot(p.x - me.x, p.z - me.z) || 1;
      return { x: (-(p.z - me.z) / l) * side, z: ((p.x - me.x) / l) * side };
    },
    lead: (e, weapon = me.weapon) => {
      const v = WEAPONS[weapon].speed;
      let t = Math.hypot(e.x - me.x, e.z - me.z) / v;
      for (let i = 0; i < 2; i++) t = Math.hypot(e.x + e.vx * t - me.x, e.z + e.vz * t - me.z) / v;
      return { x: e.x + e.vx * t, z: e.z + e.vz * t };
    },
    goTo: (p) => {
      if (!p || Math.hypot(p.x - me.x, p.z - me.z) < 0.3) return { x: 0, z: 0 };
      const s = P(+p.x, +p.z),
        q = s ? parse(s) : [p.x, p.z],
        x = q[0] - me.x,
        z = q[1] - me.z,
        l = Math.hypot(x, z) || 1;
      return { x: x / l, z: z / l };
    },
    canSee: (p) => S(+p.x, +p.z),
  });

  // ------------------------------------------------ byggesættet
  const make = () => {
    const parts = [],
      add = (s, o) => {
        parts.push({ ...o, s });
        return parts.length - 1;
      },
      kit = { hand: null };
    for (const s of ['group', 'box', 'ball', 'cylinder', 'cone', 'capsule', 'ring', 'crystal', 'lathe', 'plate', 'tube']) kit[s] = (o = {}) => add(s, o);
    kit.gun = (x, y, z) => (kit.hand = [x, y, z]);
    return { kit, parts };
  };
  let bot = null;
  return {
    __take: (b) => {
      if (!b || typeof b !== 'object') return 'null';
      bot = b;
      const { kit, parts } = make();
      if (typeof b.design === 'function') b.design(kit);
      return out({
        name: b.name,
        color: b.color,
        move: b.move,
        abilities: b.abilities,
        about: b.about,
        parts: parts.slice(0, 200),
        hand: kit.hand,
        has: { think: typeof b.think === 'function', drop: typeof b.drop === 'function', start: typeof b.start === 'function' },
      });
    },
    __drop: (s) => out(typeof bot.drop === 'function' ? bot.drop(parse(s)) : null),
    __start: (s) => {
      const [m, map] = parse(s);
      me = m;
      if (typeof bot.start === 'function') bot.start(m, map);
      return 'null';
    },
    __think: (s) => {
      const [m, w] = parse(s);
      me = m;
      return out(bot.think(m, w));
    },
  };
}
export const PRELUDE = `(${inside.toString()})()`;
