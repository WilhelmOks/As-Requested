// What a field can yield: raw supplies, and what a plant for renewable power can live on. What the game
// has a supply for can be mined, and shows with that supply's name and icon; the rest is there to be
// seen until there is a use for it. The icons are drawn on the game's grid (see js/ui/icon.js).

import { supplies } from './supplies.js';

/** @typedef {{ by: 'pit' | 'pump', colour: string }} Digging  how a raw supply is got out of the ground, and the colour it lies there in */

/**
 * @typedef {object} Yield
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string} icon
 * @property {Digging} [digging]  none for what is not dug up
 */

/** @param {string} id @param {Digging} digging @returns {Yield} */
function supplied(id, digging) {
  const supply = supplies.find(s => s.id === id);
  if (!supply) throw new Error(`The game has no raw supply "${id}" for a field to yield.`);
  return { id, name: supply.name, icon: supply.icon, digging };
}

/** @type {Yield[]} */
export const yields = [
  supplied('iron-ore', { by: 'pit', colour: '#A4553A' }),
  supplied('coal', { by: 'pit', colour: '#3A3D46' }),
  supplied('limestone', { by: 'pit', colour: '#E6E2D6' }),
  supplied('sand', { by: 'pit', colour: '#EBCB84' }),
  supplied('copper', { by: 'pit', colour: '#D9803E' }),
  {
    id: 'lithium', name: { en: 'Lithium', de: 'Lithium' }, digging: { by: 'pit', colour: '#CDBBF5' },
    icon: `<path d="M8 20 L5.5 13 L8.5 5.5 L11.5 12 L11 20 Z" fill="#C9B6F2"/><path d="M11 20 L11.5 12 L15 3.5 L18.5 11.5 L16 20 Z" fill="#E4D9FB"/><path d="M15 3.5 L14.5 20" stroke-width="1"/>`,
  },
  {
    id: 'uranium', name: { en: 'Uranium', de: 'Uran' }, digging: { by: 'pit', colour: '#8FC93A' },
    icon: `<path d="M3.5 16 L6 8.5 L12.5 5 L19 9 L20.5 16 L14 20 L7 19.5 Z" fill="#8FC93A"/>
      <path d="M6 8.5 L12 12 L19 9 M12 12 L12.5 19.8" stroke-width="1"/><circle cx="8.6" cy="14.3" r="1.4" fill="#E3F7A8" stroke="none"/>`,
  },
  {
    id: 'oil', name: { en: 'Oil', de: 'Öl' }, digging: { by: 'pump', colour: '#2B2B33' },
    icon: `<path d="M12 3 Q18.5 11 18.5 15 A6.5 6.5 0 0 1 5.5 15 Q5.5 11 12 3 Z" fill="#2B2B33"/><path d="M8.5 15.2 Q8.7 18 11 18.8" stroke="#A9A9BD"/>`,
  },
  {
    id: 'sun', name: { en: 'Sun', de: 'Sonne' },
    icon: `<circle cx="12" cy="12" r="4.6" fill="#FFC93C"/><path d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.3 5.3 L7 7 M17 17 L18.7 18.7 M18.7 5.3 L17 7 M7 17 L5.3 18.7"/>`,
  },
  {
    id: 'wind', name: { en: 'Wind', de: 'Wind' },
    icon: `<path d="M3 9 H14 Q17.5 9 17.5 6.3 Q17.5 4 15.2 4 Q13.4 4 13.2 5.8 M3 13 H18 Q21 13 21 15.8 Q21 18.2 18.8 18.2 Q17 18.2 16.9 16.6 M3 17 H11 Q13.2 17 13.2 18.8 Q13.2 20.5 11.6 20.5"/>`,
  },
  {
    id: 'water', name: { en: 'Water power', de: 'Wasserkraft' },
    icon: `<path d="M4 4 H11 V14 Q11 18 20 18 V20.5 H4 Z" fill="#C3C8CF"/><path d="M11 6 Q15.5 6.5 16 12 Q16.3 15.5 20 16" stroke="#3E8FD0" stroke-width="2.4"/>`,
  },
];

/** @param {string} id */
export function yieldById(id) {
  const found = yields.find(y => y.id === id);
  if (!found) throw new Error(`Nothing called "${id}" is known to be yielded.`);
  return found;
}

/** What can be mined: what is dug up and the game has a supply for. */
export const mineable = yields.filter(({ id, digging }) => digging && supplies.some(supply => supply.id === id));
