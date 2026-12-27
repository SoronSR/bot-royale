// Genkender de forbudte bots, også når nogen har kopieret dem. src/banned.js er listen: navne og et fingeraftryk af hver linje.
import { NAMES, LINES } from './banned.js';
const flat = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, ''),
  names = new Set(NAMES.map(flat)),
  lines = new Set(LINES.split(' ')),
  hash = (s) => {
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
    return (h >>> 0).toString(36);
  };
// et fingeraftryk af hver lange linje. Mellemrum og kommentarer betyder ikke noget
export const marks = (code) => [
  ...new Set(
    code
      .split('\n')
      .map((l) => l.replace(/\/\/.*$/, '').replace(/[\s,;]+/g, ''))
      .filter((l) => l.length >= 24)
      .map(hash),
  ),
];
// hvorfor er botten forbudt? null, hvis den er ny
export function banned(name, code) {
  if (names.has(flat(name))) return `navnet "${name}" tilhører en af de gamle bots`;
  const L = marks(code),
    n = L.filter((h) => lines.has(h)).length;
  return n >= 8 && n / L.length >= 0.25 ? `${n} af ${L.length} linjer er kopieret fra de gamle bots` : null;
}
