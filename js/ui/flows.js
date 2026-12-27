// The till's breakdown of where the money comes from and where it goes: each account under the
// card its money changes hands on, and the cards under income or spending.

import { text } from '../data/text.js';
import { styleKinds } from '../data/styles.js';
import { requisitions } from '../data/requisitions.js';
import { supplies } from '../data/supplies.js';
import { machineById, materialById, supplyById } from '../game/derived.js';
import { packageById } from '../game/packages.js';
import { tr } from '../lang.js';
import { cardTitles } from './page.js';

/** @typedef {{ kind: import('../game/ledger.js').AccountKind, id: string }} Account */

/**
 * @typedef {object} FlowRow
 * @property {'side' | 'card' | 'account'} level
 * @property {number} depth  how far in it sits under its side, which sits at none
 * @property {string} label
 * @property {number} rate  money per second; below zero where it goes out
 */

/** What each sale account is called, in the order they are listed: the ducks it is for, or what buyers pay on top of them for. @type {Record<string, import('../lang.js').Localized>} */
const saleNames = { plain: text.plainDucks, styled: text.styledDucks, waves: text.wavesTitle };

/** The kinds of account money comes in by; every other kind is spending. */
const INCOME = ['sale', 'resale'];

/**
 * The kinds of account only the player moves money through, buying or selling, never the game by
 * itself. As a rate per second each would show as no more than a spike, so the breakdown leaves
 * them out.
 */
const BY_HAND = ['resale', 'material', 'machine', 'pattern', 'package', 'requisition'];

/** Whether the breakdown shows an account's money. @param {Account} account */
export function shownInFlow(account) {
  return !BY_HAND.includes(account.kind);
}

/**
 * The card an account's money changes hands on, and what the account is called.
 * @param {Account} account
 * @returns {{ card: string, name: string }}
 */
export function accountPlace({ kind, id }) {
  switch (kind) {
    case 'sale': {
      const name = saleNames[id];
      if (!name) throw new Error(`No name for the sale account "${id}".`);
      return { card: 'shop', name: tr(name) };
    }
    case 'resale':
    case 'machine': {
      const machine = machineById(id);
      return { card: machine.card, name: tr(machine.name) };
    }
    case 'supply':
      return { card: 'supplies', name: tr(supplyById(id).name) };
    case 'material':
      return { card: 'materials', name: tr(materialById(id).name) };
    case 'pattern': {
      const option = styleKinds.flatMap(k => k.options).find(o => o.id === id);
      if (!option) throw new Error(`No pattern "${id}" to name in the breakdown.`);
      return { card: 'research', name: tr(option.name) };
    }
    case 'package':
      return { card: 'research', name: tr(packageById(id).name) };
    case 'requisition': {
      const req = requisitions.find(r => r.id === id);
      if (!req) throw new Error(`No requisition "${id}" to name in the breakdown.`);
      return { card: req.card, name: tr(req.name) };
    }
  }
  throw new Error(`No place in the breakdown for an account of kind "${kind}".`);
}

/** @param {{ rate: number }[]} flows */
const total = flows => flows.reduce((sum, flow) => sum + flow.rate, 0);

/**
 * Money per second coming in less what goes out, over the accounts the breakdown shows: how fast
 * the funds grow, or shrink, by themselves.
 * @param {{ account: Account, rate: number }[]} all
 */
export function netOf(all) {
  return total(all.filter(flow => shownInFlow(flow.account)));
}

/**
 * Where an account comes among those on its card, whichever had money first: sales as they are named
 * above, raw supplies as their own card lists them. The other kinds are none the breakdown shows.
 * @param {Account} account
 */
function placeOf({ kind, id }) {
  if (kind === 'sale') return Object.keys(saleNames).indexOf(id);
  if (kind === 'supply') return supplies.indexOf(supplyById(id));
  throw new Error(`No order in the breakdown for an account of kind "${kind}".`);
}

/**
 * The breakdown's rows: income, then spending, each with its cards in the order the page shows
 * them and under each its accounts as placeOf has them. Both sides are always there, one with no
 * account too, so that the breakdown is never empty while nothing has been booked yet; a side
 * whose money changes hands on one card only lists its accounts with no row for the card.
 * Accounts it does not show are left out of every sum.
 * @param {{ account: Account, rate: number }[]} all
 * @returns {FlowRow[]}
 */
export function flowRows(all) {
  const flows = all.filter(flow => shownInFlow(flow.account));
  const pageOrder = Object.keys(cardTitles);
  /** @type {FlowRow[]} */
  const rows = [];
  for (const [income, title] of /** @type {const} */ ([[true, text.flowsIncome], [false, text.flowsSpending]])) {
    const side = flows.filter(f => INCOME.includes(f.account.kind) === income).map(f => ({ ...f, ...accountPlace(f.account) }));
    rows.push({ level: 'side', depth: 0, label: tr(title), rate: total(side) });
    const cards = [...new Set(side.map(f => f.card))];
    for (const card of cards) {
      if (!pageOrder.includes(card)) throw new Error(`No card "${card}" on the page to group the breakdown by.`);
    }
    cards.sort((a, b) => pageOrder.indexOf(a) - pageOrder.indexOf(b));
    const cardRows = cards.length > 1;
    for (const card of cards) {
      const here = side.filter(f => f.card === card).sort((a, b) => placeOf(a.account) - placeOf(b.account));
      if (cardRows) rows.push({ level: 'card', depth: 1, label: tr(text[cardTitles[card]]), rate: total(here) });
      for (const flow of here) rows.push({ level: 'account', depth: cardRows ? 2 : 1, label: flow.name, rate: flow.rate });
    }
  }
  return rows;
}
