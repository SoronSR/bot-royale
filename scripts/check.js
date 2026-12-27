// npm run check bots/mig/min.js        Prøver en bot af: starter den, ser den fornuftig ud, og kan den klare en kamp?
import { readFileSync } from 'node:fs';
import { Brain } from '../src/brain/sandbox.js';
import { Game } from '../src/sim/game.js';
import { MOVES, ABILITIES, RULES } from '../src/rules.js';
import { readBot } from '../server/files.js';
// giver { spec, notes, error }. Koden bliver kun læst som tekst og kørt i sandkassen
export async function check(code) {
  const E = [],
    dummy = readBot('_skabelon/bot.js');
  let mine;
  try {
    for (const c of [code, dummy, code]) {
      const brain = await Brain.load(c, 7 + E.length);
      E.push({ spec: brain.spec, brain, spot: { x: 24 * Math.cos(E.length * 2), z: 24 * Math.sin(E.length * 2) } });
    }
    mine = E[0].brain;
    const g = new Game(E, 42);
    while (!g.result && g.time < 90) g.step();
    const lost = Math.max(mine.lost, E[2].brain.lost),
      error = mine.error || E[2].brain.error;
    return { spec: mine.spec, notes: mine.notes, logs: mine.logs, lost, error };
  } catch (e) {
    return { error: e.message, notes: [], logs: [] };
  } finally {
    for (const e of E) e.brain.close();
  }
}
if (process.argv[1]?.endsWith('check.js')) {
  if (!process.argv[2]) {
    console.log('Skriv, hvilken fil der skal prøves: npm run check bots/<dig>/<bot>.js');
    process.exit(1);
  }
  const r = await check(readFileSync(process.argv[2], 'utf8'));
  if (r.spec) {
    const s = r.spec;
    console.log(`${s.name}: ${MOVES[s.move].name.toLowerCase()}, evner: ${s.abilities.map((a) => ABILITIES[a].name.toLowerCase()).join(', ') || 'ingen'} (${RULES.points - s.left} af ${RULES.points} point), ${s.parts.length} dele i designet`);
  }
  for (const n of r.notes) console.log('Bemærk: ' + n);
  for (const n of r.logs.slice(-5)) console.log('Botten skrev: ' + n);
  if (r.error) {
    console.log(`Fejl: ${r.error}${r.lost ? `. Botten mistede ${r.lost} ture` : ''}`);
    process.exit(1);
  }
  console.log('Botten er klar.');
}
