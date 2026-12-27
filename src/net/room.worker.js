// En kamp i browseren hos den, der har lavet serveren. Botterne fra mappen bots er pakket med som ren tekst og bliver kun kørt i sandkassen.
import { begin, hear } from './match.js';
const raw = import.meta.glob('../../bots/*/*.js', { query: '?raw', import: 'default', eager: true }),
  BOTS = new Map(
    Object.entries(raw)
      .map(([p, code]) => [p.split('/').slice(-2).join('/'), code])
      .sort((a, b) => (a[0] < b[0] ? -1 : 1)),
  );
const listBots = () => [...BOTS.keys()],
  readBot = (id) => {
    if (!BOTS.has(id)) throw new Error('Den bot findes ikke');
    return BOTS.get(id);
  };
onmessage = ({ data }) => {
  if (data.k === 'begin') begin((m) => postMessage(m), { name: data.name, listBots, readBot });
  else hear(data);
};
