// The USA in hexagons of about 500 km, standing on a corner, row by row from the north. Every other
// row is set half a field to the east. A field's id is its row and its place in it.

/** Where each row begins, and what its fields are called; null where there is no land. @type {{ from: number, names: (string | null)[] }[]} */
const rows = [
  { from: -4, names: ['Washington', 'Idaho', 'Montana', 'North Dakota', 'Minnesota', 'Wisconsin', null, null, 'Maine'] },
  { from: -5, names: ['Oregon', 'Ost-Oregon', 'Yellowstone', 'Wyoming', 'Nebraska', 'Iowa', 'Michigan', 'Pennsylvania', 'New York'] },
  { from: -4, names: ['Nevada', 'Utah', 'Colorado', 'Kansas', 'Missouri', 'Illinois', 'Ohio', 'Virginia'] },
  { from: -5, names: ['Kalifornien', 'Mojave-Wüste', 'Arizona', 'New Mexico', 'Oklahoma', 'Arkansas', 'Tennessee', 'Carolina'] },
  { from: -3, names: ['Sonora-Wüste', 'El Paso', 'Texas', 'Osttexas', 'Louisiana', 'Georgia'] },
  { from: -1, names: ['Südtexas', null, null, 'Florida'] },
];

/**
 * @typedef {object} Field
 * @property {string} id
 * @property {string} name
 * @property {number} x  where its middle is, in widths of a field
 * @property {number} y
 * @property {string[]} neighbours  the ids of the fields it touches
 */

/** @param {number} row @param {number} col */
const idOf = (row, col) => `${row}:${col}`;

/** @type {Map<string, Field>} */
export const fields = new Map(rows.flatMap(({ from, names }, row) => names.flatMap((name, i) => {
  if (!name) return [];
  const col = from + i;
  const shift = row % 2;
  const around = [[row, col - 1], [row, col + 1], [row - 1, col - 1 + shift], [row - 1, col + shift], [row + 1, col - 1 + shift], [row + 1, col + shift]];
  return [[idOf(row, col), {
    id: idOf(row, col), name, x: col + shift / 2, y: row * Math.sqrt(3) / 2, neighbours: around.map(([r, c]) => idOf(r, c)),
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
