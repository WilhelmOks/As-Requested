// The towns: where they stand, and their houses and towers, seen at the same slant and in the same light
// as the land they stand on (see tools/landscape/relief.js). The colours are the page's (see css/map.css).

import { fieldById, fields, fieldsOf } from '../../data/fields.js';
import { chanceOf } from '../../game/chance.js';
import { LIGHT, middle, RISE, WORLD } from './measure.js';
import { cities } from './world-shapes.js';

/** @typedef {import('../../game/chance.js').Chance} Chance */
/** @typedef {import('../../data/fields.js').People} People */

/** @typedef {{ reach: number, tall: number, towers: number }} Build  how far a town reaches to either side, how high its towers are, and how many of its houses are towers */

/** How a town on a field is built, by how many live there. @type {Record<People, Build>} */
const onFields = {
  0: { reach: 0, tall: 0, towers: 0 },
  1: { reach: 9, tall: 0, towers: 0 },
  2: { reach: 13, tall: 8, towers: .35 },
  3: { reach: 18, tall: 17, towers: .6 },
  4: { reach: 23, tall: 28, towers: .75 },
};
/** The same on the map of the world, where there is less room. @type {Record<People, Build>} */
export const onWorld = {
  0: { reach: 0, tall: 0, towers: 0 },
  1: { reach: 6, tall: 0, towers: 0 },
  2: { reach: 8.5, tall: 6, towers: .35 },
  3: { reach: 11.5, tall: 12, towers: .6 },
  4: { reach: 15, tall: 20, towers: .75 },
};

/** Where a town stands, from the middle of its field: above what the field yields. */
const USUAL = /** @type {[number, number]} */ ([0, -12]);
/** Where one stands that would otherwise be in a river or on a mountain. @type {Record<string, [number, number]>} */
const beside = {
  washington: [10, -18], idaho: [-24, -2], minnesota: [-22, -6], maine: [-18, -28], oregon: [-18, -12],
  nebraska: [6, -16], michigan: [10, -5], pennsylvania: [-22, -5], 'new-york': [20, -22], colorado: [24, -28],
  missouri: [-2, -4], ohio: [-4, -8], virginia: [-6, -5], california: [2, -8], 'new-mexico': [24, -8],
  oklahoma: [0, -4], 'el-paso': [-24, -12], texas: [2, -30], louisiana: [-20, -28],
  'british-columbia': [2, -30], alberta: [11, -14], saskatchewan: [14, -24],
  'southern-mexico': [-12, -30], 'central-america': [-33, -16], colombia: [18, -3], venezuela: [-12, -28], peru: [-22, -20], amazon: [0, -25],
  bolivia: [34, -26], bahia: [-10, -14], atacama: [20, -14], 'gran-chaco': [12, -14], 'sao-paulo': [-12, -32],
  moscow: [18, -17], 'northern-russia': [-28, -4], 'southern-russia': [26, -20], volga: [-26, -20], 'western-siberia': [28, -14], yakutia: [-14, -22],
  baikal: [-8, -40], amur: [2, -28], primorye: [-22, -12],
  dzungaria: [12, -14], manchuria: [12, -18], kashgar: [11, -40], korea: [32, 9], japan: [25, -2], sichuan: [-14, -2], shanghai: [2, -16], yunnan: [10, -30], guangdong: [12, -6],
  'northern-pakistan': [-20, -14], 'northern-india': [-4, -10], nepal: [2, -18], assam: [2, -32], mumbai: [4, -6], bengal: [8, -16], thailand: [22, -14], vietnam: [16, -12],
  philippines: [-27, -34], malaysia: [1, 7], 'northern-borneo': [-14, 2], sumatra: [-41, -14], sulawesi: [-7, 0], java: [24, -8],
  'new-guinea': [-24, -12], 'new-south-wales': [6, -12], perth: [-27, -18], victoria: [-7, -2], sydney: [-30, -26], 'new-zealand': [28, -18],
  morocco: [16, 6], libya: [-6, -4], egypt: [22, -10], senegal: [22, -12], eritrea: [-10, 0], 'south-sudan': [6, -14], gabon: [6, -18], zambia: [0, -20], madagascar: [-6, 8],
  finland: [2, -14], britain: [14, 12], denmark: [10, -4], baltic: [16, -12], germany: [4, -24], portugal: [10, -8], 'southern-france': [-6, -12],
  'northern-italy': [0, -28], balkans: [-2, -20], romania: [-12, -22], 'southern-italy': [18, -34], greece: [-10, -18],
};
for (const id of Object.keys(beside)) if (!fields.has(id)) throw new Error(`There is no field "${id}" for a town to stand in.`);

/** @typedef {Build & { id: string, x: number, y: number, glows: number }} Town  glows: how far beyond its houses its light goes; x, y: its middle on the map */

/** The town on a field where people live. @param {string} id @returns {Town} */
export function townOn(id) {
  const { x, y } = middle(id), [east, south] = beside[id] ?? USUAL;
  return { id, x: x + east, y: y + south, glows: 15, ...onFields[fieldById(id).people] };
}

/** The towns on a map. @param {string} map  the id of a sector, or that of the world @returns {Town[]} */
export function townsOn(map) {
  if (map === WORLD) return cities.map(([x, y, people], i) => ({ id: `${WORLD}-${i}`, x, y, glows: 7, ...onWorld[/** @type {People} */ (people)] }));
  return (fieldsOf.get(map) ?? []).filter(id => fieldById(id).people > 0).map(townOn);
}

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
function drawTown({ id, x, y, reach, tall, towers, glows }) {
  const chance = chanceOf(id);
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
  return `<g class="town" data-town="${id}"><ellipse class="lamplight" cx="${n(x)}" cy="${n(y)}" rx="${n(reach * 1.5 + glows)}" ry="${n(reach * 1.1 + glows * .9)}"/><path class="shade" d="${shadows}"/>${built}</g>`;
}

/** The towns on a map, from the back to the front. @param {string} map */
export const drawTowns = map => townsOn(map).sort((p, q) => p.y - q.y).map(drawTown).join('');
