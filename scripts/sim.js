// npm run sim -- 50        Lader botterne i mappen bots kæmpe 50 kampe i fuld fart og viser, hvem der er bedst.
// npm run sim -- 50 hus/froeen.js mig/min.js     Kun de bots
// MAP=cage npm run sim -- 50                     I det lukkede fight cage
import { Brain } from '../src/brain/sandbox.js';
import { Game } from '../src/sim/game.js';
import { RULES } from '../src/rules.js';
import { listBots, readBot } from '../server/files.js';
const n = Math.max(1, Math.min(1000, +process.argv[2] || 20)),
  ids = process.argv.length > 3 ? process.argv.slice(3) : listBots(),
  T = new Map(ids.map((id) => [id, { id, wins: 0, points: 0, kills: 0, place: 0, games: 0, lost: 0 }])),
  codes = new Map(ids.map((id) => [id, readBot(id)]));
if (ids.length < 2) throw new Error('Der skal være mindst to bots');
let long = 0,
  slow = 0;
for (let i = 0; i < n; i++) {
  const seed = 1000 + i,
    L = ids
      .map((id, j) => [Math.sin(seed * 13.7 + j * 91.3), id])
      .sort((a, b) => a[0] - b[0])
      .slice(0, RULES.maxBots)
      .map((q) => q[1]),
    E = [];
  for (const [j, id] of L.entries()) {
    const brain = await Brain.load(codes.get(id), seed * 31 + j);
    E.push({ spec: brain.spec, brain });
  }
  const g = new Game(E, seed, process.env.MAP);
  while (!g.result && g.time < 400) {
    const t = performance.now();
    g.step();
    slow = Math.max(slow, performance.now() - t);
  }
  long += g.time;
  for (const r of g.result || []) {
    const s = T.get(L[r.id]);
    s.games++;
    s.wins += r.place === 1;
    s.points += r.points;
    s.kills += r.kills;
    s.place += r.place;
    s.lost += E[r.id].brain.lost;
    if (E[r.id].brain.error) s.error = E[r.id].brain.error;
  }
  for (const e of E) e.brain.close();
}
console.table(
  [...T.values()]
    .filter((s) => s.games)
    .sort((a, b) => b.points - a.points)
    .map((s) => ({ bot: s.id, kampe: s.games, sejre: s.wins, 'point pr. kamp': +(s.points / s.games).toFixed(2), 'drab pr. kamp': +(s.kills / s.games).toFixed(2), 'plads i snit': +(s.place / s.games).toFixed(2), 'mistede ture': s.lost, fejl: s.error || '' })),
);
console.log(`En kamp varer i snit ${Math.round(long / n)} sekunder. Langsomste skridt: ${slow.toFixed(1)} ms.`);
