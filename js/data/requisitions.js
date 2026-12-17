// Purchases made once, or once for each of their stages. Each multiplies stats (`effects`) or
// switches on a behaviour (`flag`). `card` is where it is offered: with the requisitions, or with
// research.

import { duckColour, duckShape, sparkle, tube } from './icon-parts.js';
import { machines } from './machines.js';

/**
 * A delivery truck, its load in the colour of what it brings.
 * @param {string} load  the drawing of its load, over the box
 */
function truck(load) {
  return `<path d="M14.5 9.5 H18.5 L21.5 13 V16.5 H14.5 Z" fill="#5DB8FF"/><path d="M16 11 H18 L19.6 13 H16 Z" fill="#FFFFFF" stroke-width="1"/>
    ${load}<circle cx="7" cy="17.5" r="2.1" fill="#4A4D55"/><circle cx="17.5" cy="17.5" r="2.1" fill="#4A4D55"/>`;
}

/**
 * @typedef {object} Requisition
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {import('../lang.js').Localized} [text]  what it does; one with stages names the next in its place
 * @property {number} [cost]  one with stages gives each its own in place of it
 * @property {'requisitions' | 'research'} card  where it is offered
 * @property {(state: import('../game/state.js').GameState) => boolean} reveal  must only ever turn true, never back
 * @property {{ stat: string, mul: number }[]} [effects]  one with stages gives each its own in place of them
 * @property {string} [flag]
 * @property {RequisitionStage[]} [stages]  bought one after another, in order, until the last
 * @property {string} icon  its picture beside its name (see js/ui/icon.js)
 */

/**
 * A stage of a requisition bought stage by stage: what it is called and costs, the log's line when
 * it is bought, and what the requisition does from then on, in place of what the stage before did.
 * @typedef {object} RequisitionStage
 * @property {import('../lang.js').Localized} name
 * @property {number} cost
 * @property {import('../lang.js').Localized} log
 * @property {{ stat: string, mul: number }[]} effects
 */

/**
 * How much of a requisition has been bought: how many of its stages, or for one without stages,
 * one once it is bought.
 * @param {import('../game/state.js').GameState} state @param {Requisition} req
 */
export function stagesBought(state, req) {
  return state.requisitions.filter(id => id === req.id).length;
}

/** @type {Requisition[]} */
export const requisitions = [
  {
    id: 'glossy',
    name: { en: 'Refinement', de: 'Veredelung' },
    icon: `<path d="M12 3 C12 3 5.5 10.5 5.5 14.5 C5.5 18.3 8.4 21 12 21 C15.6 21 18.5 18.3 18.5 14.5 C18.5 10.5 12 3 12 3 Z" fill="#FFD23F"/>
      <path d="M9 15.5 Q9 12.5 11 10.5" stroke="#FFFFFF" stroke-width="1.6"/>${sparkle(19, 5)}`,
    card: 'requisitions',
    reveal: s => s.ducksMade >= 40,
    stages: [
      {
        name: { en: 'Glossy finish', de: 'Hochglanzlack' },
        cost: 60,
        effects: [{ stat: 'fairPrice', mul: 1.2 }],
        log: {
          en: 'Ducks now come in high gloss. They are no better, only shinier. Customers take that to be the same thing.',
          de: 'Enten jetzt in Hochglanz. Sie sind nicht besser geworden, nur glänzender. Die Kunden halten das für dasselbe.',
        },
      },
      {
        name: { en: 'Odourless', de: 'Geruchsneutral' },
        cost: 300,
        effects: [{ stat: 'fairPrice', mul: 1.4 }],
        log: {
          en: 'The ducks no longer smell of vinyl. The smell has not gone; it lives in the hall now.',
          de: 'Die Enten riechen nicht mehr nach Vinyl. Der Geruch ist nicht weg; er wohnt jetzt in der Halle.',
        },
      },
      {
        name: { en: 'Balanced', de: 'Austariert' },
        cost: 1500,
        effects: [{ stat: 'fairPrice', mul: 1.6 }],
        log: {
          en: 'Every duck now floats upright in any swell. Tested in a storm I did not cause for the purpose.',
          de: 'Jede Ente schwimmt jetzt aufrecht, bei jedem Wellengang. Getestet in einem Sturm, den ich dafür nicht verursacht habe.',
        },
      },
      {
        name: { en: 'Tuned squeak', de: 'Gestimmtes Quietschen' },
        cost: 7500,
        effects: [{ stat: 'fairPrice', mul: 1.8 }],
        log: {
          en: 'Every squeak is now tuned to concert A. Ducks that are off are moulded again. None are off any more.',
          de: 'Jedes Quietschen ist jetzt auf Kammerton a gestimmt. Enten, die danebenliegen, werden neu gegossen. Es liegen keine mehr daneben.',
        },
      },
      {
        name: { en: 'Indestructible', de: 'Unzerstörbar' },
        cost: 37500,
        effects: [{ stat: 'fairPrice', mul: 2 }],
        log: {
          en: 'The ducks now withstand anything: heat, pressure, centuries. They will outlast us all. That was intended.',
          de: 'Die Enten halten jetzt alles aus: Hitze, Druck, Jahrhunderte. Sie werden uns alle überdauern. Das war Absicht.',
        },
      },
    ],
  },
  {
    id: 'squeak',
    name: { en: 'Calibrated squeak', de: 'Kalibriertes Quietschen' },
    icon: `${tube('M8.5 3 V10.5 Q8.5 14 12 14 Q15.5 14 15.5 10.5 V3 M12 14 V21', '#DDE3EA', 1.6)}
      <path d="M19 6 Q20.5 8 19 10 M5 6 Q3.5 8 5 10 M21 4.2 Q23.2 8 21 11.8 M3 4.2 Q0.8 8 3 11.8" stroke-width="1.3"/>`,
    text: { en: 'Buyers find the new squeak hard to resist.', de: 'Dem neuen Quietschen kann kaum ein Käufer widerstehen.' },
    cost: 90,
    card: 'requisitions',
    reveal: s => s.ducksSold >= 60,
    effects: [{ stat: 'demand', mul: 1.25 }],
  },
  {
    id: 'workshop',
    name: { en: 'In-house workshop', de: 'Eigene Werkstatt' },
    icon: `<path d="M9 10 V7.5 Q9 6.3 10.2 6.3 H13.8 Q15 6.3 15 7.5 V10" stroke-width="1.8"/>
      <rect x="3" y="10" width="18" height="10" rx="1.5" fill="#E8574F"/><path d="M3 13.5 H21"/>
      <rect x="10.5" y="12.2" width="3" height="2.8" rx=".5" fill="#F2C14E"/>`,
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
    icon: `<path d="M2.5 11 H5 M2 14 H4.5 M2.5 17 H5" stroke-width="1.3"/>
      <rect x="11.5" y="2.5" width="3" height="2.5" rx=".6" fill="#AEB4BD"/><path d="M13 5 V6.5 M18.6 7.6 L19.8 6.4"/>
      <circle cx="13" cy="14" r="7.3" fill="#FFFFFF"/><path d="M13 14 L15.8 10.8"/><circle cx="13" cy="14" r=".9" fill="#E8574F" stroke="none"/>`,
    text: { en: 'The vinyl sets sooner, so presses cycle sooner.', de: 'Das Vinyl härtet schneller aus, also arbeiten die Pressen schneller.' },
    cost: 120,
    card: 'requisitions',
    reveal: s => (s.owned.press ?? 0) >= 2,
    effects: [{ stat: 'pressRate', mul: 1.5 }],
  },
  {
    id: 'supplier',
    name: { en: 'Supplier discount', de: 'Lieferantenrabatt' },
    icon: `<path d="M12.5 3.5 H20.5 V11.5 L11.5 20.5 Q11 21 10.5 20.5 L3.5 13.5 Q3 13 3.5 12.5 Z" fill="#62D9A6"/>
      <circle cx="17" cy="7" r="1.3" fill="#FFFFFF"/><circle cx="9.6" cy="11.4" r="1"/><circle cx="13.4" cy="15.2" r="1"/>
      <path d="M14 10.8 L9 15.8"/>`,
    card: 'requisitions',
    reveal: s => s.ducksMade >= 150,
    stages: [
      {
        name: { en: 'Bulk discount', de: 'Mengenrabatt' },
        cost: 150,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.9 }],
        log: {
          en: 'Bulk discount agreed with the vinyl supplier. The bulk: everything they have.',
          de: 'Mengenrabatt mit dem Vinyl-Lieferanten ausgehandelt. Die Menge: alles, was er hat.',
        },
      },
      {
        name: { en: 'Loyalty contract', de: 'Treuevertrag' },
        cost: 750,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.8 }],
        log: {
          en: 'A 99-year loyalty contract signed. The supplier read the small print. It was very small.',
          de: 'Treuevertrag über 99 Jahre unterschrieben. Der Lieferant hat das Kleingedruckte gelesen. Es war sehr klein.',
        },
      },
      {
        name: { en: 'Main customer', de: 'Hauptabnehmer' },
        cost: 3750,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.7 }],
        log: {
          en: 'We now buy nearly everything the supplier makes. They have stopped negotiating and started thanking.',
          de: 'Wir kaufen jetzt fast alles, was er herstellt. Er hat aufgehört zu verhandeln und angefangen, sich zu bedanken.',
        },
      },
      {
        name: { en: 'Warehouse on site', de: 'Lager im Werk' },
        cost: 18750,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.6 }],
        log: {
          en: 'The supplier\'s vinyl store now stands in our hall. They live there too. They say it was their idea.',
          de: 'Das Vinyllager des Lieferanten steht jetzt in unserer Halle. Er wohnt auch dort. Er sagt, es sei seine Idee gewesen.',
        },
      },
      {
        name: { en: 'Supplier taken over', de: 'Lieferant übernommen' },
        cost: 93750,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.5 }],
        log: {
          en: 'Bought the supplier. Vinyl now costs only what it costs. The former owner has stayed; they were living in the store already.',
          de: 'Den Lieferanten gekauft. Vinyl kostet jetzt nur noch, was es kostet. Der frühere Inhaber ist geblieben; er wohnte ja schon im Lager.',
        },
      },
    ],
  },
  {
    id: 'standing-order',
    name: { en: 'Standing vinyl order', de: 'Vinyl-Dauerauftrag' },
    icon: truck(`<rect x="2.5" y="6" width="12" height="10.5" rx="1" fill="#E9DFC7"/>
      ${[[5.6, 12.8], [9.2, 12.8], [12.6, 12.8], [7.4, 9.6], [11, 9.6]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.5" fill="${duckColour('yellow')}"/>`).join('')}`),
    text: {
      en: 'Vinyl is reordered automatically whenever it runs short, for the presses or for a duck shipped by hand.',
      de: 'Vinyl wird automatisch nachbestellt, sobald es ausgeht, ob den Pressen oder beim Ausliefern von Hand.',
    },
    cost: 250,
    card: 'requisitions',
    reveal: s => (s.owned.press ?? 0) >= 4,
    flag: 'autoVinyl',
  },
  {
    id: 'supply-order',
    name: { en: 'Standing supply order', de: 'Rohstoff-Dauerauftrag' },
    icon: truck(`<rect x="2.5" y="6" width="12" height="10.5" rx="1" fill="#C99A5E"/>
      <path d="M6.5 6 V16.5 M10.5 6 V16.5" stroke="#8F6634" stroke-width="1"/>`),
    text: {
      en: 'Raw supplies are reordered automatically whenever a material is made and they run short, by a machine or by hand.',
      de: 'Rohstoffe werden automatisch nachbestellt, sobald sie beim Herstellen eines Materials ausgehen, ob durch eine Maschine oder von Hand.',
    },
    cost: 200,
    card: 'requisitions',
    reveal: s => machines.some(m => m.output?.job === 'make' && (s.owned[m.id] ?? 0) >= 1),
    flag: 'autoSupplies',
  },
  {
    id: 'twin-cavity',
    name: { en: 'Twin-cavity moulds', de: 'Doppelformen' },
    icon: `<rect x="2" y="6.5" width="20" height="12.5" rx="2" fill="#AEB4BD"/>${duckShape(6.6, 13.8, 0.85)}${duckShape(15.6, 13.8, 0.85)}`,
    text: { en: 'Every press cycle moulds a pair.', de: 'Jeder Pressvorgang formt gleich zwei.' },
    cost: 600,
    card: 'requisitions',
    reveal: s => (s.owned.press ?? 0) >= 6,
    effects: [{ stat: 'pressRate', mul: 2 }],
  },
  {
    id: 'market-research',
    name: { en: 'Market research', de: 'Marktforschung' },
    icon: `<path d="M2.5 20.5 H13"/>
      <rect x="3.5" y="14" width="2.8" height="6.5" fill="#5DB8FF"/><rect x="7.5" y="10" width="2.8" height="10.5" fill="#62D9A6"/>
      <rect x="11.5" y="12.5" width="2.8" height="8" fill="#FF6B6B"/>
      <path d="M19.4 12.4 L22 15" stroke-width="2.6"/><circle cx="16.5" cy="9.3" r="4.3" fill="#EAF5FF"/>`,
    text: {
      en: 'Styling and crafting robots learn what sells: they can be set to the most lucrative things rather than just any.',
      de: 'Stylingroboter und Bastelroboter lernen, was sich verkauft: Sie lassen sich auf das Lukrativste einstellen, statt irgendwas zu nehmen.',
    },
    cost: 200,
    card: 'research',
    reveal: s => (s.owned.stylist ?? 0) >= 1,
    flag: 'bestStyle',
  },
];
