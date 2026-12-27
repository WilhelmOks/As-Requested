// What the AI builds on the fields of its land, and what joins them: mines, pumps, power plants and
// the cables of the lines between two fields. What stands in its factory is among the machines (see
// machines.js). All of it is built from materials, and gives every one of them back when it is torn down.

import { CONCRETE, STEEL } from './materials.js';
import { mineable } from './yields.js';

/**
 * Works on a field: one that digs brings up a raw supply, and one that gives power burns some.
 * @typedef {object} Work
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string} icon  drawn on the game's grid (see js/ui/icon.js)
 * @property {Record<string, number>} cost  materials, amounts by id
 * @property {string} [digs]  the raw supply it brings up, by id
 * @property {number} [rate]  how much of it per second
 * @property {number} [takes]  the power it needs for that
 * @property {number} [gives]  the most power it makes
 * @property {Record<string, number>} [burns]  the raw supplies it burns per second while it makes the most, amounts by id
 */

/**
 * What gets a raw supply out of the ground, by how that is done: what its id begins with, and its name.
 * @type {Record<import('./yields.js').Digging['by'], { id: string, name: (raw: import('../lang.js').Localized) => import('../lang.js').Localized }>}
 */
const diggers = {
  pit: { id: 'mine', name: raw => ({ en: `Mine: ${raw.en}`, de: `Mine: ${raw.de}` }) },
  pump: { id: 'pump', name: raw => ({ en: `${raw.en} pump`, de: `${raw.de}pumpe` }) },
};

/** @type {Work[]} */
export const works = [
  ...mineable.map(({ id, name, icon, digging }) => ({
    id: `${diggers[digging.by].id}-${id}`,
    name: diggers[digging.by].name(name),
    icon,
    cost: { [STEEL]: 20, [CONCRETE]: 20 }, digs: id, rate: 1, takes: 2,
  })),
  {
    id: 'coal-plant',
    name: { en: 'Coal power plant', de: 'Kohlekraftwerk' },
    icon: `<path d="M3 21 L5 8 H10 L12 21 Z" fill="#EDE8DE"/><path d="M12 21 V13 H21.5 V21 Z" fill="#8FA6BC"/><path d="M4.6 5.5 Q6 3 8.5 4 Q10.5 2 12.5 4"/>
      <path d="M17.6 6.5 L14.6 11.2 H17 L16 15.5 L19.6 10 H17.2 Z" fill="#FFC93C" stroke-width="1.1"/>`,
    cost: { [STEEL]: 40, [CONCRETE]: 60 }, gives: 8, burns: { coal: 0.5 },
  },
];

/** @param {string} id */
export function workById(id) {
  const work = works.find(w => w.id === id);
  if (!work) throw new Error(`Unknown work "${id}".`);
  return work;
}

/** How many works there is room for on a field. */
export const MOST_WORKS = 3;

/** The cable a line between two fields is made of. */
export const cable = {
  cost: { [STEEL]: 10, wire: 50 },
  /** The power one carries. */
  carries: 3,
  /** How many one line can have side by side. */
  most: 2,
};

/**
 * The emergency generator, which stands beside the factory from the start and lives on what there is no
 * other use for any more (every supply and material marked `fuel`): the power it makes at most, and how
 * many pieces of that it burns per second meanwhile. It is small so that the AI needs plants of its own
 * long before all of that is gone.
 */
export const generator = { gives: 4, burns: 10 };

/**
 * What a field costs of steel and as much again of concrete: `nearest` for one that touches the
 * AI's first, `farther` times more with every step from there, and for each step up in how many people
 * live there `crowd` more of that. It never changes, however many fields there are already.
 */
export const fieldPrice = { nearest: 50, farther: 2.5, crowd: 0.5 };
