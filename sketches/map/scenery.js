// What grows and stands on a field, drawn round its middle. The colours are the page's (see tiles.css),
// so that the same land can be shown by day and by night.

/** @typedef {import('./fields.js').Field} Field */
/** @typedef {{ x: number, y: number }} Point */
/** @typedef {() => number} Chance  a number from zero up to one, always the same ones for the same field */

/** @param {string} seed @returns {Chance} */
function chanceOf(seed) {
  let state = [...seed].reduce((hash, letter) => Math.imul(hash ^ letter.charCodeAt(0), 16777619), 2166136261) >>> 0;
  return () => {
    state = (state + 0x6D2B79F5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number} value */
const n = value => +value.toFixed(1);
/** @param {string} kind @param {...Point} points */
const shape = (kind, ...points) => `<path class="${kind}" d="M${points.map(p => `${n(p.x)} ${n(p.y)}`).join('L')}Z"/>`;

/**
 * Places spread over the field, none too near another, from the back to the front.
 * @param {Chance} chance @param {number} apart @param {(p: Point) => boolean} isFree
 */
function spread(chance, apart, isFree) {
  /** @type {Point[]} */
  const found = [];
  for (let tries = 0; tries < 260; tries++) {
    const p = { x: (chance() - .5) * 100, y: (chance() - .5) * 116 };
    if (isFree(p) && found.every(q => Math.hypot(p.x - q.x, (p.y - q.y) * 1.3) > apart)) found.push(p);
  }
  return found.sort((p, q) => p.y - q.y);
}

/** @param {Point} foot @param {number} wide @param {number} tall @param {Chance} chance */
function peak({ x, y }, wide, tall, chance) {
  const top = { x: x + (chance() - .5) * wide * .2, y: y - tall };
  const [left, right] = [{ x: x - wide / 2, y }, { x: x + wide / 2, y }];
  const fold = { x: x + wide * .1, y };
  /** @param {Point} end @param {number} part */
  const down = (end, part) => ({ x: top.x + (end.x - top.x) * part, y: top.y + (end.y - top.y) * part });
  return shape('rock-lit', top, left, fold) + shape('rock-shade', top, fold, right)
    + shape('snow', top, down(left, .34), down({ x: x - wide * .12, y }, .26), down(fold, .4), down({ x: x + wide * .3, y }, .27), down(right, .32));
}

/** @param {Point} foot @param {number} tall */
const tree = ({ x, y }, tall) => shape('tree', { x, y: y - tall }, { x: x - tall * .36, y }, { x: x + tall * .36, y })
  + shape('tree-shade', { x, y: y - tall }, { x: x + tall * .06, y }, { x: x + tall * .36, y });

/** @param {Point} foot @param {number} wide @param {number} tall */
const mesa = ({ x, y }, wide, tall) => shape('mesa', { x: x - wide / 2, y }, { x: x - wide * .33, y: y - tall }, { x: x + wide * .3, y: y - tall }, { x: x + wide / 2, y })
  + shape('mesa-shade', { x: x + wide * .08, y }, { x: x + wide * .12, y: y - tall }, { x: x + wide * .3, y: y - tall }, { x: x + wide / 2, y });

/** @param {Point} middle @param {number} wide */
const dune = ({ x, y }, wide) => `<path class="dune" d="M${n(x - wide / 2)} ${n(y)}Q${n(x - wide * .1)} ${n(y - wide * .34)} ${n(x + wide * .12)} ${n(y - wide * .06)}T${n(x + wide / 2)} ${n(y)}"/>`;

/** @param {Point} foot */
const tuft = ({ x, y }) => `<path class="tuft" d="M${n(x)} ${n(y)}l-3-5M${n(x)} ${n(y)}v-6.5M${n(x)} ${n(y)}l3-5"/>`;

/** Fields as they are seen from the air: strips, and rounds where the watering goes about a well. @param {Chance} chance */
function crops(chance) {
  const step = 24;
  let drawn = '';
  for (let x = -72; x < 72; x += step) for (let y = -72; y < 72; y += step) {
    const kind = Math.floor(chance() * 4);
    drawn += `<rect class="crop crop-${kind}" x="${x}" y="${y}" width="${step - 1.6}" height="${step - 1.6}"/>`;
    if (chance() < .3) drawn += `<circle class="crop crop-${(kind + 1 + Math.floor(chance() * 3)) % 4}" cx="${x + step / 2 - .8}" cy="${y + step / 2 - .8}" r="${step / 2 - 2}"/>`;
  }
  return `<g transform="rotate(${n(-14 + chance() * 28)})">${drawn}</g>`;
}

/** @type {Record<import('./fields.js').Terrain, (chance: Chance, isFree: (p: Point) => boolean) => string>} */
const lands = {
  mountains: chance => spread(chance, 23, () => true).map(p => peak(p, 32 + chance() * 12, 24 + chance() * 16, chance)).join(''),
  desert: (chance, isFree) => spread(chance, 25, () => true).map(p => (chance() < .4 && isFree(p) && Math.abs(p.x) < 34 ? mesa(p, 24 + chance() * 10, 9 + chance() * 6) : dune(p, 22 + chance() * 14))).join(''),
  plains: (chance, isFree) => spread(chance, 14, isFree).map(tuft).join(''),
  farmland: crops,
  forest: (chance, isFree) => spread(chance, 11, isFree).map(p => tree(p, 13 + chance() * 6)).join(''),
};

/** The widths and heights of the houses in a place, by how many live there. @type {Record<import('./fields.js').People, [number, number][]>} */
const towns = {
  0: [],
  1: [[7, 6], [7, 9], [6, 6]],
  2: [[7, 8], [7, 15], [8, 11], [7, 7]],
  3: [[7, 9], [7, 17], [8, 25], [7, 14], [8, 19], [7, 8]],
  4: [[6, 10], [7, 19], [7, 28], [6, 17], [8, 36], [7, 24], [7, 30], [6, 14], [6, 9]],
};
/** Where the houses stand, below the middle of the field being for what the field yields. */
const STREET = 6;

/** @param {Field} field @param {Chance} chance */
function town({ people }, chance) {
  const houses = towns[people];
  const wide = houses.reduce((sum, [w]) => sum + w + 1, -1);
  let x = -wide / 2;
  const drawn = houses.map(([w, h], i) => {
    const left = x;
    x += w + 1;
    let windows = '';
    for (let y = STREET - h + 2.5; y < STREET - 2.5; y += 3.6) for (const at of [left + 1.4, left + w - 3]) {
      if (chance() < .78) windows += `<rect class="window" x="${n(at)}" y="${n(y)}" width="1.6" height="1.9"/>`;
    }
    return `<rect class="house house-${i % 3}" x="${n(left)}" y="${STREET - h}" width="${w}" height="${h}"/>${windows}`;
  }).join('');
  const glow = people > 0 ? `<ellipse class="glow-${people > 2 ? 'big' : 'small'}" fill="url(#light)" cx="0" cy="${STREET - 8}" rx="${n(wide * .5 + 20)}" ry="${n(wide * .3 + 18)}"/>` : '';
  return glow + drawn;
}

/** All that is on a field, but for what it yields. @param {Field} field */
export function scenery(field) {
  const chance = chanceOf(field.name);
  const hasTown = field.people > 0;
  /** Whether a place keeps clear of the town and of what the field yields. @param {Point} p */
  const isFree = p => !(hasTown && Math.abs(p.x) < 16 + field.people * 5 && p.y > -14 && p.y < STREET + 3)
    && !(field.yields.length > 0 && Math.abs(p.x) < 10 + field.yields.length * 10 && p.y > STREET && p.y < 46);
  return lands[field.terrain](chance, isFree) + town(field, chance);
}
