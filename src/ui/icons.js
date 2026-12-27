// Ikonerne i drabslisten. Våbnene er silhuetter af spillets egne modeller, så de passer altid sammen.
import { gun } from '../render/guns.js';
import { WEAPONS } from '../rules.js';
import { esc } from './dom.js';
const done = {},
  svg = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`,
  OTHER = {
    storm: ['Stormen', svg('<path d="M4 6h15M7 10.500h12M8 15h8M11 19.500h3"/>')],
    camp: ['Stod stille for længe', svg('<path d="M12 4 3 20h18zM12 11l-4 9M12 11l4 9"/>')],
  };
function draw(id) {
  const p = gun(id).geometry.attributes.position,
    X = [],
    Y = [];
  for (let i = 0; i < p.count; i++) {
    X.push(p.getZ(i));
    Y.push(-p.getY(i));
  }
  const x = Math.min(...X),
    y = Math.min(...Y),
    k = 110,
    c = document.createElement('canvas');
  c.width = (Math.max(...X) - x) * k + 6;
  c.height = (Math.max(...Y) - y) * k + 6;
  const g = c.getContext('2d');
  g.fillStyle = g.strokeStyle = '#fff';
  g.beginPath();
  for (let i = 0; i < X.length; i += 3) {
    for (let j = 0; j < 3; j++) g[j ? 'lineTo' : 'moveTo']((X[i + j] - x) * k + 3, (Y[i + j] - y) * k + 3);
    g.closePath();
    g.fill();
    g.stroke();
    g.beginPath();
  }
  return `<img src="${c.toDataURL()}" alt="${esc(WEAPONS[id].name)}" width="${Math.round(c.width / 2.6)}">`;
}
export const icon = (id) => (WEAPONS[id] ? (done[id] ||= draw(id)) : OTHER[id] ? `<span title="${OTHER[id][0]}">${OTHER[id][1]}</span>` : '');
