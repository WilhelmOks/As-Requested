// What a field can yield: raw supplies, which are mined there and show with their own names and icons,
// and what a power plant or a data centre needs around it.

import { pictured } from './icons.js';
import { OIL, supplies } from './supplies.js';

/**
 * How a raw supply is got out of the ground, the colour it lies there in, and the improvement that has
 * to be found out before there is any use for it, by id.
 * @typedef {{ by: 'pit' | 'pump', colour: string, research?: string }} Digging
 */

/**
 * @typedef {object} Yield
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string} icon  its picture beside its name (see icons.js)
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
  supplied(OIL, { by: 'pump', colour: '#2B2B33' }),
  supplied('uranium', { by: 'pit', colour: '#8FC93A', research: 'fission' }),
  supplied('lithium', { by: 'pit', colour: '#CDBBF5', research: 'fusion' }),
  supplied('cobalt', { by: 'pit', colour: '#2F5FD8' }),
  supplied('diamonds', { by: 'pit', colour: '#BFE9F7' }),
  supplied('titanium', { by: 'pit', colour: '#8093BE' }),
  supplied('rare-earths', { by: 'pit', colour: '#B79BE8' }),
  {
    id: 'sun', name: { en: 'Sun', de: 'Sonne' },
    icon: pictured('sun'),
  },
  {
    id: 'wind', name: { en: 'Wind', de: 'Wind' },
    icon: pictured('wind'),
  },
  {
    id: 'water', name: { en: 'Water', de: 'Wasser' },
    icon: pictured('water'),
  },
  {
    id: 'special-machines', name: { en: 'Special machines', de: 'Spezialmaschinen' },
    icon: pictured('special-machines'),
  },
  {
    id: 'ship-graveyard', name: { en: 'Ship graveyard', de: 'Schiffsfriedhof' },
    icon: pictured('ship-graveyard'),
  },
  {
    id: 'cold', name: { en: 'Cold', de: 'Kälte' },
    icon: pictured('cold'),
  },
];

/** @param {string} id */
export function yieldById(id) {
  const found = yields.find(y => y.id === id);
  if (!found) throw new Error(`Nothing called "${id}" is known to be yielded.`);
  return found;
}

/** What can be mined. */
export const mineable = /** @type {(Yield & { digging: Digging })[]} */ (yields.filter(({ digging }) => digging));
