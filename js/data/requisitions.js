// One-time purchases. Each multiplies stats (`effects`) or switches on a behaviour (`flag`).
// `card` is where it is offered: with the requisitions, or with research.

import { machines } from './machines.js';

/**
 * @typedef {object} Requisition
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} text
 * @property {number} cost
 * @property {'requisitions' | 'research'} card  where it is offered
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
    card: 'requisitions',
    reveal: s => s.ducksMade >= 40,
    effects: [{ stat: 'fairPrice', mul: 1.2 }],
  },
  {
    id: 'squeak',
    name: { en: 'Calibrated squeak', de: 'Kalibriertes Quietschen' },
    text: { en: 'Buyers find the new squeak hard to resist.', de: 'Dem neuen Quietschen kann kaum ein Käufer widerstehen.' },
    cost: 90,
    card: 'requisitions',
    reveal: s => s.ducksSold >= 60,
    effects: [{ stat: 'demand', mul: 1.25 }],
  },
  {
    id: 'workshop',
    name: { en: 'In-house workshop', de: 'Eigene Werkstatt' },
    text: {
      en: 'Materials can be made here from raw supplies, for less than buying them.',
      de: 'Materialien lassen sich hier aus Rohstoffen herstellen, günstiger als gekauft.',
    },
    cost: 80,
    card: 'requisitions',
    reveal: s => s.styledMade >= 15,
    flag: 'crafting',
  },
  {
    id: 'curing',
    name: { en: 'Faster curing', de: 'Schnellere Aushärtung' },
    text: { en: 'The vinyl sets sooner, so presses cycle sooner.', de: 'Das Vinyl härtet schneller aus, also arbeiten die Pressen schneller.' },
    cost: 120,
    card: 'requisitions',
    reveal: s => (s.owned.press ?? 0) >= 2,
    effects: [{ stat: 'pressRate', mul: 1.5 }],
  },
  {
    id: 'supplier',
    name: { en: 'Supplier discount', de: 'Lieferantenrabatt' },
    text: { en: 'A bulk agreement with the vinyl supplier.', de: 'Ein Mengenrabatt beim Vinyl-Lieferanten.' },
    cost: 150,
    card: 'requisitions',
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
    card: 'requisitions',
    reveal: s => (s.owned.press ?? 0) >= 4,
    flag: 'autoVinyl',
  },
  {
    id: 'supply-order',
    name: { en: 'Standing supply order', de: 'Rohstoff-Dauerauftrag' },
    text: {
      en: 'Raw supplies are reordered automatically whenever a material machine runs short.',
      de: 'Rohstoffe werden automatisch nachbestellt, sobald sie einer Materialmaschine ausgehen.',
    },
    cost: 200,
    card: 'requisitions',
    reveal: s => machines.some(m => m.output?.job === 'make' && (s.owned[m.id] ?? 0) >= 1),
    flag: 'autoSupplies',
  },
  {
    id: 'twin-cavity',
    name: { en: 'Twin-cavity moulds', de: 'Doppelformen' },
    text: { en: 'Every press cycle moulds a pair.', de: 'Jeder Pressvorgang formt gleich zwei.' },
    cost: 600,
    card: 'requisitions',
    reveal: s => (s.owned.press ?? 0) >= 6,
    effects: [{ stat: 'pressRate', mul: 2 }],
  },
  {
    id: 'market-research',
    name: { en: 'Market research', de: 'Marktforschung' },
    text: {
      en: 'Styling robots learn what sells: they can be set to dress each duck in the most lucrative things on hand, not just any.',
      de: 'Stylingroboter lernen, was sich verkauft: Sie lassen sich so einstellen, dass jede Ente das Lukrativste bekommt, was vorrätig ist, statt irgendwas.',
    },
    cost: 200,
    card: 'research',
    reveal: s => (s.owned.stylist ?? 0) >= 1,
    flag: 'bestStyle',
  },
];
