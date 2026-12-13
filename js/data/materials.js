// What paint, hats and accessories are crafted from (see each style option's `recipe`). Each
// can be bought ready-made, one at a time, or once the workshop is set up made from raw supplies
// (see supplies.js) by its own `made` recipe, for less.

/**
 * What one go of making something takes, and how much it makes: one thing can need several
 * inputs, or several units of one, and one go can make several.
 * @typedef {object} Recipe
 * @property {Record<string, number>} uses  amounts by id: materials for a style option, raw supplies for a material
 * @property {number} makes
 */

/**
 * @typedef {object} Material
 * @property {string} id  key of its amount in the state's `materials`
 * @property {import('../lang.js').Localized} name
 * @property {number} price  what one costs bought ready-made
 * @property {Recipe} made   what making it in the workshop takes
 */

/** @type {Material[]} */
export const materials = [
  { id: 'red-paint', name: { en: 'Cherry red paint', de: 'Farbe Kirschrot' }, price: 3, made: { uses: { pigment: 2 }, makes: 1 } },
  { id: 'blue-paint', name: { en: 'Sky blue paint', de: 'Farbe Himmelblau' }, price: 4, made: { uses: { pigment: 3 }, makes: 1 } },
  { id: 'mint-paint', name: { en: 'Mint paint', de: 'Farbe Mintgrün' }, price: 5, made: { uses: { pigment: 4 }, makes: 1 } },
  { id: 'pink-paint', name: { en: 'Bubblegum paint', de: 'Farbe Kaugummirosa' }, price: 6, made: { uses: { pigment: 5 }, makes: 1 } },
  { id: 'lavender-paint', name: { en: 'Lavender paint', de: 'Farbe Lavendel' }, price: 8, made: { uses: { pigment: 6 }, makes: 1 } },
  { id: 'midnight-paint', name: { en: 'Midnight paint', de: 'Farbe Mitternachtsblau' }, price: 11, made: { uses: { pigment: 8 }, makes: 1 } },
  { id: 'gold-paint', name: { en: 'Gold paint', de: 'Goldfarbe' }, price: 20, made: { uses: { pigment: 12 }, makes: 1 } },
  { id: 'card', name: { en: 'Card', de: 'Karton' }, price: 2, made: { uses: { paper: 3 }, makes: 1 } },
  { id: 'yarn', name: { en: 'Yarn', de: 'Garn' }, price: 1.5, made: { uses: { 'raw-wool': 2 }, makes: 1 } },
  { id: 'fabric', name: { en: 'Fabric', de: 'Stoff' }, price: 2, made: { uses: { 'raw-wool': 3 }, makes: 1 } },
  { id: 'felt', name: { en: 'Felt', de: 'Filz' }, price: 1.5, made: { uses: { 'raw-wool': 2 }, makes: 1 } },
  { id: 'ribbon', name: { en: 'Ribbon', de: 'Band' }, price: 1.5, made: { uses: { 'raw-wool': 1 }, makes: 2 } },
  { id: 'wire', name: { en: 'Wire', de: 'Draht' }, price: 1, made: { uses: { metal: 1 }, makes: 2 } },
  { id: 'glass', name: { en: 'Glass', de: 'Glas' }, price: 1, made: { uses: { sand: 2 }, makes: 1 } },
  { id: 'gold-leaf', name: { en: 'Gold leaf', de: 'Blattgold' }, price: 3, made: { uses: { metal: 5 }, makes: 1 } },
];
