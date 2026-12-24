// The USA in hexagons of about 500 km, standing on a corner, row by row from the north. Every other
// row is set half a field to the east. A field's id is its row and its place in it.

/** @typedef {'mountains' | 'desert' | 'plains' | 'farmland' | 'forest'} Terrain */

/** How many people live on a field, from hardly any to a great many. @typedef {0 | 1 | 2 | 3 | 4} People */

/** What a field is like: its name, its terrain, its people, and what it yields (see yields.js). @typedef {[string, Terrain, People, string[]]} Land */

/** Where each row begins, and its fields; null where there is water. @type {{ from: number, lands: (Land | null)[] }[]} */
const rows = [
  { from: -4, lands: [
    ['Washington', 'forest', 2, ['water']],
    ['Idaho', 'mountains', 1, ['water']],
    ['Montana', 'mountains', 0, ['copper', 'coal']],
    ['North Dakota', 'plains', 0, ['oil', 'wind']],
    ['Minnesota', 'forest', 2, ['iron']],
    ['Wisconsin', 'forest', 2, ['sand']],
    null,
    null,
    ['Maine', 'forest', 1, ['wind']],
  ] },
  { from: -5, lands: [
    ['Oregon', 'forest', 2, ['water', 'wind']],
    ['Ost-Oregon', 'desert', 0, ['lithium']],
    ['Yellowstone', 'mountains', 0, []],
    ['Wyoming', 'plains', 0, ['coal', 'uranium', 'wind']],
    ['Nebraska', 'farmland', 1, ['wind']],
    ['Iowa', 'farmland', 2, ['wind', 'limestone']],
    ['Michigan', 'forest', 3, ['iron', 'copper']],
    ['Pennsylvania', 'forest', 3, ['coal', 'limestone']],
    ['New York', 'forest', 4, ['water']],
  ] },
  { from: -4, lands: [
    ['Nevada', 'desert', 1, ['lithium', 'sun']],
    ['Utah', 'desert', 1, ['iron', 'coal', 'limestone', 'sand']],
    ['Colorado', 'mountains', 2, ['uranium']],
    ['Kansas', 'farmland', 1, ['oil', 'wind']],
    ['Missouri', 'farmland', 2, ['iron', 'limestone']],
    ['Illinois', 'farmland', 4, ['coal']],
    ['Ohio', 'farmland', 3, ['coal', 'limestone']],
    ['Virginia', 'forest', 3, ['uranium']],
  ] },
  { from: -5, lands: [
    ['Kalifornien', 'plains', 4, ['sun', 'limestone']],
    ['Mojave-Wüste', 'desert', 0, ['sun', 'sand']],
    ['Arizona', 'desert', 1, ['copper', 'sun']],
    ['New Mexico', 'desert', 1, ['uranium', 'sun']],
    ['Oklahoma', 'plains', 2, ['oil', 'wind']],
    ['Arkansas', 'forest', 1, ['lithium']],
    ['Tennessee', 'forest', 2, ['coal', 'water']],
    ['Carolina', 'forest', 2, ['lithium']],
  ] },
  { from: -3, lands: [
    ['Sonora-Wüste', 'desert', 0, ['copper', 'sun']],
    ['El Paso', 'desert', 2, ['sun']],
    ['Texas', 'plains', 3, ['oil', 'wind']],
    ['Osttexas', 'forest', 3, ['oil', 'coal']],
    ['Louisiana', 'forest', 2, ['oil']],
    ['Georgia', 'forest', 3, ['limestone']],
  ] },
  { from: -1, lands: [
    ['Südtexas', 'plains', 1, ['oil', 'uranium', 'wind']],
    null,
    null,
    ['Florida', 'forest', 3, ['sun']],
  ] },
];

/** The places round it that are land of other countries, as row and place. @type {[number, number][]} */
const others = [
  ...[-1, -2, -3, -4].flatMap(row => Array.from({ length: 10 }, (_, i) => /** @type {[number, number]} */ ([row, i - 5]))),
  [0, 5], [4, -4], [5, -4], [5, -3], [5, -2], [6, -3], [6, -2], [6, -1], [7, -3], [7, -2],
];

/** The Great Lakes, likewise. @type {[number, number][]} */
const waters = [[0, 2], [0, 3]];

/**
 * @typedef {object} Field
 * @property {string} id
 * @property {string} name
 * @property {Terrain} terrain
 * @property {People} people
 * @property {string[]} yields
 * @property {number} x  where its middle is, in widths of a field
 * @property {number} y
 * @property {string[]} neighbours  the ids of the fields it touches
 */

/** @param {number} row @param {number} col */
const idOf = (row, col) => `${row}:${col}`;

/** Where the middle of a place is, in widths of a field. @param {number} row @param {number} col */
const placeOf = (row, col) => ({ x: col + Math.abs(row % 2) / 2, y: row * Math.sqrt(3) / 2 });

export const abroad = others.map(([row, col]) => placeOf(row, col));
export const lakes = waters.map(([row, col]) => placeOf(row, col));

/** @type {Map<string, Field>} */
export const fields = new Map(rows.flatMap(({ from, lands }, row) => lands.flatMap((land, i) => {
  if (!land) return [];
  const [name, terrain, people, yields] = land;
  const col = from + i;
  const shift = row % 2;
  const around = [[row, col - 1], [row, col + 1], [row - 1, col - 1 + shift], [row - 1, col + shift], [row + 1, col - 1 + shift], [row + 1, col + shift]];
  return [[idOf(row, col), {
    id: idOf(row, col), name, terrain, people, yields, ...placeOf(row, col), neighbours: around.map(([r, c]) => idOf(r, c)),
  }]];
})));
for (const field of fields.values()) field.neighbours = field.neighbours.filter(id => fields.has(id));

/** @param {string} name */
export function fieldNamed(name) {
  const found = [...fields.values()].find(field => field.name === name);
  if (!found) throw new Error(`The map has no field "${name}".`);
  return found;
}

/** The line between two fields, whichever way round they are named. @param {string} a @param {string} b */
export function lineId(a, b) {
  if (!fields.get(a)?.neighbours.includes(b)) throw new Error(`Fields ${a} and ${b} do not touch, so no line joins them.`);
  return [a, b].sort().join('|');
}
