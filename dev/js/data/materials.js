// What hats and accessories are crafted from (see what each style option `uses`). Each can be bought
// ready-made, a `batchSize` at a time, or once the workshop is set up made from raw supplies (see
// supplies.js) by its own `made` recipe, for less. Each belongs to a `family`, and the machine that
// makes that family (see machines.js) makes it.
//
// What the AI builds with once it has land of its own is made by the same kind of recipe, by hand or by
// machines that only it has.
//
// Whatever belongs to a family is listed in one order all over the game, that of those machines: the
// materials here, the raw supplies by the material that first takes them, what improves the machines,
// the sets of packages, and within every recipe what it takes.

import { sparkle, tube } from './icon-parts.js';

/**
 * What one go of making a material takes, and how much it makes: one can need several inputs, or
 * several units of one, and one go can make several.
 * @typedef {object} Recipe
 * @property {Record<string, number>} uses  raw supplies, amounts by id
 * @property {number} makes
 */

/**
 * @typedef {object} Material
 * @property {string} id  key of its amount in the state's `materials`
 * @property {string} family  which material machine makes it
 * @property {import('../lang.js').Localized} name
 * @property {number} [price]  what one costs bought ready-made; none for one nobody sells
 * @property {number} batchSize  how many one purchase buys, and how many are made by hand at a time
 * @property {Recipe} made   what making it takes
 * @property {boolean} [builds]  whether the AI builds with it on its own land
 * @property {boolean} [fuel]  whether the AI has no use for it on its own land but to burn it
 * @property {string} icon   its picture beside its name (see js/ui/icon.js)
 */

/**
 * A flat slab seen from above at a slant, its top face first and then its two near edges.
 * @param {number} y  how far down the middle of its top face is
 * @param {number} thick  how thick it is
 * @param {string} top  the colour of its top
 * @param {string} side  the colour of its edges
 */
function slab(y, thick, top, side) {
  return `<path d="M3 ${y} L11 ${y + 4.5} V${y + 4.5 + thick} L3 ${y + thick} Z M11 ${y + 4.5} L21 ${y} V${y + thick} L11 ${y + 4.5 + thick} Z" fill="${side}"/>
    <path d="M3 ${y} L13 ${y - 4.5} L21 ${y} L11 ${y + 4.5} Z" fill="${top}"/>`;
}

/** What machines are made of, and mines and all else that has to hold. */
export const STEEL = 'steel';
/** What mines and power stations stand on. */
export const CONCRETE = 'concrete';

/** @type {Material[]} */
export const materials = [
  { id: 'yarn', family: 'fibre', name: { en: 'Yarn', de: 'Garn' }, price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 2 }, makes: 1 }, fuel: true,
    icon: `<circle cx="12" cy="12.5" r="7.5" fill="#E8737A"/>
      <path d="M6.2 8.8 Q11.5 12.5 16 6.6 M4.8 13 Q12 17.5 19 9.5 M7 18.2 Q13 19 19.4 13.6" stroke="#B9474F" stroke-width="1.1"/>
      <path d="M16.5 18.6 Q19 22 21.5 19.5"/>` },
  { id: 'fabric', family: 'fibre', name: { en: 'Fabric', de: 'Stoff' }, price: 2, batchSize: 5, made: { uses: { 'raw-wool': 3 }, makes: 1 }, fuel: true,
    icon: `<path d="M4 5 H17 L19.5 7 L17 9 L19.5 11 L17 13 L19.5 15 L17 17 L19.5 19 H4 Z" fill="#5DA0EE"/>
      <path d="M7 16.5 V7.5 H14.5" stroke="#DCEBFF" stroke-width="1" stroke-dasharray="1.6 1.4"/>` },
  { id: 'felt', family: 'fibre', name: { en: 'Felt', de: 'Filz' }, price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 2 }, makes: 1 }, fuel: true,
    icon: slab(14, 2, '#7BCB92', '#4FA56B') + slab(11, 2, '#F4A261', '#D9843F') + slab(8, 2, '#F28CB1', '#D96A94') },
  { id: 'ribbon', family: 'fibre', name: { en: 'Ribbon', de: 'Band' }, price: 1.4, batchSize: 5, made: { uses: { 'raw-wool': 1 }, makes: 2 }, fuel: true,
    icon: tube('M12 13 C9 9.5 8.6 4 12 4 C15.4 4 15 9.5 12 13 L7.5 20.5 M12 13 L16.5 20.5', '#E0475B', 2.4) },
  { id: 'card', family: 'glass-paper', name: { en: 'Card', de: 'Karton' }, price: 1.4, batchSize: 5, made: { uses: { paper: 2 }, makes: 1 }, fuel: true,
    icon: slab(10.5, 2.5, '#DDB47C', '#C39558') },
  { id: 'glass', family: 'glass-paper', name: { en: 'Glass', de: 'Glas' }, price: 1, batchSize: 5, made: { uses: { sand: 2, limestone: 1 }, makes: 1 },
    icon: '<rect x="5" y="4" width="14" height="16" rx="1.5" fill="#CDEBF7"/><path d="M8 11 L12 7 M8 15.5 L15.5 8" stroke="#FFFFFF" stroke-width="1.6"/>' },
  { id: 'wire', family: 'metal', name: { en: 'Wire', de: 'Draht' }, price: 1, batchSize: 5, made: { uses: { copper: 1 }, makes: 2 }, builds: true,
    icon: `<rect x="7" y="7" width="10" height="10" fill="#D98C4E"/><path d="M7 9.5 H17 M7 12 H17 M7 14.5 H17" stroke="#A65F2C" stroke-width="1"/>
      ${tube('M12 17 Q13 21.2 21.8 21', '#D98C4E', 1.3)}
      <rect x="4" y="4" width="3" height="16" rx="1.2" fill="#9AA1AB"/><rect x="17" y="4" width="3" height="16" rx="1.2" fill="#9AA1AB"/>` },
  { id: 'gold-leaf', family: 'metal', name: { en: 'Gold leaf', de: 'Blattgold' }, price: 3, batchSize: 5, made: { uses: { metal: 5 }, makes: 1 },
    icon: `<path d="M3 6 H13 L17 10 V20 H3 Z" fill="#E9B949"/><path d="M13 6 V10 H17 Z" fill="#F7DA85"/>${sparkle(19.5, 4.5)}` },
  { id: STEEL, family: 'steel', name: { en: 'Steel', de: 'Stahl' }, batchSize: 5, made: { uses: { 'iron-ore': 2, coal: 1 }, makes: 1 }, builds: true,
    icon: `<path d="M3.5 4 H20.5 V8.2 H14.4 V15.8 H20.5 V20 H3.5 V15.8 H9.6 V8.2 H3.5 Z" fill="#8FA6BC"/>
      <path d="M5.8 6.1 H18.2 M5.8 17.9 H18.2" stroke="#D9E4EE" stroke-width="1.1"/>` },
  { id: CONCRETE, family: 'concrete', name: { en: 'Concrete', de: 'Beton' }, batchSize: 5, made: { uses: { sand: 2, limestone: 1 }, makes: 2 }, builds: true,
    icon: `<path d="M3 8.5 L12 13 V21 L3 16.5 Z" fill="#B3B1AA"/><path d="M21 8.5 L12 13 V21 L21 16.5 Z" fill="#94928B"/>
      <path d="M3 8.5 L12 4 L21 8.5 L12 13 Z" fill="#D6D4CC"/>
      ${[[9, 8.4], [12.6, 6.6], [14.6, 9.4], [6, 13.6], [9.2, 17]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".7" fill="#77756E" stroke="none"/>`).join('')}` },
];
