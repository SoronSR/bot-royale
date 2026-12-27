// Sandkassen. Hver bot kører i sin egen lille JavaScript-maskine (QuickJS) uden adgang til noget som helst:
// ingen filer, intet net, ingen andre bots og ingen adgang til spillet. Den får tekst ind og giver tekst ud.
import { newQuickJSWASMModuleFromVariant } from 'quickjs-emscripten-core';
import variant from '@jitl/quickjs-singlefile-mjs-release-sync';
import { LIMITS, WEAPONS, ABILITIES, MOVES, RULES } from '../rules.js';
import { weaponView } from '../sim/view.js';
import { random } from '../sim/random.js';
import { PRELUDE } from './prelude.js';
import { readSpec } from './spec.js';
const DATA = JSON.stringify({ WEAPONS: weaponView, ABILITIES, MOVES, RULES }),
  FN = ['__take', '__drop', '__start', '__think'],
  now = () => performance.now();

export class Brain {
  static async load(code, seed = 1) {
    if (typeof code !== 'string') throw new Error('Der er ingen kode');
    if (code.length > LIMITS.code) throw new Error(`Filen er for stor. Den må fylde ${LIMITS.code / 1024} KB`);
    const b = new Brain();
    try {
      await b.open(code, seed);
    } catch (e) {
      b.close();
      throw e;
    }
    return b;
  }
  async open(code, seed) {
    this.host = { path: () => null, see: () => false };
    this.logs = [];
    this.notes = [];
    this.lost = 0; // ture, den har mistet
    this.credit = 200;
    this.at = now();
    const Q = await newQuickJSWASMModuleFromVariant(variant),
      rt = (this.rt = Q.newRuntime()),
      c = (this.c = rt.newContext()),
      rnd = random(seed);
    rt.setMemoryLimit(LIMITS.memory);
    rt.setMaxStackSize(LIMITS.stack);
    this.count = 0;
    this.most = LIMITS.start;
    this.end = now() + LIMITS.startMs;
    rt.setInterruptHandler(() => ++this.count > this.most || now() > this.end);
    const give = (name, f) => {
      const h = c.newFunction(name, f);
      c.setProp(c.global, name, h);
      h.dispose();
    };
    give('__log', (s) => {
      if (c.typeof(s) === 'string') this.log(c.getString(s).slice(0, 200));
    });
    give('__rnd', () => c.newNumber(rnd()));
    give('__path', (x, z) => {
      const p = this.host.path(c.getNumber(x), c.getNumber(z));
      return p ? c.newString(JSON.stringify(p)) : c.null;
    });
    give('__see', (x, z) => (this.host.see(c.getNumber(x), c.getNumber(z)) ? c.true : c.false));
    const d = c.newString(DATA);
    c.setProp(c.global, '__data', d);
    d.dispose();
    const api = c.unwrapResult(c.evalCode(PRELUDE, 'spil.js'));
    this.fn = {};
    for (const k of FN) this.fn[k] = c.getProp(api, k);
    api.dispose();

    this.count = 0;
    this.end = now() + LIMITS.startMs;
    const r = c.evalCode(code, 'bot.js', { type: 'module' });
    if (r.error) throw this.fault(r.error);
    if (c.typeof(r.value) !== 'object') {
      r.value.dispose();
      throw new Error('Botten kunne ikke startes');
    }
    const bot = c.getProp(r.value, 'default');
    r.value.dispose();
    const raw = this.call('__take', bot, LIMITS.start, LIMITS.startMs, true);
    this.spec = readSpec(raw, this.notes);
  }
  log(t) {
    this.logs.push(t);
    if (this.logs.length > LIMITS.logs) this.logs.shift();
  }
  fault(h) {
    let e;
    try {
      e = this.c.dump(h);
      h.dispose();
    } catch {
      return new Error('Botten gik i stykker');
    }
    const line = /bot\.js:(\d+)/.exec(e?.stack || '')?.[1],
      m = String(e?.message ?? e).slice(0, 160);
    return new Error(
      (m === 'interrupted'
        ? 'Botten tænkte for længe'
        : m === 'out of memory'
          ? 'Botten brugte for meget hukommelse'
          : /could not load module|module/i.test(m) && /load|import/i.test(m)
            ? 'En bot må ikke importere noget'
            : `${e?.name && e.name !== 'Error' ? e.name + ': ' : ''}${m}`) + (line ? ` (linje ${line})` : ''),
    );
  }
  call(name, arg, most, ms, loud) {
    if (this.dead) return null;
    const c = this.c,
      t = now();
    this.count = 0;
    this.most = most;
    this.end = t + ms;
    let h = null;
    try {
      h = typeof arg === 'string' ? c.newString(arg) : arg;
      const r = c.callFunction(this.fn[name], c.undefined, h);
      if (r.error) throw this.fault(r.error);
      const s = c.typeof(r.value) === 'string' ? c.getString(r.value) : 'null';
      r.value.dispose();
      return s.length > 80000 ? null : JSON.parse(s);
    } catch (e) {
      if (e instanceof WebAssembly.RuntimeError) this.dead = true;
      if (loud) throw e;
      this.lost++;
      if (this.error !== e.message) this.log((this.error = e.message));
      return null;
    } finally {
      this.credit -= now() - t;
      try {
        h?.dispose();
      } catch {
        this.dead = true;
      }
    }
  }
  drop(map) {
    return this.spec.drops ? this.call('__drop', JSON.stringify(map), LIMITS.start, LIMITS.startMs) : null;
  }
  start(me, map) {
    this.call('__start', JSON.stringify([me, map]), LIMITS.start, LIMITS.startMs);
  }
  think(me, world) {
    // en bot må i snit bruge 4 ms pr. tur. Bruger den mere, springer den over, så de andre ikke mærker det
    this.credit = Math.min(200, this.credit + 4);
    if (this.credit < 0) {
      this.lost++;
      return null;
    }
    return this.call('__think', JSON.stringify([me, world]), LIMITS.think, LIMITS.thinkMs);
  }
  close() {
    this.dead = true;
    try {
      for (const f of Object.values(this.fn || {})) f.dispose();
      this.c?.dispose();
      this.rt?.dispose();
    } catch {
      /* maskinen bliver smidt væk alligevel */
    }
    this.rt = this.c = this.fn = null;
  }
}
