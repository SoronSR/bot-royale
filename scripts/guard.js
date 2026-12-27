// Kontrollerer en pull request: må forfatteren røre de filer, og er botterne i orden?
// Kører fra main, så en pull request ikke kan ændre sin egen kontrol. Koden i den bliver aldrig kørt uden for sandkassen.
// node scripts/guard.js <base> <head> <forfatter> <ejer>
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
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
  const { scan, report, verdict } = await import('./scan.js'),
    out = [];
  let n = 0;
  const show = (name, bad) => {
    n += new Set(bad.map((b) => b.law)).size;
    out.push(report(name, bad));
  };
  const away = author === owner ? [] : allowed(changes, author);
  if (away.length) show('Dine ændringer', away.map((why) => ({ law: 'mappe', why })));
  for (const c of changes.filter((c) => c.status !== 'D' && /^bots\/.+\.js$/i.test(c.path)))
    show(c.path, +git('cat-file', '-s', c.blob) > LIMITS.code * 2 ? [{ law: 'virker', why: 'filen er for stor' }] : (await scan(git('cat-file', 'blob', c.blob))).bad);
  const text = [...out, verdict(n)].join('\n\n');
  console.log(text);
  // den samme besked øverst på kontrollens side på GitHub
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text.replace(/^/gm, '    ') + '\n');
  process.exit(n ? 1 : 0);
}
