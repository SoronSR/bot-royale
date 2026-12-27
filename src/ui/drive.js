// Styr selv: E overtager din egen bot, og E igen giver den tilbage. Serveren afgør, om det er tilladt.
import { WEAPONS, ABILITIES } from '../rules.js';
import { el } from './dom.js';
const USE = ['KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB'],
  LETTER = (k) => k.slice(3);
export class Drive {
  constructor(net, stage, ui) {
    this.net = net;
    this.stage = stage;
    this.on = false;
    this.down = new Set();
    this.mouse = { clientX: innerWidth / 2, clientY: innerHeight / 2 };
    this.fire = false;
    this.once = {};
    this.n = el('<div class="drive" hidden></div>', ui);
    const view = stage.r.domElement;
    // højre musetast drejer kameraet, også mens man skyder med venstre
    addEventListener('pointermove', (e) => {
      if (this.on && e.buttons & 2) stage.turn((this.mouse.clientX - e.clientX) * 0.006, (e.clientY - this.mouse.clientY) * 0.005);
      this.mouse = e;
    });
    view.addEventListener('contextmenu', (e) => e.preventDefault());
    view.addEventListener('mousedown', (e) => e.button === 0 && (this.fire = this.on));
    addEventListener('mouseup', (e) => e.button === 0 && (this.fire = false));
    addEventListener('blur', () => {
      this.down.clear();
      this.fire = false;
    });
    addEventListener('keyup', (e) => this.down.delete(e.code));
    addEventListener('keydown', (e) => {
      if (e.target.closest?.('input,select,textarea') || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.code === 'KeyE' && !e.repeat && this.can?.()) return net.send({ k: 'steer', on: !this.on });
      if (!this.on) return;
      if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      this.down.add(e.code);
      if (e.repeat) return;
      if (e.code === 'Space') this.once.jump = true;
      const g = ['Digit1', 'Digit2', 'Digit3'].indexOf(e.code);
      if (g >= 0 && this.me.guns[g]) this.gun = this.me.guns[g][0];
      const u = USE.indexOf(e.code);
      if (u >= 0 && this.me.cool[u]) this.once.use = this.me.cool[u][0];
    });
  }
  take(m) {
    const was = this.on;
    this.on = m.on;
    this.me = m;
    this.n.hidden = !m.on;
    this.stage.lock = this.stage.orbit = m.on;
    if (was !== m.on) {
      this.gun = null;
      this.once = {};
      this.fire = false;
      this.down.clear();
      this.change?.(m.on);
    }
    if (!m.on) return;
    if (this.gun === m.guns[m.cur][0]) this.gun = null;
    const h = `<div>${m.guns.map(([id, a, r], i) => `<span class="${i === m.cur ? 'on' : ''}"><kbd>${i + 1}</kbd>${WEAPONS[id].name} <b>${a}${r < 0 ? '' : ` / ${r}`}</b></span>`).join('')}
      <span class="${m.medkits ? '' : 'off'}"><kbd>Q</kbd>Førstehjælp <b>${m.medkits}</b></span></div>
      <div>${m.cool.map(([a, s], i) => `<span class="${s ? 'off' : ''}"><kbd>${LETTER(USE[i])}</kbd>${ABILITIES[a].name}${s ? ` <b>${Math.ceil(s)}</b>` : ''}</span>`).join('')}</div>
      <p><kbd>WASD</kbd> gå <kbd>Mus</kbd> sigt og skyd <kbd>F</kbd> saml op <kbd>R</kbd> lad <kbd>Mellemrum</kbd> hop <kbd>Højre musetast</kbd> eller <kbd>piletaster</kbd> drej kameraet <kbd>Tab</kbd> scoreboard <kbd>E</kbd> giv den tilbage</p>`;
    if (h !== this.html) this.n.innerHTML = this.html = h;
  }
  // 20 gange i sekundet, mens man styrer
  tick(now, dt) {
    if (!this.on) return;
    const k = (a, b) => +this.down.has(a) - +this.down.has(b);
    this.stage.turn(k('ArrowRight', 'ArrowLeft') * 2.4 * dt, k('ArrowUp', 'ArrowDown') * 1.4 * dt);
    if (now - (this.at || 0) < 0.05) return;
    this.at = now;
    const d = (a, b) => +this.down.has(a) - +this.down.has(b),
      f = d('KeyW', 'KeyS'),
      s = d('KeyD', 'KeyA'),
      y = this.stage.view.yaw,
      p = this.stage.ground(this.mouse);
    const o = {
      move: { x: -Math.sin(y) * f + Math.cos(y) * s, z: -Math.cos(y) * f - Math.sin(y) * s },
      aim: { x: p.x, z: p.z },
      fire: this.fire,
      take: this.down.has('KeyF'),
      reload: this.down.has('KeyR'),
      heal: this.down.has('KeyQ'),
      jump: !!this.once.jump,
    };
    if (this.gun) o.weapon = this.gun;
    if (this.once.use) o.use = { id: this.once.use, ...o.aim };
    this.once = {};
    this.net.send({ k: 'keys', o });
  }
}
