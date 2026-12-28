// The fields the AI can build on, in every sector of the world there is land in (see sectors.js): hexagons
// standing on a corner, row by row from the north. Every other row is set half a field to the east. How
// large they are in the world is up to the sector.

import { FIRST, landOf, sectors } from './sectors.js';

/** @typedef {'mountains' | 'desert' | 'plains' | 'farmland' | 'forest' | 'jungle' | 'taiga' | 'tundra' | 'ice' | 'sea'} Terrain */

/** How many people live on a field, from hardly any to a great many. @typedef {0 | 1 | 2 | 3 | 4} People */

/**
 * What a field is like: its name in English, from which its id is made, and in German, its terrain,
 * its people, and what it yields (see yields.js).
 * @typedef {[string, string, Terrain, People, string[]]} Ground
 */

/**
 * The land of a sector.
 * @typedef {object} Land
 * @property {string} home  the id of the field the sector begins with, and that its power has to get to
 * @property {number} size  how many times as large as in the first sector all is there that is built on it, lies
 *   between its fields or lives there: what it costs, gives and needs, and the resistance it wakes
 * @property {{ first: number, farther: number }} [price]  what a field costs of steel and as much again of concrete,
 *   where hardly anybody lives: the first one, and how many times more every step from there; none for a sector
 *   beyond the first, as those all cost the same (see `beyond` in sectors.js)
 * @property {{ from: number, lands: (Ground | null)[] }[]} rows  where each begins, and its fields; null where there is water
 */

/** What each terrain is called. @type {Record<Terrain, import('../lang.js').Localized>} */
export const terrainNames = {
  mountains: { en: 'Mountains', de: 'Gebirge' },
  desert: { en: 'Desert', de: 'Wüste' },
  plains: { en: 'Plains', de: 'Prärie' },
  farmland: { en: 'Farmland', de: 'Ackerland' },
  forest: { en: 'Forest', de: 'Wald' },
  jungle: { en: 'Rainforest', de: 'Regenwald' },
  taiga: { en: 'Taiga', de: 'Taiga' },
  tundra: { en: 'Tundra', de: 'Tundra' },
  ice: { en: 'Ice', de: 'Eis' },
  sea: { en: 'Open sea', de: 'Offenes Meer' },
};

/** How many people a field has, in words. @type {Record<People, import('../lang.js').Localized>} */
export const peopleNames = {
  0: { en: 'hardly any people', de: 'fast menschenleer' },
  1: { en: 'sparsely populated', de: 'dünn besiedelt' },
  2: { en: 'populated', de: 'besiedelt' },
  3: { en: 'densely populated', de: 'dicht besiedelt' },
  4: { en: 'city of millions', de: 'Millionenstadt' },
};

/** The first land of its own, which the AI has to buy, and where its factory stands. */
export const HOME = landOf(FIRST).home;

/**
 * @typedef {object} Field
 * @property {string} id
 * @property {string} sector  the id of its sector
 * @property {import('../lang.js').Localized} name
 * @property {Terrain} terrain
 * @property {People} people
 * @property {string[]} yields
 * @property {number} x  where its middle is on the map of its sector, in widths of a field
 * @property {number} y
 * @property {string[]} neighbours  the ids of the fields it touches
 */

/** Where the middle of a place is, in widths of a field. @param {number} row @param {number} col */
export const placeOf = (row, col) => ({ x: col + Math.abs(row % 2) / 2, y: row * Math.sqrt(3) / 2 });

/** @param {string} name  in English */
const idOf = name => name.toLowerCase().replaceAll(' ', '-');

/** The fields of a sector. @param {string} sector @param {Land['rows']} rows @returns {Field[]} */
function fieldsIn(sector, rows) {
  /** @type {Map<string, string>} the id of the field at each place there is one, by row and place */
  const at = new Map(rows.flatMap(({ from, lands }, row) => lands.flatMap((land, i) => (land ? [[`${row}:${from + i}`, idOf(land[0])]] : []))));
  return rows.flatMap(({ from, lands }, row) => lands.flatMap((land, i) => {
    if (!land) return [];
    const [en, de, terrain, people, yields] = land;
    const col = from + i, shift = row % 2;
    const around = [[row, col - 1], [row, col + 1], [row - 1, col - 1 + shift], [row - 1, col + shift], [row + 1, col - 1 + shift], [row + 1, col + shift]];
    return [{
      id: idOf(en), sector, name: { en, de }, terrain, people, yields, ...placeOf(row, col),
      neighbours: around.flatMap(([r, c]) => at.get(`${r}:${c}`) ?? []),
    }];
  }));
}

/** The ids of the fields of each sector that has any, by its id. @type {Map<string, string[]>} */
export const fieldsOf = new Map();
/** @type {Map<string, Field>} */
export const fields = new Map();
for (const { id: sector, land } of sectors) {
  if (!land) continue;
  const there = fieldsIn(sector, land.rows);
  fieldsOf.set(sector, there.map(({ id }) => id));
  for (const field of there) {
    if (fields.has(field.id)) throw new Error(`There are two fields "${field.id}".`);
    fields.set(field.id, field);
  }
  if (fields.get(land.home)?.sector !== sector) throw new Error(`Sector "${sector}" begins with "${land.home}", which is none of its fields.`);
}

/** @param {string} id */
export function fieldById(id) {
  const field = fields.get(id);
  if (!field) throw new Error(`The map has no field "${id}".`);
  return field;
}

/** The line between two fields, whichever way round they are named. @param {string} a @param {string} b */
export function lineId(a, b) {
  if (!fieldById(a).neighbours.includes(b)) throw new Error(`Fields "${a}" and "${b}" do not touch, so no line joins them.`);
  return [a, b].sort().join('|');
}

/** The two fields a line joins. @param {string} line  its id */
export function lineEnds(line) {
  const [a, b] = line.split('|');
  if (lineId(a, b) !== line) throw new Error(`"${line}" is not the id of a line.`);
  return [a, b];
}

/** Every line there can be, by its id. */
export const lineIds = [...new Set([...fields.values()].flatMap(({ id, neighbours }) => neighbours.map(other => lineId(id, other))))].sort();
