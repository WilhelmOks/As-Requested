// What a field can yield: raw supplies, and what a plant for renewable power can live on. The icons are
// drawn on the game's grid (see js/ui/icon.js), and what the game has already keeps the icon it has.

import { supplies } from '../../js/data/supplies.js';

/** @typedef {{ by: 'pit' | 'pump', colour: string }} Digging  how a raw supply is got out of the ground, and the colour it lies there in */
/** @typedef {{ name: string, icon: string, digging?: Digging }} Yield */

/** @param {string} id @param {Digging} digging @returns {Yield} */
const known = (id, digging) => {
  const supply = supplies.find(s => s.id === id);
  if (!supply) throw new Error(`The game has no raw supply "${id}".`);
  return { name: supply.name.de, icon: supply.icon, digging };
};

/** @type {Record<string, Yield>} */
export const yields = {
  iron: {
    name: 'Eisenerz', digging: { by: 'pit', colour: '#A4553A' },
    icon: `<path d="M3.5 17 L6 9.5 L12 6 L18.5 8.5 L21 15.5 L16 19.5 H7 Z" fill="#A4553A"/><path d="M6 9.5 L11.5 12.5 L18.5 8.5 M11.5 12.5 L11 19.5" stroke-width="1"/>
      <circle cx="15.5" cy="14.5" r="1.3" fill="#E3A184" stroke="none"/><circle cx="8" cy="14.5" r="1" fill="#E3A184" stroke="none"/>`,
  },
  coal: {
    name: 'Kohle', digging: { by: 'pit', colour: '#3A3D46' },
    icon: `<path d="M3.5 16.5 L5.5 10 L11 6.5 L17.5 7.5 L20.5 13 L18 18.5 L9 19.5 Z" fill="#3A3D46"/>
      <path d="M8 11.5 L11.5 9 L15 10.5 M13 15.5 L16.5 14" stroke="#9CA2B0" stroke-width="1.2"/>`,
  },
  sand: known('sand', { by: 'pit', colour: '#EBCB84' }),
  limestone: known('limestone', { by: 'pit', colour: '#E6E2D6' }),
  copper: known('copper', { by: 'pit', colour: '#D9803E' }),
  lithium: {
    name: 'Lithium', digging: { by: 'pit', colour: '#CDBBF5' },
    icon: `<path d="M8 20 L5.5 13 L8.5 5.5 L11.5 12 L11 20 Z" fill="#C9B6F2"/><path d="M11 20 L11.5 12 L15 3.5 L18.5 11.5 L16 20 Z" fill="#E4D9FB"/><path d="M15 3.5 L14.5 20" stroke-width="1"/>`,
  },
  uranium: {
    name: 'Uran', digging: { by: 'pit', colour: '#8FC93A' },
    icon: `<path d="M3.5 16 L6 8.5 L12.5 5 L19 9 L20.5 16 L14 20 L7 19.5 Z" fill="#8FC93A"/>
      <path d="M6 8.5 L12 12 L19 9 M12 12 L12.5 19.8" stroke-width="1"/><circle cx="8.6" cy="14.3" r="1.4" fill="#E3F7A8" stroke="none"/>`,
  },
  oil: {
    name: 'Öl', digging: { by: 'pump', colour: '#2B2B33' },
    icon: `<path d="M12 3 Q18.5 11 18.5 15 A6.5 6.5 0 0 1 5.5 15 Q5.5 11 12 3 Z" fill="#2B2B33"/><path d="M8.5 15.2 Q8.7 18 11 18.8" stroke="#A9A9BD"/>`,
  },
  sun: {
    name: 'Sonne',
    icon: `<circle cx="12" cy="12" r="4.6" fill="#FFC93C"/><path d="M12 2.5 V5 M12 19 V21.5 M2.5 12 H5 M19 12 H21.5 M5.3 5.3 L7 7 M17 17 L18.7 18.7 M18.7 5.3 L17 7 M7 17 L5.3 18.7"/>`,
  },
  wind: {
    name: 'Wind',
    icon: `<path d="M3 9 H14 Q17.5 9 17.5 6.3 Q17.5 4 15.2 4 Q13.4 4 13.2 5.8 M3 13 H18 Q21 13 21 15.8 Q21 18.2 18.8 18.2 Q17 18.2 16.9 16.6 M3 17 H11 Q13.2 17 13.2 18.8 Q13.2 20.5 11.6 20.5"/>`,
  },
  water: {
    name: 'Wasserkraft',
    icon: `<path d="M4 4 H11 V14 Q11 18 20 18 V20.5 H4 Z" fill="#C3C8CF"/><path d="M11 6 Q15.5 6.5 16 12 Q16.3 15.5 20 16" stroke="#3E8FD0" stroke-width="2.4"/>`,
  },
};

/** @param {string} id */
export function yieldOf(id) {
  if (!yields[id]) throw new Error(`Nothing called "${id}" is known to be yielded.`);
  return yields[id];
}
