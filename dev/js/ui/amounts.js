// Amounts of raw supplies, materials and the like as they stand on buttons: each as its picture and a number, as
// there is no room for its name. That is its tooltip, and what a screen reader says.

import { text } from '../data/text.js';
import { powerIcon, siteIcon } from '../data/works.js';
import { count } from '../format.js';
import { inStock, thingById } from '../game/derived.js';
import { tr } from '../lang.js';
import { iconSvg } from './icon.js';

/** @typedef {Record<string, number>} Amounts  by id */

/** What something takes; `markCosts` says of each whether there is enough. @param {Amounts} amounts */
export const costMarkup = amounts => costs(amounts, (id, n) => ` data-cost="${id}" data-n="${n}"`, count);

/** What something gives. @param {Amounts} amounts */
export const gainMarkup = amounts => costs(amounts, () => '', n => `+${count(n)}`);

/** @param {Amounts} amounts @param {(id: string, n: number) => string} marks @param {(n: number) => string} written */
function costs(amounts, marks, written) {
  return `<span class="costs">${Object.entries(amounts).map(([id, n]) => {
    const { name, icon } = thingById(id).thing;
    return oneMarkup(icon, tr(text.amount, { n, name: tr(name) }), written(n), marks(id, n));
  }).join('')}</span>`;
}

/** Power that something takes or gives. @param {string} said  that in words @param {string} written @param {string} [marks]  attributes to find it by */
export const powerMarkup = (said, written, marks = '') => oneMarkup(powerIcon, said, written, marks);

/** Sites there are to build on. @param {string} said  that in words @param {string} written */
export const sitesMarkup = (said, written) => oneMarkup(siteIcon, said, written, '');

/** @param {string} icon @param {string} said @param {string} written @param {string} marks */
const oneMarkup = (icon, said, written, marks) => `<span class="cost" role="img" title="${said}" aria-label="${said}"${marks}>${iconSvg(icon)}<span>${written}</span></span>`;

/**
 * What stands on a button that has amounts on it, in the same places on all of them: what it does, for a plant with
 * the power it makes from then on, and on a line of its own below what that takes or gives once.
 * @param {string} does  the picture before it is only for a button that is one of several things to choose from @param {string} amounts  markup as from the functions above
 */
export const dealMarkup = (does, amounts) => `<span class="deal-name">${does}</span><span class="deal">${amounts}</span>`;

/** Marks each cost there is too little on hand for. @param {import('../game/state.js').GameState} state @param {Element} parent */
export function markCosts(state, parent) {
  for (const cost of /** @type {NodeListOf<HTMLElement>} */ (parent.querySelectorAll('[data-cost]'))) {
    cost.classList.toggle('is-lacking', inStock(state, /** @type {string} */ (cost.dataset.cost)) < Number(cost.dataset.n));
  }
}
