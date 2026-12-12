// One-time purchases. Each multiplies stats (`effects`) or switches on a behaviour (`flag`).

/**
 * @typedef {object} Requisition
 * @property {string} id
 * @property {string} name
 * @property {string} text
 * @property {number} cost
 * @property {(state: import('../game/state.js').GameState) => boolean} reveal  must only ever turn true, never back
 * @property {{ stat: string, mul: number }[]} [effects]
 * @property {string} [flag]
 */

/** @type {Requisition[]} */
export const requisitions = [
  {
    id: 'glossy',
    name: 'Glossy finish',
    text: 'A coat of lacquer on every duck.',
    cost: 60,
    reveal: s => s.ducksMade >= 40,
    effects: [{ stat: 'priceFactor', mul: 1.2 }],
  },
  {
    id: 'squeak',
    name: 'Calibrated squeak',
    text: 'Buyers find the new squeak hard to resist.',
    cost: 90,
    reveal: s => s.ducksSold >= 60,
    effects: [{ stat: 'demand', mul: 1.25 }],
  },
  {
    id: 'curing',
    name: 'Faster curing',
    text: 'The vinyl sets sooner, so presses cycle sooner.',
    cost: 120,
    reveal: s => (s.owned.press ?? 0) >= 2,
    effects: [{ stat: 'pressRate', mul: 1.5 }],
  },
  {
    id: 'supplier',
    name: 'Supplier discount',
    text: 'A bulk agreement with the vinyl supplier.',
    cost: 150,
    reveal: s => s.ducksMade >= 150,
    effects: [{ stat: 'vinylBatchPrice', mul: 0.7 }],
  },
  {
    id: 'standing-order',
    name: 'Standing vinyl order',
    text: 'Vinyl is reordered automatically whenever the presses run short.',
    cost: 250,
    reveal: s => (s.owned.press ?? 0) >= 4,
    flag: 'autoVinyl',
  },
  {
    id: 'twin-cavity',
    name: 'Twin-cavity moulds',
    text: 'Every press cycle moulds a pair.',
    cost: 600,
    reveal: s => (s.owned.press ?? 0) >= 6,
    effects: [{ stat: 'pressRate', mul: 2 }],
  },
];
