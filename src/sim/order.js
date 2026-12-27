// Det eneste, en bot kan sende tilbage: ønsker for sin egen krop.
// Alt andet end felterne herunder bliver smidt væk, og alle tal bliver holdt inden for reglerne.
import { WEAPONS } from '../rules.js';
const num = (v) => typeof v === 'number' && Number.isFinite(v),
  far = (v) => Math.max(-500, Math.min(500, v));
export const tidy = (s, n) =>
  String(s ?? '')
    .replace(/[^\p{L}\p{N} '’!?.,:;()+*&%#@/_-]/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n);

export function readOrder(o, b) {
  const c = { mx: 0, mz: 0, aim: b.angle, fire: false, reload: false, jump: false, take: false, heal: false, weapon: null, use: null, say: '' };
  if (!o || typeof o !== 'object') return c;
  if (o.move && num(o.move.x) && num(o.move.z)) {
    const x = far(o.move.x),
      z = far(o.move.z),
      l = Math.max(1, Math.hypot(x, z));
    c.mx = x / l;
    c.mz = z / l;
  }
  if (num(o.aim)) c.aim = o.aim % (Math.PI * 2);
  else if (o.aim && num(o.aim.x) && num(o.aim.z) && Math.hypot(o.aim.x - b.x, o.aim.z - b.z) > 0.05) c.aim = Math.atan2(o.aim.z - b.z, o.aim.x - b.x);
  for (const k of ['fire', 'reload', 'jump', 'take', 'heal']) c[k] = o[k] === true;
  if (typeof o.weapon === 'string' && Object.hasOwn(WEAPONS, o.weapon)) c.weapon = o.weapon;
  const u = typeof o.use === 'string' ? { id: o.use } : o.use;
  if (u && typeof u === 'object' && typeof u.id === 'string' && b.spec.abilities.includes(u.id))
    c.use = { id: u.id, x: num(u.x) ? far(u.x) : null, z: num(u.z) ? far(u.z) : null };
  if (typeof o.say === 'string') c.say = tidy(o.say, 28);
  return c;
}
