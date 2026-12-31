// What a machine takes and makes, as a table in its row: first all that goes into it, then what comes out, each
// with how much of it one machine comes to at full speed and how much all of them do at the moment.

import { machineThings, POWER } from '../data/machine-things.js';
import { text } from '../data/text.js';
import { decimal } from '../format.js';
import { thingById } from '../game/derived.js';
import { plainStyle } from '../game/style.js';
import { tr } from '../lang.js';
import { setText } from './dom.js';
import { duckSvg } from './duck-art.js';
import { iconSvg } from './icon.js';

/** @typedef {import('../game/throughput.js').Flow} Flow */

/** The heads of the two columns of figures, on the frame around the table. */
export const figureHeads = () => `<span class="figure-head">${tr(text.perMachine)}</span><span class="figure-head" data-of-all>${tr(text.allMachines)}</span>`;

/** @param {Flow} flow */
function lineMarkup({ id }) {
  const thing = machineThings.find(thing => thing.id === id) ?? thingById(id).thing;
  const { look, atOnce } = /** @type {Partial<import('../data/machine-things.js').MachineThing>} */ (thing);
  const picture = look ? duckSvg({ ...plainStyle(), ...look }) : iconSvg(/** @type {string} */ (thing.icon));
  // What is not per second leaves the room for that empty, for all figures to line up.
  const figure = (/** @type {string} */ marks) => `<span class="figure" ${marks}><span data-n></span><small class="figure-unit${atOnce ? ' is-none' : ''}">${tr(text.aSecond)}</small></span>`;
  return `<span class="figure-name" data-of="${id}">${picture}${tr(thing.name)}</span>${figure(`data-each="${id}"`)}${figure(`data-all="${id}" data-of-all`)}`;
}

/**
 * Fills in a machine's table, whose lines are only written anew when it takes or makes something else.
 * @param {HTMLElement} table @param {import('../game/throughput.js').Throughput} throughput
 */
export function drawFigures(table, { takes, makes }) {
  const lists = `${takes.map(({ id }) => id)}>${makes.map(({ id }) => id)}`;
  if (table.dataset.lists !== lists) {
    table.dataset.lists = lists;
    table.innerHTML = `${takes.map(lineMarkup).join('')}<span class="figure-line"></span>${makes.map(lineMarkup).join('')}`;
  }
  const draw = (/** @type {Flow[]} */ flows, /** @type {string} */ sign) => {
    for (const { id, each, all, lacks } of flows) {
      const figures = [['each', each], ['all', all]].map(([column, n]) => /** @type {const} */ ([part(table, `[data-${column}="${id}"]`), Number(n)]));
      for (const [figure, n] of figures) {
        const written = decimal(n);
        setText(part(figure, '[data-n]'), written === decimal(0) ? written : sign + written);
      }
      for (const cell of [part(table, `[data-of="${id}"]`), ...figures.map(([figure]) => figure)]) {
        cell.classList.toggle('is-lacking', lacks);
        cell.classList.toggle('power-used', id === POWER && !lacks);
      }
    }
  };
  draw(takes, '−');
  draw(makes, '+');
}

/** @param {Element} of @param {string} selector @returns {HTMLElement} */
function part(of, selector) {
  const found = of.querySelector(selector);
  if (!found) throw new Error(`A machine's table was built without "${selector}".`);
  return /** @type {HTMLElement} */ (found);
}
