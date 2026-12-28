// What a field can yield: raw supplies, which are mined there and show with their own names and icons,
// and what a power plant or a data centre needs around it. The icons are drawn on the game's grid (see js/ui/icon.js).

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
  supplied(OIL, { by: 'pump', colour: '#2B2B33' }),
  supplied('uranium', { by: 'pit', colour: '#8FC93A', research: 'fission' }),
  supplied('lithium', { by: 'pit', colour: '#CDBBF5', research: 'fusion' }),
  supplied('cobalt', { by: 'pit', colour: '#2F5FD8' }),
  supplied('diamonds', { by: 'pit', colour: '#BFE9F7' }),
  supplied('titanium', { by: 'pit', colour: '#8093BE' }),
  supplied('rare-earths', { by: 'pit', colour: '#B79BE8' }),
  {
    id: 'sun', name: { en: 'Sun', de: 'Sonne' },
    icon: `<circle cx="12" cy="12" r="4.6" fill="#FFC93C"/><path d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.3 5.3 L7 7 M17 17 L18.7 18.7 M18.7 5.3 L17 7 M7 17 L5.3 18.7"/>`,
  },
  {
    id: 'wind', name: { en: 'Wind', de: 'Wind' },
    icon: `<path d="M3 9 H14 Q17.5 9 17.5 6.3 Q17.5 4 15.2 4 Q13.4 4 13.2 5.8 M3 13 H18 Q21 13 21 15.8 Q21 18.2 18.8 18.2 Q17 18.2 16.9 16.6 M3 17 H11 Q13.2 17 13.2 18.8 Q13.2 20.5 11.6 20.5"/>`,
  },
  {
    id: 'water', name: { en: 'Water', de: 'Wasser' },
    icon: `<path d="M2.5 8 Q5.7 4.5 8.8 8 T15.2 8 T21.5 8 V17.5 Q21.5 20 19 20 H5 Q2.5 20 2.5 17.5 Z" fill="#4FA9E8"/>
      <path d="M5.5 12.2 Q7.7 10.4 9.8 12.2 T14.2 12.2 T18.5 12.2 M8 16.2 Q10 14.6 12 16.2 T16 16.2" stroke="#E9F6FF" stroke-width="1.5"/>`,
  },
  {
    id: 'special-machines', name: { en: 'Special machines', de: 'Spezialmaschinen' },
    icon: `<path d="M12 2.6 V21.4 M2.6 12 H21.4 M5.4 5.4 L18.6 18.6 M18.6 5.4 L5.4 18.6" stroke-width="5.4" stroke-linecap="butt"/><circle cx="12" cy="12" r="7"/>
      <path d="M12 4 V20 M4 12 H20 M6.4 6.4 L17.6 17.6 M17.6 6.4 L6.4 17.6" stroke="#8FA6BC" stroke-width="2.6" stroke-linecap="butt"/><circle cx="12" cy="12" r="5.6" fill="#8FA6BC" stroke="none"/><circle cx="12" cy="12" r="2.9" fill="#C9B6F2"/>`,
  },
  {
    id: 'ship-graveyard', name: { en: 'Ship graveyard', de: 'Schiffsfriedhof' },
    icon: `<g transform="rotate(-9 12 14)"><path d="M6 12.5 V7 H12 V12.5 Z" fill="#EDE8DE"/><path d="M7.6 7 V3.6 H10.4 V7" fill="#D9583F"/><path d="M7.8 9.6 H10.2" stroke-width="1.3"/>
      <path d="M2.5 12.5 H20 L18.2 15 L20.4 16.6 L17.6 20 H5.5 Z" fill="#A8553C"/><path d="M4.2 16.4 H19.4" stroke-width="1.2"/></g><path d="M1.5 21.5 H22.5"/>`,
  },
  {
    id: 'cold', name: { en: 'Cold', de: 'Kälte' },
    icon: `<path d="M12 2.5 V21.5 M3.8 7.2 L20.2 16.8 M20.2 7.2 L3.8 16.8 M9.4 4 L12 6.4 L14.6 4 M9.4 20 L12 17.6 L14.6 20 M3.4 10.8 L6.8 9 L6.6 5.2 M20.6 13.2 L17.2 15 L17.4 18.8 M20.6 10.8 L17.2 9 L17.4 5.2 M3.4 13.2 L6.8 15 L6.6 18.8" stroke-width="4"/>
      <path d="M12 2.5 V21.5 M3.8 7.2 L20.2 16.8 M20.2 7.2 L3.8 16.8 M9.4 4 L12 6.4 L14.6 4 M9.4 20 L12 17.6 L14.6 20 M3.4 10.8 L6.8 9 L6.6 5.2 M20.6 13.2 L17.2 15 L17.4 18.8 M20.6 10.8 L17.2 9 L17.4 5.2 M3.4 13.2 L6.8 15 L6.6 18.8" stroke="#A9DDF8" stroke-width="1.7"/>`,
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
