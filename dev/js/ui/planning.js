// The planning's card: the computing time there is, and below it what to build and what to tear down, each a button under
// what it is about.

import { fieldById } from '../data/fields.js';
import { planning } from '../data/planning.js';
import { sectorById } from '../data/sectors.js';
import { text } from '../data/text.js';
import { workBack, workCost } from '../game/building.js';
import { supplyById } from '../game/derived.js';
import { freeComputing, mostTime, POWER, proposals } from '../game/planning.js';
import { addedByBuilding } from '../game/resistance.js';
import { list } from '../format.js';
import { tr } from '../lang.js';
import { addedMarkup, costMarkup, dealMarkup, gainMarkup, markCosts, powerOfWork, showAdded, sitesOfWork, timeMarkup } from './amounts.js';
import { setDisabled, setText } from './dom.js';
import { iconSvg } from './icon.js';

/** @typedef {import('../game/state.js').GameState} GameState */
/** @typedef {import('../game/planning.js').Proposal} Proposal */
/** @typedef {import('../game/planning.js').Step} Step */
/** @typedef {'build' | 'raze'} Does */

/**
 * @param {GameState} state
 * @param {{ time: HTMLElement, rate: HTMLElement, body: HTMLElement }} parts
 * @returns {{ update: (now: import('../game/circuit.js').Circuit) => void }}
 */
export function showPlanning(state, { time, rate, body }) {
  /** What the buttons were last built for. They stay as they are while only numbers change, so that a press never loses its button. */
  let builtFor = '';
  return {
    update(now) {
      setText(time, tr(text.computingTime, { n: state.computingTime }));
      setText(rate, tr(text.computingTimeRate, { n: freeComputing(now), most: mostTime }));
      const { build, raze } = proposals(state), all = [...build, ...raze];
      const html = partMarkup(state, 'build', build) + partMarkup(state, 'raze', raze);
      if (html !== builtFor) {
        builtFor = html;
        body.innerHTML = html;
      }
      body.querySelectorAll('[data-about]').forEach((line, i) => setText(line, balanceText(all[i])));
      for (const added of /** @type {NodeListOf<HTMLElement>} */ (body.querySelectorAll('[data-adds]'))) {
        const field = /** @type {HTMLElement} */ (added.closest('[data-field]')).dataset.field ?? '';
        showAdded(added, Number(added.dataset.adds) * (1 - (now.towns.get(field) ?? 0)));
      }
      markCosts(state, body);
      for (const cost of body.querySelectorAll('[data-time]')) cost.classList.toggle('is-lacking', state.computingTime < planning.price);
      for (const button of /** @type {NodeListOf<HTMLButtonElement>} */ (body.querySelectorAll('.buy'))) setDisabled(button, button.querySelector('.is-lacking') !== null);
    },
  };
}

/** @param {GameState} state @param {Does} does @param {Proposal[]} all */
function partMarkup(state, does, all) {
  const isBuilt = does === 'build';
  return `<h3 class="land-room">${tr(isBuilt ? text.buildHere : text.razeWork)}</h3>`
    + (all.length === 0 ? `<p class="land-why">${tr(isBuilt ? text.planNoLack : text.planNoExcess)}</p>` : '')
    + all.map(({ steps }) => `<p class="plan-about" data-about></p>${steps.length === 0 ? `<p class="land-why">${tr(text.planNoRoom)}</p>` : steps.map(step => stepMarkup(state, does, step)).join('')}`).join('');
}

/** The name of the sector a field lies in. @param {string} field */
const sectorOf = field => tr(sectorById(fieldById(field).sector).name);

/** What something is to be torn down for besides there being too much of it, if anything, and where it could stand instead. @param {Step} step */
function freesMarkup({ frees = [], again }) {
  const names = list(frees.map(({ icon, name }) => `<span class="land-yield">${iconSvg(icon)}${tr(name)}</span>`));
  return (frees.length > 0 ? `<p class="plan-frees">${tr(text.planFrees, { names })}</p>` : '')
    + (again === undefined ? '' : `<p class="plan-frees">${tr(text.planAgain, { where: sectorOf(again) })}</p>`);
}

/** @param {GameState} state @param {Does} does @param {Step} step */
function stepMarkup(state, does, step) {
  const { work, field } = step;
  const { name } = fieldById(field), where = sectorOf(field), adds = addedByBuilding(state, field, { [work.id]: 1 });
  const amounts = does === 'build' ? sitesOfWork(work) + costMarkup(workCost(state, work.id)) : gainMarkup(workBack(state, work.id));
  return `${freesMarkup(step)}<button type="button" class="buy${does === 'raze' ? ' sell' : ''} land-buy" data-action="carry-out" data-does="${does}" data-id="${work.id}" data-field="${field}" title="${tr(name)}, ${where}">${
    dealMarkup(`${iconSvg(work.icon)}${tr(work.name)} <span class="plan-where">· ${where}</span>${does === 'build' ? powerOfWork(state, work) : ''}`, timeMarkup(planning.price) + amounts + addedMarkup(does === 'build' ? adds : -adds))}</button>`;
}

/** What there is of something against what is taken of it. @param {Proposal} proposal */
const balanceText = ({ about, balance }) => (about === POWER ? tr(text.planPower, balance) : tr(text.planBalance, { name: tr(supplyById(about).name), ...balance }));
