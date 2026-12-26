// An endless sea, made up by chance just ahead of the duck and forgotten behind it. Lengths are in
// units a little shorter than the duck, heights are above the water at rest.

/** @typedef {import('../map/chance.js').Chance} Chance */
/**
 * @typedef {object} Weather  what the waves are like for a while
 * @property {string} name
 * @property {number} likely  how often it comes, against the others
 * @property {[number, number]} waves  how many it lasts, from and to
 * @property {[number, number]} length  from a trough to its crest
 * @property {[number, number]} height  of a crest
 * @property {number} gloom  how dark the sky is over it, from none (0) to a storm's (1)
 */
/** @typedef {{ x: number, h: number, weather: Weather }} Turn  a crest or a trough, where the water is level */

/** @type {Weather[]} */
export const weathers = [
  { name: 'Ruhige See', likely: 3, waves: [3, 5], length: [7, 9], height: [2.6, 3.4], gloom: 0 },
  { name: 'Lange Dünung', likely: 3, waves: [3, 5], length: [10, 13], height: [4.4, 6], gloom: .1 },
  { name: 'Kabbelige See', likely: 2, waves: [4, 7], length: [4.5, 6.5], height: [1.6, 2.8], gloom: .3 },
  { name: 'Sturm', likely: 2, waves: [4, 7], length: [8, 11], height: [5.4, 8], gloom: 1 },
  { name: 'Riesenwelle', likely: 1, waves: [1, 1], length: [18, 21], height: [13, 16], gloom: .5 },
];

/** How far a trough may lie off the water at rest, either way. */
const TROUGHS = .5;
/** How far ahead of what is asked for the sea is made up, and how far behind it is kept. */
const AHEAD = 110, BEHIND = 160;

/** @param {Chance} chance @param {[number, number]} range */
const between = (chance, [from, to]) => from + (to - from) * chance();

export class Sea {
  /** @param {Chance} chance */
  constructor(chance) {
    this.chance = chance;
    /** @type {Weather} */
    this.weather = weathers[0];
    this.left = this.weather.waves[1];
    /** @type {Turn[]} */
    this.turns = [{ x: -BEHIND, h: 0, weather: this.weather }, { x: 0, h: 0, weather: this.weather }];
    /** The stretch asked for last, where the next question most likely falls too. */
    this.near = 0;
    /** Told of every crest made up, so that others can place things over it. @type {(crest: Turn) => void} */
    this.onCrest = () => {};
  }

  /** Makes the sea up to a little beyond `x`, and forgets what lies far behind `keep`. @param {number} x @param {number} keep */
  reach(x, keep) {
    while (this.turns[this.turns.length - 1].x < x + AHEAD) this.wave();
    const gone = this.turns.findIndex(turn => turn.x > keep - BEHIND) - 1;
    if (gone > 0) { this.turns.splice(0, gone); this.near = 0; }
  }

  wave() {
    if (this.left === 0) {
      this.weather = this.nextWeather();
      this.left = Math.round(between(this.chance, this.weather.waves));
    }
    this.left--;
    const { weather, chance } = this, from = this.turns[this.turns.length - 1];
    const crest = { x: from.x + between(chance, weather.length), h: between(chance, weather.height), weather };
    this.turns.push(crest, { x: crest.x + between(chance, weather.length), h: between(chance, [-TROUGHS, TROUGHS]), weather });
    this.onCrest(crest);
  }

  /** Never the same twice running, which would read as no change at all. */
  nextWeather() {
    const others = weathers.filter(weather => weather !== this.weather);
    let at = this.chance() * others.reduce((sum, { likely }) => sum + likely, 0);
    return others.find(({ likely }) => (at -= likely) < 0) ?? others[0];
  }

  /** The turn before `x` and the one after it. @param {number} x @returns {[Turn, Turn]} */
  around(x) {
    const { turns } = this;
    while (this.near > 0 && turns[this.near].x > x) this.near--;
    while (this.near < turns.length - 2 && turns[this.near + 1].x <= x) this.near++;
    return [turns[this.near], turns[this.near + 1]];
  }

  /** How high the water stands. @param {number} x */
  height(x) {
    const [a, b] = this.around(x);
    return a.h + (b.h - a.h) * (1 - Math.cos(Math.PI * clamp((x - a.x) / (b.x - a.x)))) / 2;
  }

  /** How steeply it rises. @param {number} x */
  slope(x) {
    const [a, b] = this.around(x), long = b.x - a.x;
    return (b.h - a.h) * Math.PI / long * Math.sin(Math.PI * clamp((x - a.x) / long)) / 2;
  }

  /** @param {number} x */
  weatherAt(x) {
    return this.around(x)[1].weather;
  }
}

/** @param {number} t */
const clamp = t => Math.min(1, Math.max(0, t));
