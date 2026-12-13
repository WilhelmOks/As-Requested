// Things bought or built again and again, each one raising a level. A machine either makes ducks
// (`output`) or multiplies a stat once per level (`effect`), or both. `card` is where it is
// offered: with the machines, or with research.

/**
 * What the next level of a machine costs: money, `growth` times more for each level owned; or
 * parts taken from the supplies and materials on hand, by id, the same for every level.
 * @typedef {{ money: number, growth: number } | { parts: Record<string, number> }} MachineCost
 */

/**
 * The ducks a machine makes: each level makes as many per second as `stat` holds. A styled
 * one dresses each duck from what the storeroom holds; otherwise they come out plain.
 * @typedef {object} MachineOutput
 * @property {string} stat
 * @property {boolean} styled
 */

/**
 * @typedef {object} Machine
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} text
 * @property {MachineCost} cost
 * @property {'machines' | 'research'} card
 * @property {(state: import('../game/state.js').GameState) => boolean} reveal  must only ever turn true, never back
 * @property {MachineOutput} [output]  a machine that makes ducks can be switched off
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
    cost: { money: 20, growth: 1.15 },
    card: 'machines',
    reveal: s => s.ducksMade >= 12,
    output: { stat: 'pressRate', styled: false },
  },
  {
    id: 'stylist',
    name: { en: 'Styling robot', de: 'Stylingroboter' },
    text: {
      en: 'Takes plain ducks from the shop and dresses them in whatever the storeroom holds, crafting more from materials.',
      de: 'Nimmt einfache Enten aus dem Laden und kleidet sie in das, was das Lager hergibt; bastelt aus Materialien nach.',
    },
    cost: { parts: { metal: 25, wire: 6, glass: 4 } },
    card: 'machines',
    reveal: s => s.requisitions.includes('workshop'),
    output: { stat: 'stylingRate', styled: true },
  },
  {
    id: 'marketing',
    name: { en: 'Advertising', de: 'Werbung' },
    text: {
      en: 'A campaign in the trade press. Each one compounds on the last.',
      de: 'Eine Kampagne in der Fachpresse. Jede baut auf der letzten auf.',
    },
    cost: { money: 35, growth: 2 },
    card: 'research',
    reveal: s => s.ducksSold >= 25,
    effect: { stat: 'demand', mul: 1.4 },
  },
];
