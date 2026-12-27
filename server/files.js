// Finder alle bots i mappen bots. Skabelonen er med, så man har noget at øve sig på.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { LIMITS } from '../src/rules.js';
export const ROOT = fileURLToPath(new URL(process.env.BOTS || '../bots/', import.meta.url));
const NAME = /^(_skabelon|[a-z0-9][a-z0-9-]{0,38})$/i,
  FILE = /^[a-z0-9_-]{1,40}\.js$/i;
export const listBots = () => {
  const L = [];
  for (const d of readdirSync(ROOT, { withFileTypes: true }))
    if (d.isDirectory() && NAME.test(d.name))
      for (const f of readdirSync(ROOT + d.name, { withFileTypes: true })) if (f.isFile() && FILE.test(f.name)) L.push(`${d.name}/${f.name}`);
  return L.sort();
};
export const readBot = (id) => {
  if (!listBots().includes(id)) throw new Error('Den bot findes ikke');
  if (statSync(ROOT + id).size > LIMITS.code) throw new Error('Filen er for stor');
  return readFileSync(ROOT + id, 'utf8');
};
