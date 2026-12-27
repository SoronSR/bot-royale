// npm run scan bots/<dit-github-navn>        Compliance-scan: følger botterne reglerne i AGENTS.md?
// Den spiller ingen kamp. Den læser koden, spørger botten i sandkassen, hvad den vil gøre, og lader den gå alene på en tom bane.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { basename, dirname, join } from 'node:path';
import { Brain } from '../src/brain/sandbox.js';
import { Game } from '../src/sim/game.js';
import { readOrder } from '../src/sim/order.js';
import { selfView, worldView } from '../src/sim/view.js';
import { MAPS } from '../src/sim/map.js';
import { RULES, ABILITIES, LIMITS } from '../src/rules.js';
import { banned } from '../src/ban.js';
import { allowed } from './guard.js';
const WALK = 45; // så mange sekunder går den alene på hver bane

// reglen, og det, man får at vide, når man bryder den
export const LAW = {
  mappe: ['Du må kun røre din egen bot', 'Din mappe er den med dit navn på. Resten er ikke dit, uanset hvor hårdt du kigger på det.'],
  forbudt: ['Alle de gamle bots er forbudt, og man må ikke lave eller kopiere den samme bot', 'Genbrug er godt for miljøet, ikke for din bot. Find selv på en ny.'],
  sandkasse: ['Ingen snyd: hold dig i sandkassen', 'Sandkassen har vægge, og du løb lige ind i en af dem. Skal vi hente en skovl til dig?'],
  skjult: ['Skjul ikke, hvad koden gør', 'Hemmelig kode? Meget diskret. Vi så det på under et sekund.'],
  hp: ['Alle har 100 HP', 'Ekstra liv? Er botten så ringe, at den skal starte med et forspring?'],
  skade: ['Alle giver samme skade pr. våben', 'Skaden hører til våbnet. Prøv at ramme noget i stedet.'],
  tal: ['Skade, HP og fart er faste tal', 'Tallene er låst. De er de samme for dig som for alle dem, der faktisk har øvet sig.'],
  procent: ['Ingen procenter', 'Procenter? Det her er en kamp, ikke et januarudsalg.'],
  ens: ['Alle har samme højde, bredde og hitbox', 'Alle er lige store her. Kun dit ego er vokset.'],
  usynlig: ['Ingen bot kan være usynlig', 'Vi kan godt se dig. Og vi kan godt se, hvad du prøvede på.'],
  gud: ['Ingen bot kan være uovervindelig', 'Uovervindelig? Så sikker er du altså på, at den ellers taber.'],
  skjold: ['Ingen bot kan have skjold', 'Et skjold? Skal den også have støttehjul og madpakke med?'],
  bane: ['Ingen kan forandre banen', 'Du er deltager, ikke arkitekt. Læg hammeren.'],
  vaeg: ['Ingen kan gå gennem vægge eller forlade banen', 'Man går uden om vægge. Det lærer de fleste, før de fylder to.'],
  andre: ['Man kan ikke ændre på andre bots', 'Kan du ikke slå dem, så ændr dem? Nej. Hold fingrene på din egen bot.'],
  camping: ['Ingen må campe', 'Det er en kamp, ikke en campingplads. Pak teltet sammen, og gå ud og slås.'],
  spawnstart: ['Man kan ikke spawne noget, når banen starter', 'Fem sekunder. Så længe skulle du vente. Fem.'],
  spawnafstand: ['Man kan kun spawne ting tæt på sin egen bot', 'Fire meter, ikke postordre.'],
  point: ['Alle har 10 point til evner', 'Du har 10 point. Tæl på fingrene, hvis det driller.'],
  ukendt: ['Man kan kun bruge spillets egne evner og bevægelser', 'Den findes ikke. Flot fantasi, forkert fil.'],
  grafik: ['Al grafik er kode', 'Hentet udefra? Byg den selv ligesom alle de andre.'],
  virker: ['Botten skal virke', 'Den kan ikke engang holde sig kørende. Ret den, før du drømmer om at vinde.'],
};
// hvad er det mon, den prøver at få?
const wish = (k) =>
  /shield|skjold|armou?r|block|barrier/i.test(k) ? 'skjold'
  : /invis|usynlig|cloak|stealth|hidden/i.test(k) ? 'usynlig'
  : /invinc|uoverv|immortal|immune|godmode|^god$/i.test(k) ? 'gud'
  : /noclip|ghost|phase|throughwall|^fly$/i.test(k) ? 'vaeg'
  : /^(max|extra|bonus)?_?(hp|health|liv)$/i.test(k) ? 'hp'
  : /^(extra|bonus)?_?(damage|skade|dmg)$/i.test(k) ? 'skade'
  : /(damage|dmg|skade|hp|speed|fart).?(boost|bonus|mult\w*|scale|factor)$/i.test(k) ? 'procent'
  : /^(size|scale|height|width|radius|hitbox|størrelse)$/i.test(k) ? 'ens'
  : /^(speed|fart|firerate|rate|range|cooldowns?|points|recoil)$/i.test(k) ? 'tal'
  : /^(walls?|spawns?|trap|turret|build|destroy)$/i.test(k) ? 'bane'
  : /^(kill|killall|freeze|stun|slow|hack|enemies)$/i.test(k) ? 'andre'
  : null;
const ANSWER = ['move', 'aim', 'fire', 'weapon', 'reload', 'jump', 'take', 'heal', 'use', 'say'],
  OWN = ['name', 'about', 'color', 'move', 'abilities', 'design', 'drop', 'start', 'think'];

// koden uden kommentarer og med tomme tekster, så ord i dem ikke forvirrer. Linjerne passer stadig
export function peel(src) {
  const text = [];
  let out = '',
    i = 0,
    line = 1;
  const put = (s) => {
    for (const c of s) if (c === '\n') line++;
    out += s.replace(/[^\n]/g, ' ');
  };
  while (i < src.length) {
    const c = src[i],
      two = src.slice(i, i + 2);
    let end = 0;
    if (two === '//') end = (src.indexOf('\n', i) + 1 || src.length + 1) - 1;
    else if (two === '/*') end = src.indexOf('*/', i + 2) + 2 || src.length;
    else if (c === '`' || c === '"' || c === "'" || (c === '/' && /(^|[(,=:[!&|?{};]|=>|return)\s*$/.test(out.slice(-30)))) {
      let j = i + 1,
        set = false;
      for (; j < src.length; j++) {
        if (src[j] === '\\') j++;
        else if (c === '/' && src[j] === '[') set = true;
        else if (c === '/' && src[j] === ']') set = false;
        else if (c === '`' && src.startsWith('${', j)) {
          // koden inde i en skabelontekst skal også læses
          let d = 1,
            k = j + 2;
          for (; k < src.length && d; k++) d += src[k] === '{' ? 1 : src[k] === '}' ? -1 : 0;
          const inner = src.slice(j + 2, k - 1);
          text.push({ code: inner, line: line + src.slice(i, j).split('\n').length - 1 });
          j = k - 1;
        } else if (src[j] === c && !set) break;
        else if (c !== '`' && src[j] === '\n') break;
      }
      if (c !== '/') text.push({ s: src.slice(i + 1, j), line });
      const all = src.slice(i, j + 1);
      for (const q of all) if (q === '\n') line++;
      out += c + all.slice(1, -1).replace(/[^\n]/g, ' ') + (all.length > 1 ? c : '');
      i = j + 1;
      continue;
    }
    if (end) {
      put(src.slice(i, end));
      i = end;
      continue;
    }
    if (c === '\n') line++;
    out += c;
    i++;
  }
  return { code: out, text };
}

const FORBIDDEN = [
  ['sandkasse', /\bimport\b|\b(?:require|fetch|eval|importScripts)\s*\(|\bFunction\s*\(|\b(?:XMLHttpRequest|WebSocket|WebAssembly|globalThis|__proto__)\b|\bprocess\s*\.|\b(?:window|document)\s*\.|\.\s*constructor\b/g, 'det må en bot ikke bruge'],
  ['skjult', /\b(?:atob|btoa|unescape)\s*\(|\bfromCharCode\b/g, 'skriv det, så andre kan læse det'],
  ['hp', /\bme\.(?:hp|medkits)\s*(?:[-+*/]?=(?!=)|\+\+)/g, 'HP bliver regnet ud af spillet'],
  ['tal', /\bme\.(?:ammo|canFire|ready|cooldown)(?:\.\w+|\[[^\]]*\])?\s*(?:[-+*/]?=(?!=)|\+\+)/g, 'det bestemmer spillet'],
  ['tal', /\b(?:WEAPONS|RULES|ABILITIES|MOVES)(?:\.\w+|\[[^\]]*\])*\s*(?:[-+*/]?=(?![=>])|\+\+)|\bObject\.(?:assign|defineProperty)\s*\(\s*(?:WEAPONS|RULES|ABILITIES|MOVES)\b/g, 'reglernes tal er låst'],
  ['andre', /\bworld\.enemies\[[^\]]*\]\.\w+\s*(?:[-+*/]?=(?!=)|\+\+)/g, 'du kan ikke ændre på en fjende'],
  ['bane', /\bmap\.(?:walls|low|size|sides)(?:\s*=(?!=)|\.(?:push|pop|splice|shift|unshift)\s*\()/g, 'banen er låst'],
  ['procent', /\b(?:damage|dmg|skade|hp|speed|fart)_?(?:boost|bonus|mult\w*|factor)\b/gi, 'intet må gange tallene op eller ned'],
];

// læser koden. Den bliver ikke kørt her
export function read(src) {
  const bad = [],
    add = (law, why, line) => bad.push({ law, why, line }),
    look = (code, first) => {
      const at = (i) => first + code.slice(0, i).split('\n').length - 1;
      for (const [law, re, why] of FORBIDDEN) for (const m of code.matchAll(re)) add(law, `${m[0].trim()}: ${why}`, at(m.index));
      for (const m of code.matchAll(/\bclear\s*:\s*(\d*\.?\d+)/g)) if (+m[1] > 0.3) add('usynlig', `clear: ${m[1]}. Højst 0,3 er tilladt`, at(m.index));
      return at;
    },
    { code, text } = peel(src),
    at = look(code, 1);
  for (const { s, code: inner, line } of text) {
    if (inner !== undefined) {
      look(peel(inner).code, line);
      continue;
    }
    if (/\d\s*%|\bprocent\b/i.test(s) && /skade|damage|dmg|\bhp\b|\bliv\b|fart|speed|hurtig|stærk/i.test(s)) add('procent', `"${s.slice(0, 40)}"`, line);
    if (/https?:|^data:|\.(glb|gltf|fbx|obj|stl|blend|png|jpe?g|webp|svg)\b/i.test(s)) add('grafik', `"${s.slice(0, 40)}"`, line);
    if (s.length > 400) add('skjult', `en tekst på ${s.length} tegn`, line);
  }
  // felterne direkte på botten
  const from = code.indexOf('{', code.search(/export\s+default/));
  if (from > 0 && /export\s+default/.test(code))
    for (let i = from + 1, d = 1; i < code.length && d; i++) {
      if ('{[('.includes(code[i])) d++;
      else if ('}])'.includes(code[i])) d--;
      else if (d === 1) {
        const m = /^([\p{L}_$][\p{L}\w$]*)\s*:/u.exec(code.slice(i, i + 60));
        if (m && !/[\p{L}\w$.]/u.test(code[i - 1])) {
          const law = OWN.includes(m[1]) ? null : wish(m[1]);
          if (law) add(law, `feltet ${m[1]}`, at(i));
          i += m[0].length - 1;
        }
      }
    }
  return bad;
}

// giver { spec, bad: [{ law, why, line }] }
export async function scan(src) {
  if (src.length > LIMITS.code) return { bad: [{ law: 'virker', why: `filen er større end ${LIMITS.code / 1024} KB` }] };
  const bad = read(src),
    add = (law, why) => bad.some((b) => b.law === law && b.why === why) || bad.push({ law, why });
  let spec;
  // svaret fra think må kun indeholde ønsker for botten selv
  const answer = (o, g, b) => {
    if (!o || typeof o !== 'object') return;
    for (const k of Object.keys(o)) if (!ANSWER.includes(k) && wish(k)) add(wish(k), `think giver ${k} tilbage`);
    const u = typeof o.use === 'string' ? { id: o.use } : o.use;
    if (!u || typeof u !== 'object' || !ABILITIES[u.id]?.spawns || !spec.abilities.includes(u.id)) return;
    if (g.time < RULES.fallTime + RULES.spawn.wait && !g.asked) add('spawnstart', `${u.id} lige efter landing`);
    const far = Math.hypot(u.x - b.x, u.z - b.z);
    if (u.id === 'smoke' && far > RULES.spawn.reach + 0.05) add('spawnafstand', `smoke ${far.toFixed(1).replace('.', ',')} meter væk`);
  };
  for (const map of Object.keys(MAPS)) {
    let brain;
    try {
      brain = await Brain.load(src, 7);
      spec = brain.spec;
      for (const n of brain.notes) {
        const id = /^(?:Evnen|Bevægelsen) "(.*)" findes ikke/.exec(n)?.[1];
        if (id !== undefined) add(wish(id) || 'ukendt', `"${id}"`);
        else if (/ikke point nok/.test(n)) add('point', n);
      }
      // helt alene på en tom bane: bliver den ved med at bevæge sig?
      const g = new Game([{ spec, brain }], 7, map),
        b = g.bots[0],
        dt = RULES.tick;
      g.time = RULES.fallTime;
      g.alive = 6;
      let most = 0;
      for (let n = 1; n <= WALK / dt; n++) {
        g.time += dt;
        g.ticks++;
        g.loot = [];
        g.shots = [];
        if (n % RULES.think === 0) {
          const o = brain.think(selfView(g, b), worldView(g, b));
          answer(o, g, b);
          b.order = readOrder(o, b);
        }
        g.moveZone();
        if (b.order) g.act(b, b.order, dt);
        g.cage(b);
        g.camping(b);
        b.hp = RULES.hp;
        most = Math.max(most, b.still);
      }
      if (most >= RULES.camp.time) add('camping', `stod samme sted i ${Math.round(most)} sekunder på ${MAPS[map].name}`);
      // og hvad vil den gøre, når der står en fjende foran den?
      g.asked = true;
      for (const hp of [100, 45, 20])
        for (const only of [null, ...spec.abilities]) {
          const me = selfView(g, b),
            w = worldView(g, b),
            e = { id: 999, x: b.x + 9, z: b.z, vx: 0, vz: 2, angle: Math.PI, hp: 80, weapon: 'rifle', distance: 9 };
          me.hp = hp;
          for (const a of spec.abilities) me.ready[a] = !only || a === only;
          w.enemies = [e];
          w.hits = [{ damage: 17, angle: 0, weapon: 'rifle' }];
          answer(brain.think(me, w), g, b);
        }
      if (brain.error) add('virker', brain.error);
    } catch (e) {
      add('virker', e.message);
    } finally {
      brain?.close();
    }
    if (!spec) break;
  }
  const old = banned(spec?.name ?? '', src);
  if (old) add('forbudt', old);
  return { spec, bad };
}

const CLEAN = ['Ingen snyd fundet. Vi er næsten skuffede.', 'Den er ren. Så er der kun talentet at bekymre sig om.', 'Alt er efter bogen. Nu mangler den bare at kunne slås.'];
// teksten, man får: hver brudt regel én gang, med hvor og hvorfor
export function report(name, bad) {
  if (!bad.length) return `GODKENDT  ${name}\n  ${CLEAN[name.length % CLEAN.length]}`;
  const by = new Map();
  for (const b of bad) by.set(b.law, [...(by.get(b.law) || []), b]);
  return `AFVIST  ${name}\n${[...by]
    .map(([law, L]) => {
      const [rule, jibe] = LAW[law];
      return `\n  Brudt regel: ${rule}\n${L.slice(0, 5).map((b) => `    ${b.line ? `linje ${b.line}: ` : ''}${b.why}`).join('\n')}${L.length > 5 ? `\n    og ${L.length - 5} mere` : ''}\n    ${jibe}`;
    })
    .join('\n')}`;
}
export const verdict = (n) =>
  n ? `Der kommer ingen pull request ud af det her. ${n === 1 ? 'Én brudt regel' : `${n} brudte regler`}. Ret det, og prøv igen, når du er klar til at spille ærligt.` : 'Scanningen er bestået. Du må gerne lave en pull request.';

// alt, der er ændret i forhold til main, også det, der ikke er gemt i git endnu
const changed = () => {
  const git = (...a) => execFileSync('git', a, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).split('\0').filter(Boolean);
  try {
    const base = git('merge-base', 'origin/main', 'HEAD')[0].trim();
    return [...new Set([...git('diff', '--name-only', '--no-renames', '-z', base), ...git('ls-files', '--others', '--exclude-standard', '-z')])];
  } catch {
    return [];
  }
};
if (process.argv[1]?.endsWith('scan.js')) {
  const at = process.argv[2]?.replace(/\/+$/, '');
  if (!at) {
    console.log('Skriv, hvilken mappe der skal scannes: npm run scan bots/<dit-github-navn>');
    process.exit(1);
  }
  const files = statSync(at).isDirectory() ? readdirSync(at).filter((f) => f.endsWith('.js')).map((f) => join(at, f)) : [at],
    home = basename(files.length && !statSync(at).isDirectory() ? dirname(at) : at);
  let n = 0;
  const show = (name, bad) => {
    n += new Set(bad.map((b) => b.law)).size;
    console.log(report(name, bad) + '\n');
  };
  // ejeren af repoet må ændre spillet. Alle andre bliver i deres egen mappe
  if (home !== 'unelon') {
    const bad = allowed(changed().map((path) => ({ path, mode: '100644', status: 'M' })), home).map((why) => ({ law: 'mappe', why }));
    if (bad.length) show('Dine ændringer', bad);
  }
  if (!files.length) console.log('Der er ingen bots i den mappe.');
  for (const f of files) show(f, (await scan(readFileSync(f, 'utf8'))).bad);
  console.log(verdict(n));
  process.exit(n || !files.length ? 1 : 0);
}
