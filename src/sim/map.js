// Banen: et rundt bur med få vægge og kasser. Den er låst: intet i en kamp kan ændre den, og ingen kan komme ud. Den er ens fra alle fire sider, så alle har lige gode chancer.
// box: {x, z, w, d, h} med midten i x, z. low betyder, at man kan se, skyde og hoppe over.
import { freeze } from '../rules.js';
const R = 42;
// en fjerdedel af banen. Resten er den samme, drejet 90 grader tre gange
const WALLS = [
    [9, 6, 6, 0.8],
    [18, 15, 0.8, 9],
    [28, 4, 0.8, 8],
    [25, 24, 7, 0.8],
  ],
  CRATES = [
    [4, 13, 2, 2],
    [14, 23, 2, 2],
    [22, 9, 2, 2],
    [33, 14, 2, 2],
  ],
  SPOTS = [
    [6, 4],
    [12, 9],
    [15, 18],
    [21, 18],
    [31, 4],
    [25, 28],
    [27, 13],
    [36, 10],
    [8, 27],
    [10, 35],
  ];
const four = (L) => L.flatMap((q) => [0, 1, 2, 3].map((k) => turned(q, k)));
const turned = ([x, z, w, d], k) => {
  for (let i = 0; i < k; i++) [x, z, w, d] = [-z, x, d, w];
  return [x, z, w, d];
};
const MAP = freeze({
  R,
  boxes: [
    { x: 0, z: 0, w: 4, d: 4, h: 2.6 },
    ...four(WALLS).map(([x, z, w, d]) => ({ x, z, w, d, h: 2.6 })),
    ...four(CRATES).map(([x, z, w, d]) => ({ x, z, w, d, h: 0.95, low: true })),
  ],
  spots: four(SPOTS).map(([x, z]) => ({ x, z })),
});
export const makeMap = () => MAP;
