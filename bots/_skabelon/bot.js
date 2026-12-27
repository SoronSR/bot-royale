// En tom bot. Kopiér filen til bots/<dit-github-navn>/<botnavn>.js, og lav din egen.
// Alt, hvad du kan bruge, står i BOTS.md.
export default {
  name: 'Tom bot',
  about: '', // én linje om botten
  color: '#9fb4bd',

  // Sådan kommer den rundt: walker, wheels, hover, hopper eller spider
  move: 'walker',

  // Det kan den. Du har 10 point: smoke 2, magnet 2, dash 3, radar 3, decoy 3, repair 4, blink 5
  abilities: [],

  // Sådan ser den ud. y er op, og z er fremad. Alle bots bliver strakt til 2 meter høje og 1,8 meter brede.
  design(kit) {
    kit.box({ size: [0.9, 1.6, 0.7], at: [0, 0.8, 0] });
  },

  // Hvor vil den lande? Den får den ledige plads i udkanten, der er tættest på. Du kan også selv klikke på en plads før kampen.
  drop(map) {
    return { x: 0, z: 0 };
  },

  // Bliver kaldt én gang, når botten er landet. Gem det, du vil huske, på this.
  start(me, map) {},

  // Bliver kaldt 16 gange i sekundet. Giv det tilbage, som botten skal prøve at gøre.
  think(me, world) {
    return {};
  },
};
