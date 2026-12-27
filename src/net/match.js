// Ét rum med alle, der er i det. Kører på serveren. Browserne får kun at vide, hvad der skete.
// Et menneske kan vælge sin bot og sit landingssted. Alt andet bestemmer spillet.
import { Brain } from '../brain/sandbox.js';
import { Game } from '../sim/game.js';
import { MAPS } from '../sim/map.js';
import { World, spawnsOf } from '../sim/world.js';
import { banned } from '../ban.js';
import { RULES, WEAPONS, LIMITS } from '../rules.js';
const GUNS = Object.keys(WEAPONS),
  r2 = (v) => Math.round(v * 100) / 100,
  WORLDS = Object.fromEntries(Object.entries(MAPS).map(([id, m]) => [id, new World(m)])),
  GOALS = 10, // så mange runder kan en kamp højst gå til
  PAUSE = 13, // sekunder mellem to runder, så der er tid til at se det sidste drab igen
  DRAWS = 3; // så mange uafgjorte runder i træk stopper kampen
let post = () => {},
  disk = null;
const send = (to, o) => post({ to, s: JSON.stringify(o) });

export const room = {
  name: '',
  people: new Map(),
  seats: new Map(), // nøgle → { key, owner, who, code eller file, spec, slot, points, wins, games }
  host: 0,
  phase: 'lobby', // lobby → drop → load → live → (pause → load → live) → over
  until: 0,
  map: 'arena',
  goal: 1, // så mange runder skal en bot vinde for at vinde kampen
  round: 0,
  draws: 0,
  g: null,
  line: [], // botterne i den kamp, der kører
  events: [],
  extra: 1,
  slots: [], // landingspladserne i denne kamp
  manual: false, // må man styre sin egen bot med E? Værten vælger det før kampen

  // ---------------------------------------------------------------- fortæl
  lobby(to = 0) {
    send(to, {
      k: 'lobby',
      phase: this.phase,
      left: this.phase === 'drop' ? Math.max(0, r2((this.until - performance.now()) / 1000)) : 0,
      host: this.host,
      manual: this.manual,
      map: this.map,
      goal: this.goal,
      people: [...this.people.values()].map((c) => ({ id: c.id, name: c.name })),
      seats: [...this.seats.values()].map(({ key, owner, who, spec, points, wins, games, slot }) => ({ key, owner, who, spec, points, wins, games, slot: slot ?? null })),
      slots: this.phase === 'drop' ? this.slots.map((p) => [r2(p.x), r2(p.z)]) : [],
    });
    if (!to)
      post({ info: { hostName: this.people.get(this.host)?.name || '', bots: this.seats.size, phase: this.phase, map: this.map } });
  },
  note(t) {
    send(0, { k: 'note', t });
  },
  no(c, why) {
    send(c.id, { k: 'no', why });
  },
  files(c) {
    let L = [];
    try {
      L = disk.listBots();
    } catch (e) {
      console.error(e.message);
    }
    send(c.id, { k: 'files', L });
  },
  // alt om kampen, til en der lige er kommet
  scene(to = 0) {
    const g = this.g;
    send(to, {
      k: 'match',
      map: this.map,
      goal: this.goal,
      round: this.round,
      won: this.line.map((s) => s.rounds),
      t: r2(g.time),
      bots: this.line.map(({ key, owner, who, spec }) => ({ key, owner, who, spec })),
      loot: g.loot.map((l) => [l.id, l.what, r2(l.x), r2(l.z)]),
      stats: g.bots.map((b) => [b.kills, b.place, Math.round(b.dealt)]),
    });
  },
  tell() {
    const g = this.g,
      t = g.time,
      z = g.zone;
    const o = {
      t: Math.round(t * 1000) / 1000,
      b: g.bots.map((b) =>
        b.alive
          ? [
              r2(b.x),
              r2(b.y),
              r2(b.z),
              r2(b.angle),
              Math.ceil(b.hp),
              GUNS.indexOf(b.weapons[b.cur].id),
              (b.healAt || t < b.repairUntil ? 4 : 0) | (b.reloadAt ? 8 : 0) | (b.still >= RULES.camp.warn ? 16 : 0) | (t < b.dashUntil ? 32 : 0) | (b.pilot ? 64 : 0),
            ]
          : 0,
      ),
      z: [r2(z.x), r2(z.z), r2(z.r), r2(z.nx), r2(z.nz), r2(z.nr), +z.closing, r2(Math.max(0, z.at - t))],
    };
    if (g.decoys.length) o.d = g.decoys.map((d) => [d.id, d.by.id, r2(d.x), r2(d.z), r2(d.angle)]);
    if (this.events.length) o.e = this.events;
    send(0, o);
    this.events = [];
  },

  // ---------------------------------------------------------------- styr selv
  mine(c) {
    const i = this.phase === 'live' ? this.line.findIndex((s) => s.owner === c.id) : -1;
    return i < 0 ? null : this.g.bots[i];
  },
  steer(c, on) {
    const b = this.mine(c);
    if (on && !this.manual) return this.no(c, 'Værten har ikke slået styring til i denne kamp');
    if (!b?.alive) return;
    c.keys = null;
    b.pilot = on
      ? () => {
          const o = c.keys;
          if (!o || performance.now() - c.keysAt > 500) return null;
          c.keys = { ...o, use: null, jump: false }; // ét tryk gælder én gang
          return o;
        }
      : null;
    if (on) this.panel(c, b);
    else send(c.id, { k: 'me', on: false });
  },
  panel(c, b) {
    const t = this.g.time;
    send(c.id, {
      k: 'me',
      on: true,
      guns: b.weapons.map((w) => [w.id, w.ammo, w.reserve === Infinity ? -1 : w.reserve]),
      cur: b.cur,
      medkits: b.medkits,
      cool: b.spec.abilities.map((a) => [a, r2(Math.max(0, (b.cool[a] || 0) - t))]),
    });
  },
  panels() {
    for (const c of this.people.values()) {
      const b = this.mine(c);
      if (b?.pilot && b.alive) this.panel(c, b);
    }
  },

  // ---------------------------------------------------------------- bots
  // henter koden, prøver den af i en sandkasse og giver den ene linje, man kan rette efter
  async choose(c, m, key, owner) {
    if (c.busy || performance.now() - (c.tried || 0) < 400) return this.no(c, 'Vent et øjeblik, og prøv igen');
    const old = this.seats.get(key);
    if (!old && this.seats.size >= RULES.maxBots) return this.no(c, `Der er kun plads til ${RULES.maxBots} bots`);
    if (this.phase !== 'lobby' && this.phase !== 'over') return this.no(c, 'Botten kan først skiftes, når kampen er slut');
    c.busy = true;
    c.tried = performance.now();
    try {
      const file = typeof m.file === 'string' ? m.file : null,
        code = file ? disk.readBot(file) : m.code;
      if (typeof code !== 'string' || code.length > LIMITS.code) throw new Error(`Filen må højst fylde ${LIMITS.code / 1024} KB`);
      const b = await Brain.load(code),
        { spec, notes } = b;
      b.close();
      const why = banned(spec.name, code);
      if (why) throw new Error(`Botten er forbudt: ${why}. Find på en ny`);
      if (!this.people.has(c.id)) return;
      if (this.phase === 'drop' || this.phase === 'live') throw new Error('Kampen gik i gang imens. Prøv igen bagefter');
      this.seats.set(key, { points: 0, wins: 0, games: 0, ...old, key, owner, who: owner ? c.name : '', file, code: file ? null : code, spec });
      send(c.id, { k: 'checked', ok: true, key, notes });
      this.lobby();
    } catch (e) {
      send(c.id, { k: 'checked', ok: false, key, notes: [String(e.message).slice(0, 220)] });
    } finally {
      c.busy = false;
    }
  },

  // ---------------------------------------------------------------- kampen
  toDrop() {
    this.phase = 'drop';
    this.until = performance.now() + RULES.dropTime * 1000;
    this.line = [];
    this.round = this.draws = 0;
    this.slots = spawnsOf(WORLDS[this.map], this.seats.size);
    for (const s of this.seats.values()) {
      s.slot = s.run = null;
      s.rounds = 0;
    }
    this.lobby();
  },
  async toLive() {
    this.phase = 'load';
    const line = [],
      E = [],
      seed = (Math.random() * 2 ** 32) >>> 0;
    // de samme bots er med i alle runder, og deres kode bliver kun hentet før den første
    for (const s of this.round ? this.line : this.seats.values()) {
      try {
        s.run ??= s.file ? disk.readBot(s.file) : s.code;
        const brain = await Brain.load(s.run, seed + line.length * 977);
        s.spec = brain.spec;
        E.push({ spec: brain.spec, brain, slot: s.slot });
        line.push(s);
      } catch (e) {
        this.note(`${s.spec.name} er ikke med: ${e.message}`);
      }
    }
    if (line.length < 2 || this.phase !== 'load') {
      for (const e of E) e.brain.close();
      this.phase = 'lobby';
      this.note('Der skal være mindst to bots, der virker');
      return this.lobby();
    }
    this.line = line;
    this.round++;
    this.events = [];
    this.g = new Game(E, seed, this.map, this.slots);
    this.g.events = [];
    this.phase = 'live';
    this.lobby();
    this.scene();
  },
  // en runde er slut. Er der fundet en vinder af kampen, eller skal der spilles en til?
  toOver() {
    const N = this.line,
      L = this.g.result,
      first = L.filter((r) => r.place === 1);
    for (const r of L) N[r.id].points += r.points;
    let champ = null;
    if (first.length === 1) {
      const s = N[first[0].id];
      this.draws = 0;
      if (++s.rounds >= this.goal) champ = s;
    } else this.draws++;
    const last = !!champ || this.draws >= DRAWS;
    if (last) {
      // går kampen i stå, vinder den, der har flest runder, hvis der kun er én
      const most = Math.max(...N.map((s) => s.rounds)),
        top = N.filter((s) => s.rounds === most);
      if (!champ && most && top.length === 1) champ = top[0];
      for (const s of N) s.games++;
      if (champ) champ.wins++;
    }
    send(0, { k: 'result', L, round: this.round, goal: this.goal, won: N.map((s) => s.rounds), last, champ: N.indexOf(champ), next: PAUSE });
    this.logs();
    for (const b of this.g.bots) b.brain.close();
    this.phase = last ? 'over' : 'pause';
    this.until = performance.now() + PAUSE * 1000;
    if (last) this.sweep();
    this.lobby();
  },
  toLobby() {
    if (this.g && this.phase === 'live') for (const b of this.g.bots) b.brain.close();
    this.g = null;
    this.phase = 'lobby';
    this.sweep();
    this.lobby();
  },
  // bots, hvis ejer er gået, bliver i kampen, men er ikke med i den næste
  sweep() {
    for (const [k, s] of this.seats) if (s.owner && !this.people.has(s.owner)) this.seats.delete(k);
  },
  // kun ejeren får at se, hvad botten skriver
  logs() {
    for (const [i, s] of this.line.entries()) {
      const b = this.g.bots[i].brain,
        to = s.owner || this.host;
      if (!b.logs.length || !this.people.has(to)) continue;
      send(to, { k: 'log', n: s.spec.name, L: b.logs, lost: b.lost });
      b.logs = [];
    }
  },
};

export function hear({ k, id, name, m }) {
  const c = room.people.get(id);
  if (k === 'in') {
    let n = name,
      i = 2;
    const used = new Set([...room.people.values()].map((q) => q.name.toLowerCase()));
    while (used.has(n.toLowerCase())) n = `${name.slice(0, 13)} ${i++}`;
    const q = { id, name: n };
    room.people.set(id, q);
    if (!room.people.has(room.host)) room.host = id;
    send(id, { k: 'room', name: room.name, you: id });
    room.files(q);
    room.lobby();
    // kommer man midt i en kamp, ser man med fra det øjeblik
    if (room.phase === 'live') room.scene(id);
    return;
  }
  if (!c) return;
  if (k === 'out') {
    room.steer(c, false);
    room.people.delete(id);
    if (room.host === id) room.host = room.people.keys().next().value || 0;
    if (room.phase === 'lobby' || room.phase === 'over') room.sweep();
    if (room.people.size) {
      room.note(`${c.name} er gået`);
      room.lobby();
    }
    return;
  }
  const boss = id === room.host,
    free = room.phase === 'lobby' || room.phase === 'over';
  switch (m.k) {
    case 'ping':
      return send(id, { k: 'pong', t: m.t });
    case 'files':
      return room.files(c);
    case 'ready': // forbindelsen var væk et øjeblik
      room.lobby(id);
      if (room.phase === 'live') room.scene(id);
      return;
    case 'bot': // min egen bot
      return void room.choose(c, m, `p${id}`, id);
    case 'add': // værten kan sætte ekstra bots ind fra mappen
      if (boss && typeof m.file === 'string') void room.choose(c, { file: m.file }, `x${room.extra++}`, 0);
      return;
    case 'lose': {
      const s = room.seats.get(m.key);
      if (!s || !free || (s.owner !== id && !boss)) return;
      room.seats.delete(m.key);
      return room.lobby();
    }
    case 'spot': {
      const s = room.seats.get(`p${id}`);
      if (room.phase !== 'drop' || !s || !Number.isInteger(m.i) || !room.slots[m.i]) return;
      if ([...room.seats.values()].some((q) => q !== s && q.slot === m.i)) return room.no(c, 'Den plads er taget');
      s.slot = m.i;
      if ([...room.seats.values()].every((q) => q.slot !== null || !q.owner)) room.until = Math.min(room.until, performance.now() + 1500);
      return room.lobby();
    }
    case 'manual':
      if (!boss || !free) return;
      room.manual = m.on === true;
      return room.lobby();
    case 'map':
      if (!boss || !free || !Object.hasOwn(MAPS, m.id)) return;
      room.map = m.id;
      return room.lobby();
    case 'goal':
      if (!boss || !free || !Number.isInteger(m.n) || m.n < 1 || m.n > GOALS) return;
      room.goal = m.n;
      return room.lobby();
    case 'steer':
      return room.steer(c, m.on === true);
    case 'keys': {
      if (!m.o || typeof m.o !== 'object') return;
      const was = c.keys;
      c.keys = { ...m.o, say: '' };
      if (was?.use && !c.keys.use) c.keys.use = was.use;
      if (was?.jump) c.keys.jump = true;
      c.keysAt = performance.now();
      return;
    }
    case 'start':
      if (!free) return;
      if (!boss) return room.no(c, 'Kun værten kan starte kampen');
      if (room.seats.size < 2) return room.no(c, 'Der skal være mindst to bots');
      return room.toDrop();
    case 'lobby':
      if (boss && room.phase !== 'load') room.toLobby();
      return;
    case 'kick': {
      const q = room.people.get(m.id);
      if (boss && q && q !== c) post({ out: q.id, why: 'Værten har fjernet dig fra serveren' });
      return;
    }
  }
}

export function begin(tell, { name, listBots, readBot }) {
  post = tell;
  disk = { listBots, readBot };
  room.name = name;
  let last = performance.now(),
    debt = 0,
    n = 0;
  setInterval(() => {
    const now = performance.now();
    debt = Math.min(0.25, debt + (now - last) / 1000);
    last = now;
    if ((room.phase === 'drop' || room.phase === 'pause') && now > room.until) void room.toLive();
    if (room.phase !== 'live') {
      debt = 0;
      return;
    }
    while (debt >= RULES.tick && room.phase === 'live') {
      debt -= RULES.tick;
      const g = room.g;
      try {
        g.step();
      } catch (e) {
        console.error(e);
        room.note('Noget gik galt i kampen. Tilbage til start');
        room.toLobby();
        return;
      }
      if (g.events.length) {
        room.events.push(...g.events);
        g.events = [];
      }
      if (++n % 2 === 0 || g.result) room.tell();
      if (n % 4 === 0) room.panels();
      if (n % 16 === 0) room.logs();
      if (g.result) room.toOver();
    }
  }, 4);
}
