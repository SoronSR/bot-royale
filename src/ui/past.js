// Forsidens historik: de sidste vindere og det, der er nyt i spillet.
// Vinderne bliver gemt i browseren hos alle, der var med i kampen eller så den.
import { esc, keep } from './dom.js';
import { NEWS } from '../news.js';
const MOST = 10;
const wins = () => {
  try {
    const L = JSON.parse(keep.get('wins', '[]'));
    return Array.isArray(L) ? L : [];
  } catch {
    return [];
  }
};
// w: { name, color, who, how }. name er tom, når kampen endte uafgjort
export const addWin = (w) => keep.set('wins', JSON.stringify([{ ...w, at: Date.now() }, ...wins()].slice(0, MOST)));

const when = (t) => new Date(t).toLocaleString('da-DK', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dot = (color) => `<i style="background:${/^#[0-9a-f]{6}$/i.test(color) ? color : 'var(--sea)'}"></i>`;
export const drawPast = (at) => {
  const L = wins();
  at.innerHTML = `<h2>Sidste vindere</h2>${
    L.length
      ? `<ol class="wins">${L.map((w) => `<li>${dot(w.color)}<b>${esc(w.name || 'Uafgjort')}</b><span>${esc([w.who, w.how].filter(Boolean).join(', '))}</span><small>${esc(when(w.at))}</small></li>`).join('')}</ol>`
      : '<p>Ingen endnu. Vinderen af din næste kamp kommer til at stå her.</p>'
  }
  <h2>Nyt i spillet</h2>${NEWS.map(
    (n, i) => `<details ${i ? '' : 'open'}><summary>Version ${esc(n.v)}<small>${esc(n.day)}</small></summary><ul class="news">${n.L.map((b) => `<li>${dot(b.color)}<b>${esc(b.name)}</b><span>${esc(b.joke)}</span><small>Nyt: ${esc(b.add)}</small></li>`).join('')}</ul></details>`,
  ).join('')}`;
};
