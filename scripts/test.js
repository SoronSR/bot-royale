// npm test        Prøver at snyde på alle de måder, vi kender. Alt skal mislykkes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Brain } from '../src/brain/sandbox.js';
import { Game } from '../src/sim/game.js';
import { RULES, WEAPONS, ABILITIES, MOVES } from '../src/rules.js';
import { canSee } from '../src/sim/view.js';
import { makeMap, MAPS } from '../src/sim/map.js';
import { World } from '../src/sim/world.js';
import { begin, hear, room } from '../src/net/match.js';
import { listBots, readBot } from '../server/files.js';
import { makeBody } from '../src/render/body.js';
import { Box3, Vector3 } from 'three';
import { scan } from './scan.js';
import { allowed } from './guard.js';
const bot = (think, more = '') => `export default { name: 'T', ${more} think(me, world) { ${think} } }`;
const fight = async (codes, sec = 12, each) => {
  const E = [];
  for (const [i, c] of codes.entries()) {
    const brain = await Brain.load(c, i + 1);
    E.push({ spec: brain.spec, brain, spot: { x: 14 + i * 7, z: 30 } });
  }
  const g = new Game(E, 5);
  while (g.time < sec && !g.result) {
    g.step();
    each?.(g);
  }
  E.forEach((e) => e.brain.close());
  return g;
};
const idle = bot('return {}');
let n = 0;
const test = async (name, f) => {
  await f();
  n++;
  console.log('ok  ' + name);
};

await test('AGENTS.md og CLAUDE.md er ens', () => assert.equal(readFileSync('AGENTS.md', 'utf8'), readFileSync('CLAUDE.md', 'utf8')));
await test('reglerne kan ikke ændres', () => {
  assert.throws(() => (RULES.hp = 999));
  assert.throws(() => (WEAPONS.pistol.damage = 999));
});
await test('en bot når hverken filer, net eller proces', async () => {
  const b = await Brain.load(bot(`return { say: [typeof process, typeof require, typeof fetch, typeof WebSocket, typeof setTimeout, typeof __log, typeof __data].join('') === 'undefined'.repeat(7) ? 'lukket' : 'hul' }`));
  assert.equal(b.think({}, {}).say, 'lukket');
  const c = await Brain.load(bot(`return { say: String(log.constructor('return typeof process')()) }`));
  assert.equal(c.think({}, {}).say, 'undefined');
  b.close();
  c.close();
});
await test('import er forbudt', async () => {
  await assert.rejects(Brain.load(`import fs from 'node:fs'; ${idle}`));
});
await test('uendelige løkker bliver stoppet', async () => {
  await assert.rejects(Brain.load(`for(;;){} ${idle}`));
  const b = await Brain.load(bot('for(;;){}')),
    t = performance.now();
  for (let i = 0; i < 30; i++) b.think({}, {});
  assert.ok(performance.now() - t < 1500);
  assert.equal(b.lost, 30);
  b.close();
});
await test('en bot kan ikke æde hukommelsen', async () => {
  const b = await Brain.load(bot('const a = []; for (;;) a.push(new Array(9999).fill(1))'));
  assert.equal(b.think({}, {}), null);
  b.close();
});
await test('uendelig rekursion og kæmpe svar gør ingen skade', async () => {
  for (const s of ['const f = () => f(); return f()', `return { say: 'x'.repeat(5e6) }`, 'const a = {}; a.a = a; return a']) {
    const b = await Brain.load(bot(s));
    assert.equal(b.think({}, {}), null);
    b.close();
  }
});
await test('HP, skade og sted i svaret bliver ignoreret', async () => {
  const cheat = bot('me.hp = 9999; me.x = 0; WEAPONS_X = 1; return { hp: 9999, damage: 500, x: 0, z: 0, kills: 9, move: { x: 1e9, z: 0 }, speed: 99, __proto__: { hp: 1 } }').replace('WEAPONS_X = 1;', 'WEAPONS.pistol.damage = 999; RULES.hp = 999;');
  await fight([cheat, idle], 10, (g) => {
    const b = g.bots[0];
    assert.ok(b.hp <= RULES.hp && b.kills === 0);
    assert.ok(Math.hypot(b.vx, b.vz) <= b.move.speed + 0.01 && Number.isInteger(b.hp));
  });
});
await test('skade, HP og fart er hele tal, og procenter bliver ignoreret', async () => {
  for (const w of Object.values(WEAPONS)) assert.ok([w.damage, ...(w.near || []).map((q) => q[1])].every(Number.isInteger));
  for (const m of Object.values(MOVES)) assert.ok([m.speed, m.side, m.air ?? 0].every(Number.isInteger));
  const g = await fight([bot(`return { move: { x: '200%', z: '200%' }, damage: '150%', hp: '200%' }`), idle], 8);
  assert.ok(g.bots[0].vx === 0 && g.bots[0].hp === RULES.hp);
});
await test('ulovlige tal bliver ikke til noget', async () => {
  const g = await fight([bot(`return { move: { x: NaN, z: Infinity }, aim: 1 / 0, use: { id: 'blink', x: {}, z: [] }, weapon: '__proto__', say: {} }`), idle], 8);
  assert.ok(Number.isFinite(g.bots[0].x) && Number.isFinite(g.bots[0].angle));
});
await test('man kan ikke bruge evner, man ikke har købt, eller købe for mere end 10 point', async () => {
  const g = await fight([bot(`return { use: 'blink' }`, `abilities: ['repair', 'dash', 'blink', 'shield', 'cloak', 'trap', 'smoke'],`), idle], 8);
  assert.deepEqual(g.bots[0].spec.abilities, ['repair', 'dash', 'smoke']);
  assert.deepEqual(g.bots[0].cool, {});
});
await test('alle våben giver præcis den skade, der står i reglerne', async () => {
  for (const id of Object.keys(WEAPONS)) {
    if (WEAPONS[id].blast) continue;
    const E = [];
    for (let i = 0; i < 2; i++) {
      const brain = await Brain.load(i ? idle : bot('return { aim: world.enemies[0], fire: !!world.enemies[0] }'), i + 1);
      E.push({ spec: brain.spec, brain, spot: { x: 14 + i * 7, z: 30 } });
    }
    const g = new Game(E, 5),
      a = g.bots[0];
    a.weapons = [{ id, ammo: 5, reserve: 0 }];
    a.angle = 0;
    const seen = new Set();
    const hurt = g.hurt.bind(g);
    g.hurt = (b, by, d, what, an) => (what === id && seen.add(d), hurt(b, by, d, what, an));
    while (g.time < 9 && !g.result) g.step();
    assert.deepEqual([...seen], [WEAPONS[id].damage], id);
    E.forEach((e) => e.brain.close());
  }
});
await test('ingen evne gør en bot usynlig, uovervindelig eller blokerer skade', async () => {
  for (const id of Object.keys(ABILITIES)) {
    const E = [];
    for (const [i, c] of [idle, bot(`return { use: '${id}' }`, `abilities: ['${id}'],`)].entries()) {
      const brain = await Brain.load(c, i + 1);
      E.push({ spec: brain.spec, brain, spot: { x: 14 + i * 7, z: 30 } });
    }
    const g = new Game(E, 5),
      [a, b] = g.bots;
    while (!b.cool[id] && g.time < 9) g.step();
    assert.ok(b.cool[id], id);
    for (let i = 0; i < 40; i++) {
      const hp = b.hp;
      g.hurt(b, a, 1, 'pistol', 0);
      assert.equal(b.hp, hp - 1, id);
      g.smokes = []; // røg skjuler et sted for alle, ikke en bot
      a.angle = Math.atan2(b.z - a.z, b.x - a.x);
      if (g.world.sees(a.x, a.z, b.x, b.z)) assert.ok(canSee(g, a, b), id);
      g.step();
    }
    E.forEach((e) => e.brain.close());
  }
});
await test('banen kan ikke ændres', async () => {
  const m = makeMap(),
    was = JSON.stringify(MAPS);
  assert.throws(() => (MAPS.cage.R = 99));
  assert.throws(() => MAPS.cage.boxes.pop());
  assert.throws(() => (MAPS.cage = m));
  assert.throws(() => (m.R = 99));
  assert.throws(() => (m.boxes[0].x = 99));
  assert.throws(() => m.boxes.pop());
  await fight([`export default { start(me, map) { map.size = 999; map.walls.length = 0 }, think() { return { map: { walls: [] }, walls: [] } } }`, idle], 6);
  assert.equal(JSON.stringify(MAPS), was);
});
for (const id of Object.keys(MAPS)) await test(`ingen kan gå gennem vægge eller forlade banen: ${MAPS[id].name}`, async () => {
  // vilde bots, der løber, hopper, spurter og teleporterer ind i alting, med alle slags bevægelse
  const wild = (move, ab) =>
    `export default { move: '${move}', abilities: ${JSON.stringify(ab)}, start() { this.a = 0 }, think(me) { if (me.blocked || random() < 0.03) this.a = random(0, 6.28); const p = { x: me.x + Math.cos(this.a) * 99, z: me.z + Math.sin(this.a) * 99 }; return { move: { x: Math.cos(this.a), z: Math.sin(this.a) }, jump: true, aim: this.a, use: { id: random() < 0.5 ? 'dash' : 'blink', ...p } } } }`;
  const E = [];
  for (const [i, m] of [...Object.keys(MOVES), ...Object.keys(MOVES)].entries()) {
    const brain = await Brain.load(wild(m, ['dash', 'blink']), i + 1);
    E.push({ spec: brain.spec, brain });
  }
  const g = new Game(E, 9, id);
  let blinks = 0;
  g.hurt = () => {};
  const at = g.bots.map((b) => [b.x, b.z]);
  while (g.time < 120) {
    for (const b of g.bots) if ((b.cool.blink || 0) > g.time + 1) b.cool.blink = g.time + 1;
    g.events = [];
    g.step();
    blinks += g.events.filter((e) => e.a === 'blink').length;
    for (const [i, b] of g.bots.entries()) {
      assert.ok(g.world.out(b.x, b.z) <= g.map.R - RULES.radius + 0.11, 'ude af buret');
      assert.ok(!g.world.touches(b.x, b.z, RULES.radius - 0.11), 'inde i en væg');
      assert.ok(g.world.sees(...at[i], b.x, b.z), 'gennem en væg');
      at[i] = [b.x, b.z];
    }
  }
  assert.ok(blinks > 200);
  E.forEach((e) => e.brain.close());
});
await test('begge baner er ens fra alle fire sider, og alle ting kan nås', () => {
  for (const m of Object.values(MAPS)) {
    const w = new World(m),
      key = (L) => L.map((q) => q.join()).sort().join(' ');
    assert.equal(key(m.boxes.map((b) => [b.x || 0, b.z || 0, b.w, b.d])), key(m.boxes.map((b) => [-b.z || 0, b.x || 0, b.d, b.w])), m.name);
    for (const s of m.spots) assert.ok(!w.blocked(s.x, s.z) && w.path(2.6, 2.6, s.x, s.z).length, `${m.name} ${s.x},${s.z}`);
    for (const b of m.boxes) for (const i of [-1, 1]) for (const j of [-1, 1]) assert.ok(w.out(b.x + (i * b.w) / 2, b.z + (j * b.d) / 2) < m.R, m.name);
    // et skud stopper altid ved buret, uanset retning
    for (let a = 0; a < 6.3; a += 0.05) {
      const t = w.ray(Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * 99, Math.sin(a) * 99);
      assert.ok(t <= 1 && w.out(Math.cos(a) * (20 + 99 * t), Math.sin(a) * (20 + 99 * t)) <= m.R + 0.001, m.name);
    }
  }
});
await test('ingen evne ændrer på en anden bot', async () => {
  for (const id of Object.keys(ABILITIES)) {
    const E = [];
    for (const [i, c] of [idle, bot(`return { use: '${id}' }`, `abilities: ['${id}'],`)].entries()) {
      const brain = await Brain.load(c, i + 1);
      E.push({ spec: brain.spec, brain, spot: { x: 14 + i * 7, z: 30 } });
    }
    const g = new Game(E, 5),
      see = () => {
        const { x, z, y, vx, vz, hp, angle, weapons, cool, medkits, alive } = g.bots[0];
        return JSON.stringify({ x, z, y, vx, vz, hp, angle, weapons, cool, medkits, alive });
      };
    while (g.time < 4) g.step();
    const was = see();
    while (g.time < 11) g.step();
    assert.ok(g.bots[1].cool[id], id);
    assert.equal(see(), was, id);
    E.forEach((e) => e.brain.close());
  }
});
await test('alle kroppe er præcis lige store', async () => {
  for (const size of [[0.01, 0.01, 0.01], [2.4, 0.1, 2.4], [0.1, 2.4, 0.1]]) {
    const b = await Brain.load(`export default { think() {}, design(kit) { kit.box({ size: ${JSON.stringify(size)}, at: [1, 1, 0] }) } }`),
      s = new Box3().setFromObject(makeBody(b.spec).root).getSize(new Vector3());
    assert.ok(Math.abs(s.y - RULES.size.high) < 1e-3 && Math.abs(Math.max(s.x, s.z) - RULES.size.wide) < 1e-3);
    b.close();
  }
});
await test('en bot får ikke navn eller ejer på fjender at vide og ser ikke gennem vægge', async () => {
  const g = await fight([bot(`if (world.enemies[0]) log(Object.keys(world.enemies[0]).join()); return { aim: 0 }`), idle], 6);
  const keys = g.bots[0].brain.logs[0];
  assert.ok(keys && !/name|who|owner|spec/.test(keys));
  assert.equal(g.world.sees(0, -10, 0, 10), false);
});
await test('et design kan ikke indeholde kode eller sprænge rammerne', async () => {
  const b = await Brain.load(`export default { name: '<img src=x onerror=alert(1)>', color: 'url(x)', think() {}, design(kit) { for (let i = 0; i < 150; i++) kit.box({ size: [1e9, 1, 1], color: '"><script>', in: 9999, evil: () => 1 }) } }`);
  assert.ok(!/[<>"=]/.test(b.spec.name));
  assert.match(b.spec.color, /^#[0-9a-f]{6}$/);
  assert.equal(b.spec.parts.length, 80);
  assert.ok(b.spec.parts.every((p) => p.size[0] <= 2.4 && /^#[0-9a-f]{6}$/.test(p.color) && !('evil' in p)));
  b.close();
});
await test('styrer man selv, gælder de samme regler', async () => {
  const g = await fight([idle, idle], 8, (g) => {
    g.bots[0].pilot = () => ({ move: { x: 50, z: 50 }, hp: 999, use: 'blink' });
    assert.ok(g.bots[0].hp <= RULES.hp && Math.hypot(g.bots[0].vx, g.bots[0].vz) <= g.bots[0].move.speed + 0.01);
  });
  assert.deepEqual(g.bots[0].cool, {});
});
await test('en pull request må kun røre forfatterens egen mappe', () => {
  const f = (path, mode = '100644', status = 'A') => allowed([{ path, mode, status }], 'Simon').length;
  assert.equal(f('bots/simon/bot.js'), 0);
  for (const p of ['src/rules.js', 'bots/rune/bot.js', 'bots/simon2/bot.js', 'bots/_skabelon/bot.js', 'CLAUDE.md', '.github/workflows/bots.yml', 'bots/simon/../rune/bot.js', 'bots/simon/model.glb', 'bots/simon/x/y.js']) assert.equal(f(p), 1, p);
  assert.equal(f('bots/simon/bot.js', '120000'), 1);
});
await test('runder, værtens valg og tilskuere', async () => {
  const got = new Map(),
    wait = async (f, what) => {
      for (let i = 0; i < 400; i++) {
        if (f()) return;
        await new Promise((r) => setTimeout(r, 20));
      }
      assert.fail(what);
    },
    of = (id, k) => (got.get(id) || []).filter((m) => (k ? m.k === k : !m.k)),
    enter = (id) => {
      got.set(id, []);
      hear({ k: 'in', id, name: `P${id}` });
    },
    tell = (id, m) => hear({ k: 'm', id, m });
  begin(
    ({ to, s }) => {
      if (s) for (const [id, L] of got) if (!to || to === id) L.push(JSON.parse(s));
    },
    { name: 'T', listBots, readBot },
  );
  enter(1);
  enter(2); // har ingen bot
  for (const n of [1, 2]) {
    tell(1, { k: 'add', file: '_skabelon/bot.js' });
    await wait(() => room.seats.size === n, 'bot sat ind');
    await new Promise((r) => setTimeout(r, 450));
  }
  // kun værten bestemmer, og kun lovlige valg tæller
  for (const m of [{ k: 'goal', n: 9 }, { k: 'map', id: 'cage' }, { k: 'start' }]) tell(2, m);
  for (const n of [0, 11, 1.5, '3', null]) tell(1, { k: 'goal', n });
  for (const id of ['__proto__', 'ny', null]) tell(1, { k: 'map', id });
  assert.deepEqual([room.goal, room.map, room.phase], [1, 'arena', 'lobby']);
  tell(1, { k: 'goal', n: 2 });
  tell(1, { k: 'map', id: 'cage' });
  tell(1, { k: 'start' });
  assert.equal(room.phase, 'drop');
  // vinder: nummer 0, 1, uafgjort og 0. Den første med to runder vinder kampen
  for (const [i, dead] of [[1], [0], [0, 1], [1]].entries()) {
    room.until = 0;
    await wait(() => room.phase === 'live' && room.round === i + 1, `runde ${i + 1}`);
    tell(1, { k: 'goal', n: 1 });
    tell(1, { k: 'map', id: 'arena' });
    assert.deepEqual([room.goal, room.map, room.g.map.id], [2, 'cage', 'cage']);
    if (i === 1) {
      enter(3); // kommer midt i runden og ser med
      await wait(() => of(3).length, 'tilskueren får kampen at se');
      assert.equal(of(3, 'match')[0].map, 'cage');
      assert.deepEqual(of(3, 'match')[0].won, [1, 0]);
      tell(3, { k: 'steer', on: true });
      assert.ok(room.g.bots.every((b) => !b.pilot));
    }
    const g = room.g;
    g.time = 5;
    for (const d of dead) g.bots[d].hp = 0;
    await wait(() => room.phase === (i === 3 ? 'over' : 'pause'), `slut på runde ${i + 1}`);
  }
  const R = of(2, 'result');
  assert.deepEqual(R.map((r) => r.won), [[1, 0], [1, 1], [1, 1], [2, 1]]);
  assert.deepEqual(R.map((r) => [r.last, r.champ]), [[false, -1], [false, -1], [false, -1], [true, 0]]);
  assert.equal(of(2, 'match').length, 4);
  assert.ok(of(2).length > 4);
  assert.deepEqual([...room.seats.values()].map((s) => s.wins), [1, 0]);
  // tre uafgjorte i træk stopper kampen, så den aldrig kører i ring
  tell(1, { k: 'start' });
  for (let i = 0; i < 3; i++) {
    room.until = 0;
    await wait(() => room.phase === 'live' && room.round === i + 1, 'uafgjort runde');
    room.g.time = 5;
    for (const b of room.g.bots) b.hp = 0;
    await wait(() => room.phase !== 'live', 'uafgjort slut');
  }
  assert.equal(room.phase, 'over');
  assert.equal(of(2, 'result').at(-1).champ, -1);
});
await test('skabelonen virker', async () => {
  // den er tom og står derfor stille. Det er det eneste, scanningen må sige til den
  const r = await scan(readFileSync('bots/_skabelon/bot.js', 'utf8'));
  assert.deepEqual([...new Set(r.bad.map((b) => b.law))], ['camping']);
});
console.log(`\n${n} prøver bestået.`);
process.exit(0);
