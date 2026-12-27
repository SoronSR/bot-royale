// Binder det hele sammen i browseren: skærmene, banen og forbindelsen til serveren.
import '@fontsource-variable/sofia-sans';
import '@fontsource-variable/sofia-sans-extra-condensed';
import './ui/style.css';
import * as THREE from 'three';
import { Stage } from './render/stage.js';
import { Show } from './render/show.js';
import { makeBody } from './render/body.js';
import { gun } from './render/guns.js';
import { Net } from './net/client.js';
import { Drive } from './ui/drive.js';
import { el, esc, keep } from './ui/dom.js';
import { MOVES, ABILITIES, WEAPONS, RULES, LIMITS } from './rules.js';
const $ = (s, p = document) => p.querySelector(s),
  ui = $('#ui'),
  tags = $('#tags'),
  stage = new Stage($('#view')),
  TITLE = 'Bot Royale';
let me = 0,
  lob = null,
  files = [],
  notes = null,
  logs = [],
  result = null,
  model = null,
  modelOf = '',
  watch = null, // den bot, kameraet følger
  screen = '',
  dropEnd = 0;

// ---------------------------------------------------------------- skærme
const home = el(
    `<main class="home panel"><h1>${TITLE}</h1><p class="lead">Slip din egen bot ned på banen. Den sidste, der står, vinder.</p>
    <label>Dit navn<input class="who" maxlength="16" autocomplete="off" spellcheck="false"></label>
    <h2>Servere på dette WiFi</h2><div class="rooms"></div>
    <form class="make"><input class="rn" maxlength="24" placeholder="Navn på ny server" aria-label="Navn på ny server" autocomplete="off"><button class="go">Lav en server</button></form>
    <p class="addr"></p></main>`,
    ui,
  ),
  left = el('<section class="mine panel"></section>', ui),
  right = el('<section class="folk panel"></section>', ui),
  drop = el('<div class="dropbar" hidden></div>', ui),
  live = el('<div class="live"><div class="top"></div><ol class="list"></ol><ul class="feed"></ul><div class="log"></div><div class="cam"></div></div>', ui),
  toast = el('<div class="toast" role="status"></div>', ui),
  veil = el('<div class="veil">Slip filen for at vælge den som din bot</div>', ui);
const say = (t, bad) => {
  toast.textContent = t;
  toast.className = `toast on${bad ? ' bad' : ''}`;
  clearTimeout(say.t);
  say.t = setTimeout(() => (toast.className = 'toast'), 3600);
};
const go = (s) => {
  if (screen === s) return;
  screen = s;
  document.body.dataset.screen = s;
  const narrow = innerWidth < 900;
  stage.pin.visible = false;
  stage.lock = false;
  stage.shift = 0;
  if (s === 'home') {
    stage.scene = stage.arena;
    stage.idle = true;
    stage.shift = narrow ? 0 : -innerWidth * 0.17;
    stage.look({ x: 0, y: 0, z: 0, dist: 92, pitch: 0.62 });
  } else if (s === 'lobby') {
    stage.scene = stage.shop;
    stage.idle = true;
    stage.look({ x: 0, y: 0.95, z: 0, dist: 6.4, pitch: 0.24, yaw: 0.5 }, true);
  } else if (s === 'drop') {
    stage.scene = stage.arena;
    stage.look({ x: 0, y: 0, z: 0, yaw: 0, pitch: 1.565, dist: 112 }, true);
    stage.lock = true;
  } else if (s === 'live') {
    stage.scene = stage.arena;
    stage.idle = false;
    stage.look({ x: 0, y: 0, z: 0, yaw: 0.5, pitch: 0.95, dist: 88 }, true);
  }
};

const boss = () => lob?.host === me,
  mySeat = () => lob?.seats.find((s) => s.owner === me);
const drawHome = () => {
  $('.rooms', home).innerHTML = !net.ok
    ? '<p>Finder serveren …</p>'
    : net.rooms.length
      ? net.rooms
          .map(
            (r) =>
              `<button data-join="${r.id}"><b>${esc(r.name)}</b><span>${r.n} ${r.n === 1 ? 'person' : 'personer'}, ${r.bots} ${r.bots === 1 ? 'bot' : 'bots'}${r.phase === 'live' ? ', kampen er i gang' : ''}</span><i>Gå ind</i></button>`,
          )
          .join('')
      : '<p>Der er ingen endnu. Lav en, så kan de andre se den.</p>';
  $('.addr', home).innerHTML = net.at.length ? `Andre på samme WiFi åbner <b>${esc(net.at[0])}</b> i deres browser.` : '';
};
const fileList = (at) => files.map((f) => `<option value="${esc(f)}" ${f === at ? 'selected' : ''}>${esc(f)}</option>`).join('');
const drawLeft = () => {
  const s = mySeat(),
    p = s?.spec,
    spent = p ? RULES.points - p.left : 0;
  left.innerHTML = `<h2>${p ? esc(p.name) : 'Vælg din bot'}</h2>${p?.about ? `<p>${esc(p.about)}</p>` : p ? '' : '<p>Vælg en fil fra mappen bots, eller træk din egen .js-fil ind i vinduet.</p>'}
    <div class="pick"><select aria-label="Bot fra mappen"><option value="">Fra mappen bots</option>${fileList()}</select><button data-a="file">Vælg fil</button></div>
    ${notes ? `<ul class="notes ${notes.ok ? '' : 'bad'}">${notes.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul>` : ''}
    ${
      p
        ? `<dl><dt>Bevægelse</dt><dd>${MOVES[p.move].name}<small>${MOVES[p.move].speed} meter i sekundet</small></dd>
      <dt>Evner</dt><dd>${p.abilities.map((a) => `<span title="${esc(ABILITIES[a].text)}">${ABILITIES[a].name} <b>${ABILITIES[a].cost}</b></span>`).join('') || 'Ingen'}<small>${spent} af ${RULES.points} point brugt</small></dd></dl><p class="same">Alle starter med ${RULES.hp} HP og en pistol.</p>`
        : ''
    }`;
};
const drawRight = () => {
  const seats = [...lob.seats].sort((a, b) => b.points - a.points),
    folk = lob.people.filter((c) => !lob.seats.some((s) => s.owner === c.id)),
    played = seats.some((s) => s.games);
  right.innerHTML = `<h2>${esc(net.room.name)}</h2>
    ${result ? `<p class="won">${esc(result)}</p>` : ''}
    <table><thead><tr><th>Bot</th>${played ? '<th>Sejre</th><th>Point</th>' : ''}<th></th></tr></thead><tbody>${seats
      .map(
        (s) =>
          `<tr><td><i style="background:${s.spec.color}"></i><b>${esc(s.spec.name)}</b><small>${s.owner ? esc(s.who) : 'Sat ind af værten'}</small></td>${played ? `<td>${s.wins}</td><td>${s.points}</td>` : ''}<td>${boss() || s.owner === me ? `<button class="x" data-lose="${esc(s.key)}" aria-label="Fjern ${esc(s.spec.name)}">Fjern</button>` : ''}</td></tr>`,
      )
      .join('')}</tbody></table>
    ${seats.length ? '' : '<p>Ingen bots endnu.</p>'}
    ${folk.length ? `<p class="wait">Uden bot: ${folk.map((c) => esc(c.name)).join(', ')}</p>` : ''}
    ${
      boss()
        ? `<div class="pick"><select class="more" aria-label="Sæt en ekstra bot ind"><option value="">Sæt en ekstra bot ind</option>${fileList()}</select></div>
      <label class="switch"><input type="checkbox" class="man" ${lob.manual ? 'checked' : ''}><span>Tillad at styre sin bot selv med E</span></label>
      <button class="go" data-a="start" ${seats.length < 2 ? 'disabled' : ''}>Start kampen</button>${seats.length < 2 ? '<p class="wait">Der skal være mindst to bots.</p>' : ''}`
        : `<p class="wait">${esc(lob.people.find((c) => c.id === lob.host)?.name)} starter kampen.${lob.manual ? ' Du må styre din bot selv med E.' : ''}</p>`
    }
    <button class="quiet" data-a="leave">Forlad serveren</button>`;
};
const showModel = () => {
  const s = mySeat()?.spec,
    k = s ? JSON.stringify(s) : '';
  if (k === modelOf) return;
  modelOf = k;
  model?.free();
  model = null;
  if (!s) return;
  model = makeBody(s);
  model.hand.add(gun('pistol'));
  if (s.move === 'hover') model.root.position.y = 0.15;
  stage.table.add(model.root);
};

// ---------------------------------------------------------------- kampen
let rows = [],
  tag = [];
const buildLive = () => {
  $('.feed', live).innerHTML = '';
  $('.log', live).innerHTML = '';
  tags.innerHTML = '';
  rows = show.bots.map((b) => {
    const n = el(`<li><button><i style="background:${b.spec.color}"></i><b>${esc(b.spec.name)}</b><small>${esc(b.who)}</small><span></span><em></em></button></li>`, $('.list', live));
    n.onclick = () => follow(watch === b ? null : b);
    return n;
  });
  tag = show.bots.map((b) => el(`<div><q hidden></q><b>${esc(b.spec.name)}</b><span><i></i></span></div>`, tags));
};
const follow = (b) => {
  if (drive.on && b !== show.driver) return;
  watch = b;
  if (b) stage.look({ dist: 17, pitch: 0.62 });
  else stage.look({ x: 0, y: 0, z: 0, dist: 88, pitch: 0.95 });
};
const P = new THREE.Vector3();
const drawLive = () => {
  const z = show.zone,
    up = show.bots.filter((b) => b.alive).length;
  if (z) {
    const s = Math.ceil(z[7]),
      fall = (show.time || 0) < RULES.fallTime,
      h = `<b>${up}</b> tilbage<span class="${z[6] ? 'hot' : ''}">${fall ? 'Botterne lander' : z[6] ? 'Stormen lukker sig sammen' : `Stormen rykker om ${s}`}</span>`;
    if (h !== drawLive.h) $('.top', live).innerHTML = drawLive.h = h;
  }
  const order = [...show.bots].sort((a, b) => (a.alive ? 0 : a.place || 99) - (b.alive ? 0 : b.place || 99) || b.kills - a.kills);
  for (const [i, b] of show.bots.entries()) {
    const r = rows[i];
    r.style.order = order.indexOf(b);
    r.className = `${b.alive ? '' : 'out'} ${watch === b ? 'on' : ''}`;
    r.style.setProperty('--hp', b.alive ? b.hp / RULES.hp : 0);
    $('span', r).textContent = b.alive ? b.hp : `Nr. ${b.place}`;
    $('em', r).textContent = b.kills ? `${b.kills} drab` : '';
    const t = tag[i];
    P.set(b.x, b.y + b.body.height + 0.55, b.z);
    const far = P.distanceTo(stage.cam.position);
    P.project(stage.cam);
    const on = b.alive && P.z < 1 && Math.abs(P.x) < 1.1 && Math.abs(P.y) < 1.1;
    t.hidden = !on;
    if (!on) continue;
    t.style.transform = `translate(${((P.x + 1) / 2) * innerWidth}px,${((1 - P.y) / 2) * innerHeight}px) translate(-50%,-100%) scale(${Math.max(0.72, Math.min(1.1, 26 / far))})`;
    t.style.setProperty('--hp', b.hp / RULES.hp);
    t.classList.toggle('own', b.owner === me);
    if (b.quiet && performance.now() > b.quiet) {
      $('q', t).hidden = true;
      b.quiet = 0;
    }
  }
  const mine = show.bots.find((b) => b.owner === me),
    c = drive.on ? '' : `${watch ? `Følger ${esc(watch.spec.name)}. <button data-a="map">Vis hele banen</button>` : mine?.alive ? '<button data-a="own">Følg min bot</button>' : ''}${lob?.manual && mine?.alive ? '<span>Tryk <kbd>E</kbd> for at styre den selv</span>' : ''}${boss() ? '<button data-a="stop">Afbryd kampen</button>' : ''}`;
  if (c !== drawLive.c) $('.cam', live).innerHTML = drawLive.c = c;
};
const how = { storm: 'Stormen' },
  show = new Show(stage, {
    say: (b, s) => {
      const i = show.bots.indexOf(b);
      if (i < 0) return;
      const q = $('q', tag[i]);
      q.textContent = s;
      q.hidden = false;
      b.quiet = performance.now() + 2200;
    },
    die: (e) => {
      const b = show.bots[e.b],
        k = show.bots[e.by],
        w = WEAPONS[e.w]?.name;
      const n = el(`<li>${k ? `<b>${esc(k.spec.name)}</b> slog <b>${esc(b.spec.name)}</b> ud` : `<b>${esc(b.spec.name)}</b> blev slået ud`}<small>${w || how[e.w] || ''}</small></li>`, $('.feed', live));
      setTimeout(() => n.remove(), 7000);
      if (watch === b) setTimeout(() => watch === b && follow(k?.alive ? k : null), 1600);
    },
  });

// ---------------------------------------------------------------- forbindelsen
const net = new Net({
  list: drawHome,
  room: (m) => {
    me = m.you;
    notes = null;
    result = null;
    lob = null;
  },
  files: (m) => {
    files = m.L;
    if (lob) {
      drawLeft();
      drawRight();
    }
  },
  lobby: (m) => {
    const was = lob?.phase;
    lob = m;
    if (m.phase === 'lobby' || m.phase === 'over') {
      if (m.phase === 'over' && screen === 'live') return; // resultatet står først et øjeblik
      if (m.phase === 'lobby' && screen !== 'lobby') {
        show.clear();
        tags.innerHTML = '';
      }
      go('lobby');
      showModel();
      drawLeft();
      drawRight();
    } else if (m.phase === 'drop') {
      if (was !== 'drop') {
        show.clear();
        tags.innerHTML = '';
        go('drop');
      }
      dropEnd = performance.now() + m.left * 1000;
      drawDrop();
    }
  },
  checked: (m) => {
    if (m.key.startsWith('p')) {
      notes = m;
      if (m.ok && !m.notes.length) say('Botten er klar');
      drawLeft();
    } else if (!m.ok) say(m.notes[0], true);
  },
  match: (m) => {
    show.driver = null;
    drive.take({ on: false });
    go('live');
    $('.list', live).innerHTML = '';
    show.begin(m);
    logs = [];
    buildLive();
    const mine = show.bots.find((b) => b.owner === me && b.alive);
    follow(null);
    if (mine) setTimeout(() => !watch && screen === 'live' && mine.alive && follow(mine), 2600);
    if (m.result) end(m.result, 0);
  },
  state: (m, at) => show.state(m, at),
  result: (m) => end(m.L, 1),
  log: (m) => {
    logs.push(...m.L.map((t) => `${m.n}: ${t}`));
    logs = logs.slice(-40);
    const n = $('.log', live);
    n.innerHTML = logs
      .slice(-8)
      .map((t) => `<div>${esc(t)}</div>`)
      .join('');
  },
  me: (m) => drive.take(m),
  note: (m) => say(m.t),
  no: (m) => say(m.why, true),
  left: (why) => {
    show.clear();
    tags.innerHTML = '';
    lob = null;
    go('home');
    drawHome();
    if (why) say(why, true);
  },
});
const drive = new Drive(net, stage, ui);
drive.can = () => screen === 'live' && show.bots.some((b) => b.owner === me && b.alive);
drive.change = (on) => {
  const b = show.bots.find((b) => b.owner === me);
  show.driver = on ? b : null;
  document.body.classList.toggle('driving', on);
  if (on) {
    watch = b;
    stage.look({ yaw: 0, pitch: 1.02, dist: 21 });
  } else if (b?.alive) follow(b);
};
// vinderen får scenen et øjeblik, og så er man tilbage ved botterne
const end = (L, wait) => {
  const b = show.bots[L[0].id],
    tie = L.filter((r) => r.place === 1).length !== 1;
  result = tie || !b ? 'Sidste kamp endte uafgjort.' : `${b.spec.name} vandt sidste kamp med ${L[0].kills} drab.`;
  setTimeout(() => {
    if (screen !== 'live') return;
    drive.take({ on: false });
    if (!tie) follow(b);
    const n = el(`<div class="winner"><b>${tie ? 'Uafgjort' : esc(b.spec.name)}</b><span>${tie ? 'De sidste faldt samtidig' : 'er den sidste, der står'}</span></div>`, live);
    setTimeout(() => {
      n.remove();
      if (screen !== 'live' || !lob || lob.phase === 'live') return;
      show.clear();
      tags.innerHTML = '';
      go('lobby');
      showModel();
      drawLeft();
      drawRight();
    }, 5200);
  }, wait * 700);
};
const drawDrop = () => {
  const s = mySeat();
  drop.innerHTML = `<b class="sec"></b><p>${s ? (s.chosen ? 'Landingsstedet er valgt. Klik igen for at flytte det.' : `Klik dér, hvor ${esc(s.spec.name)} skal lande.`) : 'Botterne gør sig klar til at lande.'}</p>${s ? '<small>Klikker du ikke, vælger botten selv.</small>' : ''}`;
};

// ---------------------------------------------------------------- klik og filer
const who = $('.who', home);
who.value = keep.get('name', '');
who.oninput = () => keep.set('name', who.value);
const name = () => who.value.trim() || 'Gæst';
$('.make', home).onsubmit = (e) => {
  e.preventDefault();
  net.send({ k: 'make', name: $('.rn', home).value.trim() || `${name()}s server`, who: name() });
};
const input = el('<input type="file" accept=".js,text/javascript" hidden>', ui);
const useFile = async (f) => {
  if (!f) return;
  if (f.size > LIMITS.code) return say(`Filen må højst fylde ${LIMITS.code / 1024} KB`, true);
  net.send({ k: 'bot', code: await f.text() });
};
input.onchange = () => {
  void useFile(input.files[0]);
  input.value = '';
};
ui.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  if (b.dataset.join) net.send({ k: 'join', id: +b.dataset.join, who: name() });
  if (b.dataset.lose) net.send({ k: 'lose', key: b.dataset.lose });
  const a = b.dataset.a;
  if (a === 'file') input.click();
  else if (a === 'start') net.send({ k: 'start' });
  else if (a === 'stop') net.send({ k: 'lobby' });
  else if (a === 'map') follow(null);
  else if (a === 'own') follow(show.bots.find((q) => q.owner === me));
  else if (a === 'leave') {
    net.send({ k: 'leave' });
    net.room = null;
    lob = null;
    go('home');
  }
});
ui.addEventListener('change', (e) => {
  const t = e.target;
  if (t.matches('.mine select') && t.value) net.send({ k: 'bot', file: t.value });
  else if (t.matches('.more') && t.value) net.send({ k: 'add', file: t.value });
  else if (t.matches('.man')) net.send({ k: 'manual', on: t.checked });
});
ui.addEventListener('pointerdown', (e) => {
  if (e.target.matches('select')) net.send({ k: 'files' });
});
let over = 0;
addEventListener('dragenter', (e) => {
  e.preventDefault();
  if (screen === 'lobby' && ++over) veil.classList.add('on');
});
addEventListener('dragleave', () => {
  if (over && !--over) veil.classList.remove('on');
});
addEventListener('dragover', (e) => e.preventDefault());
addEventListener('drop', (e) => {
  e.preventDefault();
  over = 0;
  veil.classList.remove('on');
  if (screen === 'lobby') void useFile(e.dataTransfer.files[0]);
});
stage.onclick = (e) => {
  const p = stage.ground(e);
  if (screen === 'drop' && mySeat() && Math.hypot(p.x, p.z) < stage.map.R - 1) {
    net.send({ k: 'spot', ...p });
    stage.pin.position.set(p.x, 0.06, p.z);
    stage.pin.visible = true;
  } else if (screen === 'live' && !drive.on) {
    const b = show.bots.filter((b) => b.alive).sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0];
    if (b && Math.hypot(b.x - p.x, b.z - p.z) < 3.5) follow(b);
  }
};

// ---------------------------------------------------------------- hvert billede
let last = performance.now() / 1000;
const frame = () => {
  requestAnimationFrame(frame);
  const t = performance.now() / 1000,
    dt = Math.min(0.1, t - last);
  last = t;
  if (screen === 'live') {
    show.update(t, dt);
    if (watch?.alive) stage.look({ x: watch.x, y: Math.min(watch.y, 60) * 0.9 + 0.9, z: watch.z });
    if (drive.on && !show.driver?.alive) drive.take({ on: false });
    drive.tick(t);
    drawLive();
  } else if (screen === 'lobby') model?.move(t, dt, 0.5 + 0.5 * Math.sin(t * 0.9));
  else if (screen === 'drop') {
    const s = Math.max(0, Math.ceil((dropEnd - performance.now()) / 1000));
    if ($('.sec', drop)) $('.sec', drop).textContent = s;
  }
  drop.hidden = screen !== 'drop';
  stage.draw(t, dt);
};
go('home');
drawHome();
frame();
if (import.meta.env.DEV) window.game = { stage, show, net, drive, follow };
