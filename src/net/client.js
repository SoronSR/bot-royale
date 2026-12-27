// Browserens forbindelse til serveren. Den viser kampen, men bestemmer intet i den.
// Kører spillet med npm run host, er serveren værtens computer. På spilsiden er den en worker i værtens browser (hosting.js).
import { Hosting, Guest } from './hosting.js';
const now = () => performance.now() / 1000,
  // spilsiden taler engelsk
  DANISH = { 'That server has closed': 'Serveren er lukket', 'That server is full': 'Serveren er fuld' };
export class Net {
  // on: { list, room, lobby, files, checked, match, state, result, log, note, no, left }
  constructor(on) {
    this.on = on;
    this.rooms = [];
    this.at = [];
    this.room = null;
    this.ok = false;
    this.web = false;
    this.id = 1e6 + Math.floor(Math.random() * 9e15);
    addEventListener('pagehide', (e) => {
      if (!e.persisted) this.hosting?.close();
    });
    this.open();
  }
  open() {
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/play?game=bot-royale&me=${this.id}`));
    ws.onopen = () => {
      this.ok = true;
      if (this.hosting) {
        this.site({ k: 'make', again: 1, ...this.hosting.about() });
        this.hosting.back();
      } else if (this.guest) {
        this.site({ k: 'back', id: this.guest.host });
        this.guest.back();
      }
      this.on.list();
    };
    ws.onmessage = ({ data }) => {
      if (data === 'pong') return;
      const m = JSON.parse(data);
      // fra spilsiden, som kun bringer folk sammen
      if (m.k === 'host') {
        this.hosting?.close();
        this.hosting = new Hosting(this, m);
      } else if (m.k === 'peer') this.hosting?.call(m.id, m.who);
      else if (m.k === 'gone') this.hosting?.gone(m.id);
      else if (m.k === 'sig') {
        if (this.hosting) this.hosting.signal(m.from, m.d);
        else if (this.guest?.host === m.from) this.guest.signal(m.d);
      } else if (m.k === 'rel') {
        if (this.hosting) {
          if (this.hosting.people.get(m.from)?.relay) this.hosting.from(m.from, JSON.parse(m.s));
        } else if (this.guest?.host === m.from) this.guest.relayed(m.s);
      } else this.take(m);
    };
    ws.onclose = () => {
      const had = this.room,
        stay = this.hosting || this.guest;
      this.ok = false;
      this.rooms = [];
      clearInterval(this.alive);
      this.alive = 0;
      if (!stay) {
        this.out();
        if (had) this.on.left('Forbindelsen til serveren røg');
        else this.on.list();
      }
      setTimeout(() => this.open(), 1500);
    };
  }
  take(t) {
    const m = typeof t === 'string' ? JSON.parse(t) : t;
    if (!m.k) this.on.state(m, now());
    else if (m.k === 'list') {
      this.web = !!m.web;
      if (this.web)
        this.alive ||= setInterval(() => {
          if (this.ws.readyState === 1) this.ws.send('ping');
        }, 30000);
      this.rooms = m.rooms;
      this.at = m.at;
      this.here = m.here;
      this.on.list();
    } else if (m.k === 'room') {
      this.room = m;
      // så begge ender ved, at den anden er der, også når der er stille i lobbyen
      clearInterval(this.beat);
      if (this.web) this.beat = setInterval(() => this.send({ k: 'ping', t: now() }), 1500);
      this.on.room(m);
    } else if (m.k === 'left') this.lost(DANISH[m.why] || m.why);
    else this.on[m.k]?.(m);
  }
  part() {
    const b = this.hosting || this.guest;
    this.hosting?.close();
    this.guest?.close();
    this.hosting = this.guest = null;
    if (b) this.site({ k: 'leave' });
  }
  lost(why = 'Forbindelsen til serveren røg') {
    this.part();
    this.out();
    this.on.left(why);
  }
  out() {
    this.room = null;
    clearInterval(this.beat);
  }
  site(o) {
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o));
  }
  send(o) {
    if (this.web && (o.k === 'make' || o.k === 'join')) {
      this.part();
      if (o.k === 'join') this.guest = new Guest(this, o.id);
      this.site(o);
    } else if (this.web && o.k === 'leave') {
      this.guest?.send(JSON.stringify(o));
      this.part();
      this.out();
    } else if (this.hosting) this.hosting.from(1, o);
    else if (this.guest) this.guest.send(JSON.stringify(o));
    else this.site(o);
  }
}
