// One-time purchases. Each multiplies stats (`effects`) or switches on a behaviour (`flag`).

/**
 * @typedef {object} Requisition
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} text
 * @property {number} cost
 * @property {(state: import('../game/state.js').GameState) => boolean} reveal  must only ever turn true, never back
 * @property {{ stat: string, mul: number }[]} [effects]
 * @property {string} [flag]
 */

/** @type {Requisition[]} */
export const requisitions = [
  {
    id: 'glossy',
    name: { en: 'Glossy finish', de: 'Hochglanzlack' },
    text: { en: 'A coat of lacquer on every duck.', de: 'Eine Schicht Lack auf jeder Ente.' },
    cost: 60,
    reveal: s => s.ducksMade >= 40,
    effects: [{ stat: 'fairPrice', mul: 1.2 }],
  },
  {
    id: 'squeak',
    name: { en: 'Calibrated squeak', de: 'Kalibriertes Quietschen' },
    text: { en: 'Buyers find the new squeak hard to resist.', de: 'Dem neuen Quietschen kann kaum ein Käufer widerstehen.' },
    cost: 90,
    reveal: s => s.ducksSold >= 60,
    effects: [{ stat: 'demand', mul: 1.25 }],
  },
  {
    id: 'workshop',
    name: { en: 'In-house workshop', de: 'Eigene Werkstatt' },
    text: {
      en: 'Paint, hats and accessories can be crafted here from craft supplies, for less than buying them.',
      de: 'Farbe, Hüte und Accessoires lassen sich hier aus Bastelmaterial basteln, günstiger als gekauft.',
    },
    cost: 80,
    reveal: s => s.styledMade >= 15,
    flag: 'crafting',
  },
  {
    id: 'curing',
    name: { en: 'Faster curing', de: 'Schnellere Aushärtung' },
    text: { en: 'The vinyl sets sooner, so presses cycle sooner.', de: 'Das Vinyl härtet schneller aus, also arbeiten die Pressen schneller.' },
    cost: 120,
    reveal: s => (s.owned.press ?? 0) >= 2,
    effects: [{ stat: 'pressRate', mul: 1.5 }],
  },
  {
    id: 'supplier',
    name: { en: 'Supplier discount', de: 'Lieferantenrabatt' },
    text: { en: 'A bulk agreement with the vinyl supplier.', de: 'Ein Mengenrabatt beim Vinyl-Lieferanten.' },
    cost: 150,
    reveal: s => s.ducksMade >= 150,
    effects: [{ stat: 'vinylBatchPrice', mul: 0.7 }],
  },
  {
    id: 'standing-order',
    name: { en: 'Standing vinyl order', de: 'Vinyl-Dauerauftrag' },
    text: {
      en: 'Vinyl is reordered automatically whenever the presses run short.',
      de: 'Vinyl wird automatisch nachbestellt, sobald es den Pressen ausgeht.',
    },
    cost: 250,
    reveal: s => (s.owned.press ?? 0) >= 4,
    flag: 'autoVinyl',
  },
  {
    id: 'twin-cavity',
    name: { en: 'Twin-cavity moulds', de: 'Doppelformen' },
    text: { en: 'Every press cycle moulds a pair.', de: 'Jeder Pressvorgang formt gleich zwei.' },
    cost: 600,
    reveal: s => (s.owned.press ?? 0) >= 6,
    effects: [{ stat: 'pressRate', mul: 2 }],
  },
];
