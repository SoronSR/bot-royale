// Banerne: to bure med få vægge og kasser. De er låst: intet i en kamp kan ændre dem, og ingen kan komme ud. Hver bane er ens fra alle fire sider, så alle har lige gode chancer.
// box: {x, z, w, d, h} med midten i x, z. low betyder, at man kan se, skyde og hoppe over.
import { freeze } from '../rules.js';
const four = (L) => L.flatMap((q) => [0, 1, 2, 3].map((k) => turned(q, k)));
const turned = ([x, z, w, d], k) => {
  for (let i = 0; i < k; i++) [x, z, w, d] = [-z, x, d, w];
  return [x, z, w, d];
};
// walls og crates er en fjerdedel af banen. Resten er den samme, drejet 90 grader tre gange
// loot er antallet af ting på jorden. De ligger nye steder i hver runde
// R er afstanden fra midten til kanten. sides er antal sider, og 0 betyder rund
const make = ({ id, name, text, R, sides, middle, walls, crates, loot }) => ({
  id,
  name,
  text,
  R,
  sides,
  far: sides ? R / Math.cos(Math.PI / sides) : R, // ud til det fjerneste hjørne
  boxes: [
    ...middle.map(([x, z, w, d]) => ({ x, z, w, d, h: 2.6 })),
    ...four(walls).map(([x, z, w, d]) => ({ x, z, w, d, h: 2.6 })),
    ...four(crates).map(([x, z, w, d]) => ({ x, z, w, d, h: 0.95, low: true })),
  ],
  loot,
});
export const MAPS = freeze({
  arena: make({
    id: 'arena',
    name: 'Arena',
    text: 'Rund og åben, 84 meter bred',
    R: 42,
    sides: 0,
    middle: [[0, 0, 4, 4]],
    walls: [
      [9, 6, 6, 0.8],
      [18, 15, 0.8, 9],
      [28, 4, 0.8, 8],
      [25, 24, 7, 0.8],
    ],
    crates: [
      [4, 13, 2, 2],
      [14, 23, 2, 2],
      [22, 9, 2, 2],
      [33, 14, 2, 2],
    ],
    loot: 40,
  }),
  cage: make({
    id: 'cage',
    name: 'Fight cage',
    text: 'Ottekantet og lukket med hegn og låg, 96 meter bred',
    R: 48,
    sides: 8,
    middle: [],
    walls: [
      [11, 11, 2.6, 2.6],
      [22, 0, 0.8, 10],
      [24, 20, 9, 0.8],
      [37, 8, 0.8, 9],
      [29, 31, 7, 0.8],
    ],
    crates: [
      [15, 5, 2, 2],
      [16, 27, 2, 2],
      [29, 11, 2, 2],
      [41, 19, 2, 2],
      [5, 37, 2, 2],
    ],
    loot: 44,
  }),
});
export const makeMap = (id = 'arena') => MAPS[id];
// Burets sider som retninger ud fra midten. En rund bane har ingen
export const sidesOf = ({ sides }) => Array.from({ length: sides }, (_, i) => [Math.cos((i / sides) * Math.PI * 2), Math.sin((i / sides) * Math.PI * 2)]);
