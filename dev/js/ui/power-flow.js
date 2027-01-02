// The breakdown of the power on the AI's own land: what makes it, and what uses it up. It is laid out as that of the money is
// (see flows.js), which it takes the place of.

import { machines } from '../data/machines.js';
import { text } from '../data/text.js';
import { generator, works } from '../data/works.js';
import { cardOnLand, supplyById } from '../game/derived.js';
import { tr } from '../lang.js';
import { cardTitles } from './page.js';

/** @typedef {import('./flows.js').FlowRow} FlowRow */

/** @param {FlowRow[]} rows */
const total = rows => rows.reduce((sum, { rate }) => sum + rate, 0);

/**
 * The rows: what makes power, then what uses it, whoever gets it first above the others. A plant that is short
 * of what it burns says so, and one that is not needed at the moment is there all the same.
 * @param {import('../game/circuit.js').Circuit} now
 * @returns {FlowRow[]}
 */
export function powerRows({ power, lacksFuel }) {
  /** @param {string} label @param {number} rate @param {1 | 2} [depth] @returns {FlowRow} */
  const account = (label, rate, depth = 1) => ({ level: 'account', depth, label, rate });
  /** @param {{ name: import('../lang.js').Localized, burns?: string }} plant */
  const nameOf = ({ name, burns }) => tr(name) + (burns && lacksFuel.includes(burns) ? ` · ${tr(text.lacksFuel, { fuel: tr(supplyById(burns).name) })}` : '');
  const made = [
    ...works.filter(({ id }) => Object.hasOwn(power.plants, id)).map(work => account(nameOf(work), power.plants[work.id])),
    account(nameOf(generator), power.generator),
  ];
  const working = machines.filter(({ id }) => Object.hasOwn(power.machines, id));
  // By the card each is in, in the order the page reads, as what is spent of the money was.
  const inFactory = Object.keys(cardTitles).flatMap(card => {
    const here = working.filter(machine => cardOnLand(machine) === card).map(({ id, name }) => account(tr(name), -power.machines[id], 2));
    return here.length === 0 ? [] : [{ level: /** @type {const} */ ('card'), depth: 1, label: tr(text[cardTitles[card]]), rate: total(here) }, ...here];
  });
  const running = works.filter(({ id }) => Object.hasOwn(power.works, id)), digging = running.filter(({ digs }) => digs);
  const used = [
    ...(power.towns > 0 ? [account(tr(text.powerTowns), -power.towns)] : []),
    ...inFactory,
    ...(digging.length > 0 ? [account(tr(text.powerMines), -digging.reduce((sum, { id }) => sum + power.works[id], 0))] : []),
    ...running.filter(({ digs }) => !digs).map(({ id, name }) => account(tr(name), -power.works[id])),
  ];
  return [
    { level: 'side', depth: 0, label: tr(text.powerMade), rate: total(made) }, ...made,
    { level: 'side', depth: 0, label: tr(text.powerSpent), rate: total(used.filter(({ depth }) => depth === 1)) }, ...used,
  ];
}
