// Things bought again and again, each purchase raising a level. A machine either makes ducks
// (`outputStat`: ducks per second per level, read from that stat) or multiplies a stat once per
// level (`effect`), or both.

/**
 * @typedef {object} Machine
 * @property {string} id
 * @property {string} name
 * @property {string} text
 * @property {number} baseCost   price of the first level
 * @property {number} costGrowth each level costs this much more than the last, as a factor
 * @property {(state: import('../game/state.js').GameState) => boolean} reveal  must only ever turn true, never back
 * @property {string} [outputStat]
 * @property {{ stat: string, mul: number }} [effect]
 */

/** @type {Machine[]} */
export const machines = [
  {
    id: 'press',
    name: 'Moulding press',
    text: 'Moulds plain ducks from vinyl, unattended.',
    baseCost: 20,
    costGrowth: 1.15,
    reveal: s => s.ducksMade >= 12,
    outputStat: 'pressRate',
  },
  {
    id: 'marketing',
    name: 'Advertising',
    text: 'A campaign in the trade press. Each one compounds on the last.',
    baseCost: 35,
    costGrowth: 2,
    reveal: s => s.ducksSold >= 25,
    effect: { stat: 'demand', mul: 1.4 },
  },
];
