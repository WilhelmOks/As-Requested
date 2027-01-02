// Amounts of raw supplies, materials and the like as they stand on buttons: each as its picture and a number, as
// there is no room for its name. That is its tooltip, and what a screen reader says.

import { timeIcon } from '../data/planning.js';
import { fieldIcon } from '../data/fields.js';
import { resistanceIcon } from '../data/resistance.js';
import { text } from '../data/text.js';
import { powerIcon, siteIcon, sitesFor } from '../data/works.js';
import { count, countAsked, decimal, nearest, signedDecimal } from '../format.js';
import { inStock, powerFrom, thingById } from '../game/derived.js';
import { tr } from '../lang.js';
import { setAttr, setText } from './dom.js';
import { iconSvg } from './icon.js';

/** @typedef {Record<string, number>} Amounts  by id */

/** What something takes; `markCosts` says of each whether there is enough. @param {Amounts} amounts */
export const costMarkup = amounts => costs(amounts, (id, n) => ` data-cost="${id}" data-n="${n}"`, countAsked);

/** What something gives. @param {Amounts} amounts */
export const gainMarkup = amounts => costs(amounts, () => '', count, '+');

/** What something brings every second. @param {Amounts} amounts */
export const ratesMarkup = amounts => costs(amounts, () => '', n => tr(text.perSecond, { n }));

/** @param {Amounts} amounts @param {(id: string, n: number) => string} marks @param {(n: number) => string} written @param {string} [sign]  before the number on the button */
function costs(amounts, marks, written, sign = '') {
  return `<span class="costs">${Object.entries(amounts).map(([id, n]) => {
    const { name, icon } = thingById(id).thing;
    return oneMarkup(icon, tr(text.amount, { n: written(n), name: tr(name) }), sign + written(n), marks(id, n));
  }).join('')}</span>`;
}

/** How much there is of something, as its picture and a number to be filled in. @param {string} id @param {string} [more]  markup after that */
export function stockedMarkup(id, more = '') {
  const { name, icon } = thingById(id).thing;
  return `<span class="stocked" data-stock="${id}" title="${tr(name)}">${iconSvg(icon)}<strong data-have></strong>${more}</span>`;
}

/** Power that something takes or gives. @param {string} said  that in words @param {string} written @param {string} [marks]  attributes to find it by */
export const powerMarkup = (said, written, marks = '') => oneMarkup(powerIcon, said, written, marks);

/** The power plants make now, and the most they could where that reads as more: nobody needs the rest. @param {number} have @param {number} most */
export const powerMade = (have, most) => `<span class="power-made">${powerMarkup(tr(text.makesPower, { have, most }), signedDecimal(have))}</span>`
  + (decimal(have) === decimal(most) ? '' : ` · ${tr(text.powerMost, { most })}`);

/** Power that something needs once it is there. @param {number} power */
export const powerNeeded = power => `<span class="power-used">${powerMarkup(tr(text.takesPower, { power }), signedDecimal(-power))}</span>`;

/** What one more of some works does to the power, after its name: what it can make or what it needs, and nothing for works that do neither. @param {import('../game/state.js').GameState} state @param {import('../data/works.js').Work} work */
export function powerOfWork(state, work) {
  if (work.gives !== undefined) {
    const most = powerFrom(state, work);
    return ` ${powerMade(most, most)}`;
  }
  return work.takes === undefined ? '' : ` ${powerNeeded(work.takes)}`;
}

/** Computing time that something takes, which its asker marks where there is too little. @param {number} n */
export const timeMarkup = n => oneMarkup(timeIcon, tr(text.computingTime, { n }), count(n), ' data-time');

/**
 * The resistance something wakes without power for the town there, before it is done; `showAdded` fills in what is left of it.
 * @param {number} n @param {boolean} [isBack]  it is what that power holds back
 */
export function addedMarkup(n, isBack = false) {
  return `<span class="land-added" data-adds="${n}"${isBack ? ' data-is-back' : ''} hidden>${iconSvg(resistanceIcon)}<span></span></span>`;
}

/** Fills in how much something adds to the resistance, and shows it where it adds any. @param {HTMLElement} added @param {number} exact */
export function showAdded(added, exact) {
  const n = nearest(exact), written = added.querySelector('span');
  if (!written) throw new Error('What something adds to the resistance has no place to be written in.');
  added.hidden = n === 0;
  setText(written, signedDecimal(n));
  setAttr(added, 'title', tr(text.resistanceAdded, { n }));
}

/** Sites there are to build on. @param {string} said  that in words @param {string} written */
export const sitesMarkup = (said, written) => oneMarkup(siteIcon, said, written, '');

/** The sites works take up, where that is more than one, which its asker marks where there are too few. @param {import('../data/works.js').Work} work */
export function sitesOfWork(work) {
  const n = sitesFor(work);
  return n > 1 ? oneMarkup(siteIcon, tr(text.takesSites, { n }), count(n), ` data-sites="${n}"`) : '';
}

/** How many of a sector's fields are had. @param {number} have @param {number} all */
export const fieldsMarkup = (have, all) => oneMarkup(fieldIcon, tr(text.sectorFields, { have, all }), `${count(have)}/${count(all)}`, '');

/** @param {string} icon @param {string} said @param {string} written @param {string} marks */
const oneMarkup = (icon, said, written, marks) => `<span class="cost" role="img" title="${said}" aria-label="${said}"${marks}>${iconSvg(icon)}<span>${written}</span></span>`;

/**
 * What stands on a button that has amounts on it, in the same places on all of them: what it does, for works
 * with the power they make or need from then on, and on a line of its own below what that takes or gives once.
 * @param {string} does  the picture before it is only for a button that is one of several things to choose from @param {string} amounts  markup as from the functions above
 */
export const dealMarkup = (does, amounts) => `<span class="deal-name">${does}</span><span class="deal">${amounts}</span>`;

/** Marks each cost there is too little on hand for. @param {import('../game/state.js').GameState} state @param {Element} parent */
export function markCosts(state, parent) {
  for (const cost of /** @type {NodeListOf<HTMLElement>} */ (parent.querySelectorAll('[data-cost]'))) {
    cost.classList.toggle('is-lacking', inStock(state, /** @type {string} */ (cost.dataset.cost)) < Number(cost.dataset.n));
  }
}
