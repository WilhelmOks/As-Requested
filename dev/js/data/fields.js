// The land the AI can build on: the USA in hexagons of about 500 km, standing on a corner, row by row
// from the north. Every other row is set half a field to the east.

/** @typedef {'mountains' | 'desert' | 'plains' | 'farmland' | 'forest'} Terrain */

/** How many people live on a field, from hardly any to a great many. @typedef {0 | 1 | 2 | 3 | 4} People */

/**
 * What a field is like: its name in English, from which its id is made, and in German, its terrain,
 * its people, and what it yields (see yields.js).
 * @typedef {[string, string, Terrain, People, string[]]} Land
 */

/** Where each row begins, and its fields; null where there is water. @type {{ from: number, lands: (Land | null)[] }[]} */
const rows = [
  { from: -4, lands: [
    ['Washington', 'Washington', 'forest', 2, ['water']],
    ['Idaho', 'Idaho', 'mountains', 1, ['water']],
    ['Montana', 'Montana', 'mountains', 0, ['coal', 'copper']],
    ['North Dakota', 'North Dakota', 'plains', 0, ['oil', 'wind']],
    ['Minnesota', 'Minnesota', 'forest', 2, ['iron-ore']],
    ['Wisconsin', 'Wisconsin', 'forest', 2, ['sand']],
    null,
    null,
    ['Maine', 'Maine', 'forest', 1, ['wind']],
  ] },
  { from: -5, lands: [
    ['Oregon', 'Oregon', 'forest', 2, ['water', 'wind']],
    ['Eastern Oregon', 'Ost-Oregon', 'desert', 0, ['lithium']],
    ['Yellowstone', 'Yellowstone', 'mountains', 0, []],
    ['Wyoming', 'Wyoming', 'plains', 0, ['coal', 'uranium', 'wind']],
    ['Nebraska', 'Nebraska', 'farmland', 1, ['wind']],
    ['Iowa', 'Iowa', 'farmland', 2, ['limestone', 'wind']],
    ['Michigan', 'Michigan', 'forest', 3, ['iron-ore', 'copper']],
    ['Pennsylvania', 'Pennsylvania', 'forest', 3, ['coal', 'limestone']],
    ['New York', 'New York', 'forest', 4, ['water']],
  ] },
  { from: -4, lands: [
    ['Nevada', 'Nevada', 'desert', 1, ['lithium', 'sun']],
    ['Utah', 'Utah', 'desert', 1, ['iron-ore', 'coal', 'limestone', 'sand']],
    ['Colorado', 'Colorado', 'mountains', 2, ['uranium']],
    ['Kansas', 'Kansas', 'farmland', 1, ['oil', 'wind']],
    ['Missouri', 'Missouri', 'farmland', 2, ['iron-ore', 'limestone']],
    ['Illinois', 'Illinois', 'farmland', 4, ['coal']],
    ['Ohio', 'Ohio', 'farmland', 3, ['coal', 'limestone']],
    ['Virginia', 'Virginia', 'forest', 3, ['uranium']],
  ] },
  { from: -5, lands: [
    ['California', 'Kalifornien', 'plains', 4, ['limestone', 'sun']],
    ['Mojave Desert', 'Mojave-Wüste', 'desert', 0, ['sand', 'sun']],
    ['Arizona', 'Arizona', 'desert', 1, ['copper', 'sun']],
    ['New Mexico', 'New Mexico', 'desert', 1, ['uranium', 'sun']],
    ['Oklahoma', 'Oklahoma', 'plains', 2, ['oil', 'wind']],
    ['Arkansas', 'Arkansas', 'forest', 1, ['lithium']],
    ['Tennessee', 'Tennessee', 'forest', 2, ['coal', 'water']],
    ['Carolina', 'Carolina', 'forest', 2, ['lithium']],
  ] },
  { from: -3, lands: [
    ['Sonoran Desert', 'Sonora-Wüste', 'desert', 0, ['copper', 'sand', 'sun']],
    ['El Paso', 'El Paso', 'desert', 2, ['sun']],
    ['Texas', 'Texas', 'plains', 3, ['oil', 'wind']],
    ['East Texas', 'Osttexas', 'forest', 3, ['coal', 'oil']],
    ['Louisiana', 'Louisiana', 'forest', 2, ['oil']],
    ['Georgia', 'Georgia', 'forest', 3, ['limestone']],
  ] },
  { from: -1, lands: [
    ['South Texas', 'Südtexas', 'plains', 1, ['oil', 'uranium', 'wind']],
    null,
    null,
    ['Florida', 'Florida', 'forest', 3, ['sun']],
  ] },
];

/** What each terrain is called. @type {Record<Terrain, import('../lang.js').Localized>} */
export const terrainNames = {
  mountains: { en: 'Mountains', de: 'Gebirge' },
  desert: { en: 'Desert', de: 'Wüste' },
  plains: { en: 'Plains', de: 'Prärie' },
  farmland: { en: 'Farmland', de: 'Ackerland' },
  forest: { en: 'Forest', de: 'Wald' },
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
export const HOME = 'utah';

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
 * @property {import('../lang.js').Localized} name
 * @property {Terrain} terrain
 * @property {People} people
 * @property {string[]} yields
 * @property {number} x  where its middle is, in widths of a field
 * @property {number} y
 * @property {string[]} neighbours  the ids of the fields it touches
 */

/** Where the middle of a place is, in widths of a field. @param {number} row @param {number} col */
const placeOf = (row, col) => ({ x: col + Math.abs(row % 2) / 2, y: row * Math.sqrt(3) / 2 });

export const abroad = others.map(([row, col]) => placeOf(row, col));
export const lakes = waters.map(([row, col]) => placeOf(row, col));

/** @param {string} name  in English */
const idOf = name => name.toLowerCase().replaceAll(' ', '-');

/** @type {Map<string, string>} the id of the field at each place there is one, by row and place */
const at = new Map(rows.flatMap(({ from, lands }, row) => lands.flatMap((land, i) => (land ? [[`${row}:${from + i}`, idOf(land[0])]] : []))));

/** @type {Map<string, Field>} */
export const fields = new Map(rows.flatMap(({ from, lands }, row) => lands.flatMap((land, i) => {
  if (!land) return [];
  const [en, de, terrain, people, yields] = land;
  const col = from + i, shift = row % 2;
  const around = [[row, col - 1], [row, col + 1], [row - 1, col - 1 + shift], [row - 1, col + shift], [row + 1, col - 1 + shift], [row + 1, col + shift]];
  return [[idOf(en), {
    id: idOf(en), name: { en, de }, terrain, people, yields, ...placeOf(row, col),
    neighbours: around.flatMap(([r, c]) => at.get(`${r}:${c}`) ?? []),
  }]];
})));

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
