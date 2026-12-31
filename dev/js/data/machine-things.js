// What a machine takes or makes that is neither a raw supply nor a material, in the order it is listed: a duck
// before and after it is dressed, what there is so much of at once rather than per second, and all raw supplies
// or all materials together, for a machine that takes too many kinds of them to name each.

import { pictured } from './icons.js';
import { text } from './text.js';
import { powerIcon } from './works.js';

export const PLAIN_DUCK = 'plain-duck';
export const STYLED_DUCK = 'styled-duck';
export const POWER = 'power';
export const COMPUTING = 'computing-power';
export const ALL_SUPPLIES = 'all-supplies';
export const ALL_MATERIALS = 'all-materials';

/**
 * @typedef {object} MachineThing
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {string} [icon]  its picture beside its name (see icons.js); none for a duck, which is drawn as it looks
 * @property {Record<string, string>} [look]  what a duck wears, option by kind
 * @property {boolean} [atOnce]  whether it is so much at once rather than per second
 */

/** @type {MachineThing[]} */
export const machineThings = [
  { id: PLAIN_DUCK, name: text.plainDucks, look: {} },
  { id: STYLED_DUCK, name: text.styledDucks, look: { hat: 'crown' } },
  { id: ALL_SUPPLIES, name: text.suppliesTitle, icon: pictured('supply-order') },
  { id: ALL_MATERIALS, name: text.materialsTitle, icon: pictured('workshop') },
  { id: POWER, name: text.power, icon: powerIcon, atOnce: true },
  { id: COMPUTING, name: text.computing, icon: pictured('data-centre'), atOnce: true },
];
