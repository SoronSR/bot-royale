// Kontrollerer en pull request: må forfatteren røre de filer, og er botterne i orden?
// Kører fra main, så en pull request ikke kan ændre sin egen kontrol. Koden i den bliver aldrig kørt uden for sandkassen.
// node scripts/guard.js <base> <head> <forfatter> <ejer>
import { execFileSync } from 'node:child_process';
import { LIMITS } from '../src/rules.js';
const git = (...a) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 64 << 20 });

// changes: [{ status, mode, path }]. Giver en liste af brud
export function allowed(changes, author) {
  const home = `bots/${author.toLowerCase()}/`,
    bad = [];
  for (const { mode, path, status } of changes) {
    const p = path.toLowerCase();
    if (!p.startsWith(home) || path.includes('..')) bad.push(`${path}: du må kun ændre filer i ${home}`);
    else if (!/^[a-z0-9_-]{1,40}\.js$/.test(p.slice(home.length))) bad.push(`${path}: der må kun ligge .js-filer direkte i din mappe`);
    else if (status !== 'D' && mode !== '100644') bad.push(`${path}: skal være en almindelig fil`);
  }
  return bad;
}
if (process.argv[1]?.endsWith('guard.js')) {
  const [base, head, author, owner] = process.argv.slice(2);
  if (![base, head].every((s) => /^[0-9a-f]{40}$/.test(s || '')) || !author) throw new Error('Mangler base, head eller forfatter');
  const from = git('merge-base', base, head).trim(),
    raw = git('diff', '--raw', '--no-renames', '--no-abbrev', '-z', from, head).split('\0').filter(Boolean),
    changes = [];
  for (let i = 0; i + 1 < raw.length; i += 2) {
    const [, mode, , blob, status] = raw[i].split(' ');
    changes.push({ mode, blob, status, path: raw[i + 1] });
  }
  const bad = author === owner ? [] : allowed(changes, author);
  if (!bad.length) {
    const { check } = await import('./check.js');
    for (const c of changes.filter((c) => c.status !== 'D' && /^bots\/.+\.js$/i.test(c.path))) {
      if (+git('cat-file', '-s', c.blob) > LIMITS.code) bad.push(`${c.path}: filen er for stor`);
      else {
        const r = await check(git('cat-file', 'blob', c.blob));
        if (r.error) bad.push(`${c.path}: ${r.error}`);
      }
    }
  }
  if (bad.length) {
    console.log('Pull requesten kan ikke komme med:\n' + bad.map((b) => '- ' + b).join('\n'));
    process.exit(1);
  }
  console.log('Alt er i orden.');
}
