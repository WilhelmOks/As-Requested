// What hats and accessories are crafted from (see each style option's `recipe`), and the paint a
// duck is coated with (its `paint`), counted in coats, one to a duck. Each can be bought
// ready-made, a `batchSize` at a time, or once the workshop is set up made from raw supplies (see
// supplies.js) by its own `made` recipe, for less. Paint is mixed the way real pigments are made:
// reds and yellows from iron, blues and greens from copper, white from lime. Each belongs to a
// `family`, and the machine that makes that family (see machines.js) makes it.

import { duckColour, sparkle, tube } from './icon-parts.js';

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
 * @property {string} family  which material machine makes it
 * @property {import('../lang.js').Localized} name
 * @property {'paints' | 'materials'} card  where it is offered
 * @property {number} price  what one costs bought ready-made
 * @property {number} batchSize  how many one purchase buys
 * @property {Recipe} made   what making it in the workshop takes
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

/** The side of a paint tin, drawn twice: under its label, and again over it for the outline. */
const TIN_SIDE = 'M5 7.5 V18 C5 19.7 8.1 21 12 21 S19 19.7 19 18 V7.5';

/**
 * A tin of the paint that gives a duck one of its colours.
 * @param {string} colourId  the colour option the paint is for
 */
function paintTin(colourId) {
  const colour = duckColour(colourId);
  return `<path d="${TIN_SIDE}" fill="#D3D7DD"/>
    <path d="M5 12 V15.5 C5 17.2 8.1 18.5 12 18.5 S19 17.2 19 15.5 V12 C19 13.7 15.9 15 12 15 S5 13.7 5 12 Z" fill="${colour}" stroke="none"/>
    <path d="${TIN_SIDE}"/><ellipse cx="12" cy="7.5" rx="7" ry="2.5" fill="${colour}"/>`;
}

/** @type {Material[]} */
export const materials = [
  { id: 'red-paint', family: 'paint', name: { en: 'Cherry red', de: 'Kirschrot' }, card: 'paints', price: 0.6, batchSize: 5, made: { uses: { metal: 2 }, makes: 5 }, icon: paintTin('red') },
  { id: 'blue-paint', family: 'paint', name: { en: 'Sky blue', de: 'Himmelblau' }, card: 'paints', price: 0.8, batchSize: 5, made: { uses: { copper: 1, sand: 1, limestone: 1 }, makes: 5 }, icon: paintTin('blue') },
  { id: 'mint-paint', family: 'paint', name: { en: 'Mint', de: 'Mintgrün' }, card: 'paints', price: 1, batchSize: 5, made: { uses: { copper: 1, limestone: 3 }, makes: 5 }, icon: paintTin('mint') },
  { id: 'lavender-paint', family: 'paint', name: { en: 'Lavender', de: 'Lavendel' }, card: 'paints', price: 1.6, batchSize: 5, made: { uses: { metal: 1, copper: 1, limestone: 3 }, makes: 5 }, icon: paintTin('lavender') },
  { id: 'midnight-paint', family: 'paint', name: { en: 'Midnight', de: 'Mitternachtsblau' }, card: 'paints', price: 2.2, batchSize: 5, made: { uses: { metal: 3, copper: 2 }, makes: 5 }, icon: paintTin('midnight') },
  { id: 'gold-paint', family: 'paint', name: { en: 'Gold', de: 'Gold' }, card: 'paints', price: 4, batchSize: 5, made: { uses: { copper: 6, metal: 2 }, makes: 5 }, icon: paintTin('gold') },
  { id: 'card', family: 'glass-paper', name: { en: 'Card', de: 'Karton' }, card: 'materials', price: 2, batchSize: 5, made: { uses: { paper: 15 }, makes: 5 },
    icon: slab(10.5, 2.5, '#DDB47C', '#C39558') },
  { id: 'yarn', family: 'fibre', name: { en: 'Yarn', de: 'Garn' }, card: 'materials', price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 10 }, makes: 5 },
    icon: `<circle cx="12" cy="12.5" r="7.5" fill="#E8737A"/>
      <path d="M6.2 8.8 Q11.5 12.5 16 6.6 M4.8 13 Q12 17.5 19 9.5 M7 18.2 Q13 19 19.4 13.6" stroke="#B9474F" stroke-width="1.1"/>
      <path d="M16.5 18.6 Q19 22 21.5 19.5"/>` },
  { id: 'fabric', family: 'fibre', name: { en: 'Fabric', de: 'Stoff' }, card: 'materials', price: 2, batchSize: 5, made: { uses: { 'raw-wool': 15 }, makes: 5 },
    icon: `<path d="M4 5 H17 L19.5 7 L17 9 L19.5 11 L17 13 L19.5 15 L17 17 L19.5 19 H4 Z" fill="#5DA0EE"/>
      <path d="M7 16.5 V7.5 H14.5" stroke="#DCEBFF" stroke-width="1" stroke-dasharray="1.6 1.4"/>` },
  { id: 'felt', family: 'fibre', name: { en: 'Felt', de: 'Filz' }, card: 'materials', price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 10 }, makes: 5 },
    icon: slab(14, 2, '#7BCB92', '#4FA56B') + slab(11, 2, '#F4A261', '#D9843F') + slab(8, 2, '#F28CB1', '#D96A94') },
  { id: 'ribbon', family: 'fibre', name: { en: 'Ribbon', de: 'Band' }, card: 'materials', price: 1.6, batchSize: 5, made: { uses: { 'raw-wool': 3 }, makes: 5 },
    icon: tube('M12 13 C9 9.5 8.6 4 12 4 C15.4 4 15 9.5 12 13 L7.5 20.5 M12 13 L16.5 20.5', '#E0475B', 2.4) },
  { id: 'wire', family: 'metal', name: { en: 'Wire', de: 'Draht' }, card: 'materials', price: 1, batchSize: 5, made: { uses: { copper: 3 }, makes: 5 },
    icon: `<rect x="7" y="7" width="10" height="10" fill="#D98C4E"/><path d="M7 9.5 H17 M7 12 H17 M7 14.5 H17" stroke="#A65F2C" stroke-width="1"/>
      ${tube('M12 17 Q13 21.2 21.8 21', '#D98C4E', 1.3)}
      <rect x="4" y="4" width="3" height="16" rx="1.2" fill="#9AA1AB"/><rect x="17" y="4" width="3" height="16" rx="1.2" fill="#9AA1AB"/>` },
  { id: 'glass', family: 'glass-paper', name: { en: 'Glass', de: 'Glas' }, card: 'materials', price: 1, batchSize: 5, made: { uses: { sand: 10, limestone: 5 }, makes: 5 },
    icon: '<rect x="5" y="4" width="14" height="16" rx="1.5" fill="#CDEBF7"/><path d="M8 11 L12 7 M8 15.5 L15.5 8" stroke="#FFFFFF" stroke-width="1.6"/>' },
  { id: 'gold-leaf', family: 'metal', name: { en: 'Gold leaf', de: 'Blattgold' }, card: 'materials', price: 3, batchSize: 5, made: { uses: { metal: 25 }, makes: 5 },
    icon: `<path d="M3 6 H13 L17 10 V20 H3 Z" fill="#E9B949"/><path d="M13 6 V10 H17 Z" fill="#F7DA85"/>${sparkle(19.5, 4.5)}` },
];
