// Gennemgår det, en bot siger om sig selv, og bygger en ren udgave. Kun kendte felter og lovlige tal slipper igennem.
import { MOVES, ABILITIES, RULES, LIMITS } from '../rules.js';
import { tidy } from '../sim/order.js';
const n = (v, a, b, or) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(Math.max(a, Math.min(b, v)) * 1000) / 1000 : or),
  col = (v, or = '#9fb4bd') => (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v) ? v.toLowerCase() : or),
  xyz = (v, m, or = [0, 0, 0]) => (Array.isArray(v) ? [0, 1, 2].map((i) => n(v[i], -m, m, or[i])) : or),
  when = (v) => (v === 'walk' ? 'walk' : 'always'),
  axis = (v, or) => (['x', 'y', 'z'].includes(v) ? v : or);
const list = (v, most, dims, m) =>
  Array.isArray(v)
    ? v
        .slice(0, most)
        .filter(Array.isArray)
        .map((p) => Array.from({ length: dims }, (_, i) => n(p[i], -m, m, 0)))
    : [];
const sizes = {
  box: (o) => {
    const s = Array.isArray(o.size) ? o.size : [];
    return { size: [0, 1, 2].map((i) => n(s[i], 0.01, 2.4, 0.4)), round: n(o.round, 0, 0.5, 0) };
  },
  ball: (o) => ({ r: n(o.r, 0.01, 1.2, 0.3) }),
  cylinder: (o) => ({ r: n(o.r, 0.01, 1.2, 0.2), top: n(o.top, 0, 1.2, n(o.r, 0.01, 1.2, 0.2)), h: n(o.h, 0.01, 2.4, 0.4), sides: Math.round(n(o.sides, 3, 32, 20)) }),
  cone: (o) => ({ r: n(o.r, 0.01, 1.2, 0.2), h: n(o.h, 0.01, 2.4, 0.4), sides: Math.round(n(o.sides, 3, 32, 20)) }),
  capsule: (o) => ({ r: n(o.r, 0.01, 1, 0.12), h: n(o.h, 0.01, 2.4, 0.4) }),
  ring: (o) => ({ r: n(o.r, 0.02, 1.2, 0.3), thick: n(o.thick, 0.005, 0.5, 0.06), arc: n(o.arc, 5, 360, 360) }),
  crystal: (o) => ({ r: n(o.r, 0.01, 1.2, 0.3), faces: [4, 8, 12, 20].includes(o.faces) ? o.faces : 20 }),
  lathe: (o) => ({ points: list(o.points, 24, 2, 2.4).map(([r, y]) => [Math.abs(r), y]) }),
  plate: (o) => ({ points: list(o.points, 32, 2, 2.4), thick: n(o.thick, 0.01, 1.5, 0.08), round: n(o.round, 0, 0.1, 0) }),
  tube: (o) => ({ points: list(o.points, 16, 3, 2.4), r: n(o.r, 0.005, 0.5, 0.05) }),
  group: () => ({}),
};

export function readSpec(raw, notes = []) {
  if (!raw || typeof raw !== 'object') throw new Error('Filen skal slutte med: export default { name, think, … }');
  if (!raw.has?.think) throw new Error('Botten mangler funktionen think(me, world)');
  const move = Object.hasOwn(MOVES, raw.move) ? raw.move : 'walker';
  if (raw.move !== undefined && move !== raw.move) notes.push(`Bevægelsen "${tidy(raw.move, 20)}" findes ikke. Botten går i stedet.`);
  let left = RULES.points;
  const abilities = [];
  for (const a of Array.isArray(raw.abilities) ? raw.abilities.slice(0, 20) : []) {
    if (typeof a !== 'string' || !Object.hasOwn(ABILITIES, a)) notes.push(`Evnen "${tidy(a, 20)}" findes ikke.`);
    else if (abilities.includes(a)) continue;
    else if (ABILITIES[a].cost > left) notes.push(`Der er ikke point nok til ${a}. Den koster ${ABILITIES[a].cost}, og der er ${left} tilbage.`);
    else {
      abilities.push(a);
      left -= ABILITIES[a].cost;
    }
  }
  const color = col(raw.color, '#ffc61a'),
    parts = [],
    where = new Map();
  if (raw.parts?.length > LIMITS.parts) notes.push(`Designet har ${raw.parts.length} dele. Kun de første ${LIMITS.parts} kommer med.`);
  for (const [i, o] of (Array.isArray(raw.parts) ? raw.parts : []).entries()) {
    if (parts.length >= LIMITS.parts) break;
    if (!o || !Object.hasOwn(sizes, o.s)) continue;
    const p = { s: o.s, ...sizes[o.s](o), at: xyz(o.at, 2.6), turn: xyz(o.turn, 360) };
    if ((['lathe', 'tube'].includes(o.s) && p.points.length < 2) || (o.s === 'plate' && p.points.length < 3)) {
      notes.push(`Del ${i + 1} (${o.s}) har for få punkter og er sprunget over.`);
      continue;
    }
    if (o.stretch) p.stretch = xyz(o.stretch, 4, [1, 1, 1]).map((v) => Math.max(0.05, v));
    if (o.s !== 'group') {
      p.color = col(o.color, color);
      p.metal = n(o.metal, 0, 1, 0);
      p.rough = n(o.rough, 0, 1, 0.6);
      p.glow = n(o.glow, 0, 3, 0);
      p.clear = n(o.clear, 0, 0.3, 0);
    }
    if (where.has(o.in)) p.in = where.get(o.in);
    if (o.spin) p.spin = { axis: axis(o.spin.axis, 'y'), speed: n(o.spin.speed, -30, 30, 2), when: when(o.spin.when) };
    if (o.swing) p.swing = { axis: axis(o.swing.axis, 'x'), deg: n(o.swing.deg, -120, 120, 25), speed: n(o.swing.speed, 0, 6, 1), phase: n(o.swing.phase, -10, 10, 0), when: when(o.swing.when) };
    if (o.bob) p.bob = { by: n(o.bob.by, -0.5, 0.5, 0.05), speed: n(o.bob.speed, 0, 6, 1), phase: n(o.bob.phase, -10, 10, 0), when: when(o.bob.when) };
    where.set(i, parts.length);
    parts.push(p);
  }
  return {
    name: tidy(raw.name, 18) || 'Navnløs',
    about: tidy(raw.about, 90),
    color,
    move,
    abilities,
    left,
    parts,
    hand: xyz(raw.hand, 1.4, [0.45, 0.95, 0.3]),
    drops: !!raw.has.drop,
  };
}
