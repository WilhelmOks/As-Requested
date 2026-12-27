// The towns: where they stand, and their houses and towers, seen at the same slant and in the same light
// as the land they stand on (see landscape/relief.js). The colours are the page's (see tiles.css).

import { chanceOf } from '../../js/game/chance.js';
import { fields } from './fields.js';
import { LIGHT, middle, RISE } from './measure.js';

/** @typedef {import('../../js/game/chance.js').Chance} Chance */

/** How a town is built, by how many live there: how far it reaches to either side, how high its towers are, and how many of its houses are towers. @type {Record<import('./fields.js').People, { reach: number, tall: number, towers: number }>} */
const builds = {
  0: { reach: 0, tall: 0, towers: 0 },
  1: { reach: 9, tall: 0, towers: 0 },
  2: { reach: 13, tall: 8, towers: .35 },
  3: { reach: 18, tall: 17, towers: .6 },
  4: { reach: 23, tall: 28, towers: .75 },
};

/** Where a town stands, from the middle of its field: above what the field yields. */
const USUAL = /** @type {[number, number]} */ ([0, -12]);
/** Where one stands that would otherwise be in a river or on a mountain. @type {Record<string, [number, number]>} */
const beside = {
  'Washington': [10, -18], 'Idaho': [-24, -2], 'Minnesota': [-22, -6], 'Maine': [-18, -28], 'Oregon': [-18, -12],
  'Nebraska': [6, -16], 'Michigan': [10, -5], 'Pennsylvania': [-22, -5], 'New York': [20, -22], 'Colorado': [24, -28],
  'Missouri': [-2, -4], 'Ohio': [-4, -8], 'Virginia': [-6, -5], 'Kalifornien': [2, -8], 'New Mexico': [24, -8],
  'Oklahoma': [0, -4], 'El Paso': [-24, -12], 'Texas': [2, -30], 'Louisiana': [-20, -28],
};
for (const name of Object.keys(beside)) if (![...fields.values()].some(field => field.name === name)) throw new Error(`There is no field "${name}" for a town to stand in.`);

/** @typedef {{ id: string, x: number, y: number, reach: number }} Town  its middle on the map, and how far it reaches */

/** @type {Town[]} */
export const towns = [...fields.values()].filter(field => field.people > 0).map(field => {
  const { x, y } = middle(field.id), [east, south] = beside[field.name] ?? USUAL;
  return { id: field.id, x: x + east, y: y + south, reach: builds[field.people].reach };
});

/** How many colours of walls there are for towers and for houses. */
const TOWER_WALLS = 4, HOUSE_WALLS = 3;
/** How far apart the streets are, from front to front. */
const STREET = 5.8;
/** Where the shadow of a thing falls for each unit it is high. */
const SHADE = { x: -LIGHT[0] / LIGHT[2], y: -LIGHT[1] / LIGHT[2] };

/** @param {number} value */
const n = value => +value.toFixed(2);
/** @param {...[number, number]} points */
const path = (...points) => `M${points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L')}Z`;

/** The shadow on the ground of a block with its front at y. @param {number} x @param {number} y @param {number} wide @param {number} deep @param {number} tall */
function shadow(x, y, wide, deep, tall) {
  const [sx, sy] = [SHADE.x * tall, SHADE.y * tall];
  return path([x, y], [x + sx, y + sy], [x + wide + sx, y + sy], [x + wide + sx, y - deep + sy], [x + wide, y - deep], [x + wide, y]);
}

/** @param {number} x @param {number} y  its front @param {number} tall @param {Chance} chance */
function house(x, y, wide, tall, chance) {
  const deep = 3.8, wall = tall * RISE, ridge = deep / 2 + (tall + 1.9) * RISE;
  const door = x + wide * (.3 + chance() * .3);
  return `<path class="wall-house-${Math.floor(chance() * HOUSE_WALLS)}" d="${path([x, y], [x, y - wall], [x + wide, y - wall], [x + wide, y])}"/>`
    + `<path class="window${chance() < .7 ? ' is-lit' : ''}" d="M${n(door)} ${n(y - wall * .8)}h.9v1h-.9zm1.6 0h.9v1h-.9z"/>`
    + `<path class="roof" d="${path([x - .4, y - wall + .5], [x + .2, y - ridge], [x + wide - .2, y - ridge], [x + wide + .4, y - wall + .5])}"/>`
    + `<path class="side" d="${path([x - .4, y - wall + .5], [x + .2, y - ridge], [x + wide - .2, y - ridge], [x + wide + .4, y - wall + .5], [x + wide, y - wall + .5], [x + wide, y], [x, y], [x, y - wall + .5])}"/>`;
}

/** @param {number} x @param {number} y  its front @param {number} wide @param {number} deep @param {number} tall @param {Chance} chance */
function tower(x, y, wide, deep, tall, chance) {
  const up = tall * RISE, kind = Math.floor(chance() * TOWER_WALLS);
  const across = Math.floor((wide - .7) / 1.35), left = x + (wide - across * 1.35 + .5) / 2;
  let lit = '', dark = '';
  for (let row = y - up + 1; row < y - 1.4; row += 1.9) for (let i = 0; i < across; i++) {
    const pane = `M${n(left + i * 1.35)} ${n(row)}h.85v1.1h-.85z`;
    if (chance() < .62) lit += pane; else dark += pane;
  }
  return `<rect class="wall-${kind}" x="${n(x)}" y="${n(y - up - .4)}" width="${n(wide)}" height="${n(up + .4)}" rx=".5"/>`
    + (dark ? `<path class="window" d="${dark}"/>` : '') + (lit ? `<path class="window is-lit" d="${lit}"/>` : '')
    + `<rect class="side" x="${n(x)}" y="${n(y - up - .4)}" width="${n(wide)}" height="${n(up + .4)}" rx=".5"/>`
    + `<rect class="top-${kind}" x="${n(x)}" y="${n(y - up - deep)}" width="${n(wide)}" height="${n(deep)}" rx=".6"/>`
    + `<rect class="hatch" x="${n(x + wide * .25)}" y="${n(y - up - deep * .72)}" width="${n(wide * .3)}" height="${n(deep * .34)}" rx=".3"/>`;
}

/** @param {Town} town */
function drawTown({ id, x, y, reach }) {
  const { name, people } = /** @type {import('./fields.js').Field} */ (fields.get(id));
  const { tall, towers } = builds[people], chance = chanceOf(name);
  let shadows = '', built = '';
  const rows = Math.max(1, Math.round(reach * 1.3 / STREET));
  for (let row = 0; row <= rows; row++) {
    const south = (row / rows - .5) * reach * 1.3, half = reach * Math.sqrt(1 - (south / (reach * .78)) ** 2);
    for (let east = -half + chance() * 2; east < half - 3;) {
      const off = Math.min(1, Math.hypot(east + 2.5, south * 1.3) / reach);
      const isTower = chance() < towers * 1.5 * (1 - off * .85);
      const wide = isTower ? 4.6 + chance() * 2.2 : 4 + chance() * 1.4, high = isTower ? 4 + tall * (1 - off) ** .8 * (.55 + .45 * chance()) : 2 + chance() * .8;
      const at = { x: x + east, y: y + south + 2 + (chance() - .5) };
      if (chance() < .92) {
        shadows += shadow(at.x, at.y, wide, 3.8, high);
        built += isTower ? tower(at.x, at.y, wide, 3.8, high, chance) : house(at.x, at.y, wide, high, chance);
      }
      east += wide + 1 + chance() * .8;
    }
  }
  return `<ellipse class="lamplight" cx="${n(x)}" cy="${n(y)}" rx="${n(reach * 1.5 + 16)}" ry="${n(reach * 1.1 + 14)}"/><path class="shade" d="${shadows}"/>${built}`;
}

/** All the towns, from the back to the front. */
export const drawTowns = () => [...towns].sort((p, q) => p.y - q.y).map(drawTown).join('');
