// Things bought again and again, each purchase raising a level. A machine either makes ducks
// (`outputStat`: ducks per second per level, read from that stat) or multiplies a stat once per
// level (`effect`), or both. `card` is where it is offered: with the machines, or with research.

/**
 * @typedef {object} Machine
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} text
 * @property {number} baseCost   price of the first level
 * @property {number} costGrowth each level costs this much more than the last, as a factor
 * @property {'machines' | 'research'} card
 * @property {(state: import('../game/state.js').GameState) => boolean} reveal  must only ever turn true, never back
 * @property {string} [outputStat]
 * @property {{ stat: string, mul: number }} [effect]
 */

/** @type {Machine[]} */
export const machines = [
  {
    id: 'press',
    name: { en: 'Moulding press', de: 'Formpresse' },
    text: {
      en: 'Moulds plain ducks from vinyl, unattended.',
      de: 'Formt einfache Enten aus Vinyl, ganz ohne Aufsicht.',
    },
    baseCost: 20,
    costGrowth: 1.15,
    card: 'machines',
    reveal: s => s.ducksMade >= 12,
    outputStat: 'pressRate',
  },
  {
    id: 'marketing',
    name: { en: 'Advertising', de: 'Werbung' },
    text: {
      en: 'A campaign in the trade press. Each one compounds on the last.',
      de: 'Eine Kampagne in der Fachpresse. Jede baut auf der letzten auf.',
    },
    baseCost: 35,
    costGrowth: 2,
    card: 'research',
    reveal: s => s.ducksSold >= 25,
    effect: { stat: 'demand', mul: 1.4 },
  },
];
