// Browserens forbindelse til serveren. Den viser kampen, men bestemmer intet i den.
const now = () => performance.now() / 1000;
export class Net {
  // on: { list, room, lobby, files, checked, match, state, result, log, note, no, left }
  constructor(on) {
    this.on = on;
    this.rooms = [];
    this.at = [];
    this.room = null;
    this.ok = false;
    this.open();
  }
  open() {
    const ws = (this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/play`));
    ws.onopen = () => {
      this.ok = true;
      this.on.list();
    };
    ws.onmessage = ({ data }) => {
      const m = JSON.parse(data);
      if (!m.k) this.on.state(m, now());
      else if (m.k === 'list') {
        this.rooms = m.rooms;
        this.at = m.at;
        this.here = m.here;
        this.on.list();
      } else if (m.k === 'room') {
        this.room = m;
        this.on.room(m);
      } else if (m.k === 'left') {
        this.room = null;
        this.on.left(m.why);
      } else this.on[m.k]?.(m);
    };
    ws.onclose = () => {
      const had = this.room;
      this.ok = false;
      this.room = null;
      this.rooms = [];
      if (had) this.on.left('Forbindelsen til serveren røg');
      else this.on.list();
      setTimeout(() => this.open(), 1500);
    };
  }
  send(o) {
    if (this.ws.readyState === 1) this.ws.send(JSON.stringify(o));
  }
}
