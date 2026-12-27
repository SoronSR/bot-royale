// Bobsvin: en øl i en grøn dåse, som skyder den fjende, den ser.
export default {
  name: 'Bobsvin',
  about: 'En øl i en grøn dåse',
  color: '#1f9d3a',

  move: 'walker',
  abilities: [],

  // En grøn dåse
  design(kit) {
    kit.cylinder({ r: 0.9, h: 2, at: [0, 1, 0], color: '#1f9d3a' });
  },

  drop(map) {
    return { x: 0, z: 0 };
  },

  start(me, map) {
    this.way = me.angle;
    this.turned = 0; // hvornår den sidst valgte en ny retning
    this.size = map.size;
    this.spot = this.randomSpot();
  },

  // Et tilfældigt sted på banen
  randomSpot() {
    const angle = random(-Math.PI, Math.PI);
    const far = random(0, this.size);
    return { x: Math.cos(angle) * far, z: Math.sin(angle) * far };
  },

  // Ser den en fjende, skyder den ham og går et tilfældigt sted hen imens.
  // Fjenderne står med den nærmeste først.
  // Ellers går den bare afsted. Er vejen spærret, går den en tilfældig anden vej.
  think(me, world) {
    const enemy = world.enemies[0];
    // Sidder den fast, må den vælge om igen højst én gang i sekundet, så den når væk fra væggen
    const stuck = (me.blocked || me.still > 2) && world.time - this.turned > 1;
    if (stuck) this.turned = world.time;

    if (enemy) {
      if (stuck || distance(me, this.spot) < 2) this.spot = this.randomSpot();
      return { move: goTo(this.spot), aim: { x: enemy.x, z: enemy.z }, fire: true };
    }
    if (stuck) this.way = random(-Math.PI, Math.PI);
    return { move: { x: Math.cos(this.way), z: Math.sin(this.way) }, aim: this.way };
  },
};
