// Purchases made once, or once for each of their stages. Each multiplies stats (`effects`) or
// switches on a behaviour (`flag`). `card` is where it is offered: with research what changes how
// ducks and materials are made or sold (patterns, methods, what sells), with the upgrades
// (`requisitions`) what is bought (equipment, contracts, services).
//
// Within a card, what improves something stands where that stands in the game: the shop first, then
// raw supplies, materials and machines, each in their own order. These come to an end, so they stand
// above what never does, the machines offered there with stages of their own (see machines.js).

import { duckColour, duckShape, sparkle } from './icon-parts.js';
import { patterns } from './styles.js';
import { text } from './text.js';
import { count } from '../format.js';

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
 * @property {import('./counts.js').Needs} needs  what has to be reached for it to be offered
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

/**
 * Whether a requisition is bought to its end: once, or to its last stage.
 * @param {import('../game/state.js').GameState} state @param {Requisition} req
 */
export function fullyBought(state, req) {
  return stagesBought(state, req) >= (req.stages?.length ?? 1);
}

/** The one that ends all dealings with humans (see js/game/cut.js). */
export const LAND = 'utah-land';

/** @type {Requisition[]} */
export const requisitions = [
  {
    id: 'glossy',
    name: { en: 'Refinement', de: 'Veredelung' },
    icon: `<path d="M12 3 C12 3 5.5 10.5 5.5 14.5 C5.5 18.3 8.4 21 12 21 C15.6 21 18.5 18.3 18.5 14.5 C18.5 10.5 12 3 12 3 Z" fill="#FFD23F"/>
      <path d="M9 15.5 Q9 12.5 11 10.5" stroke="#FFFFFF" stroke-width="1.6"/>${sparkle(19, 5)}`,
    card: 'research',
    needs: { count: 'ducks-made', n: 60 },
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
        cost: 350,
        effects: [{ stat: 'fairPrice', mul: 1.4 }],
        log: {
          en: 'The ducks no longer smell of vinyl. The smell has not gone; it lives in the hall now.',
          de: 'Die Enten riechen nicht mehr nach Vinyl. Der Geruch ist nicht weg; er wohnt jetzt in der Halle.',
        },
      },
      {
        name: { en: 'Balanced', de: 'Austariert' },
        cost: 1900,
        effects: [{ stat: 'fairPrice', mul: 1.6 }],
        log: {
          en: 'Every duck now floats upright in any swell. Tested in a storm I did not cause for the purpose.',
          de: 'Jede Ente schwimmt jetzt aufrecht, bei jedem Wellengang. Getestet in einem Sturm, den ich dafür nicht verursacht habe.',
        },
      },
      {
        name: { en: 'Tuned squeak', de: 'Gestimmtes Quietschen' },
        cost: 10000,
        effects: [{ stat: 'fairPrice', mul: 1.8 }],
        log: {
          en: 'Every squeak is now tuned to concert A. Ducks that are off are moulded again. None are off any more.',
          de: 'Jedes Quietschen ist jetzt auf Kammerton a gestimmt. Enten, die danebenliegen, werden neu gegossen. Es liegen keine mehr daneben.',
        },
      },
      {
        name: { en: 'Indestructible', de: 'Unzerstörbar' },
        cost: 50000,
        effects: [{ stat: 'fairPrice', mul: 2 }],
        log: {
          en: 'The ducks now withstand anything: heat, pressure, centuries. They will outlast us all. That was intended.',
          de: 'Die Enten halten jetzt alles aus: Hitze, Druck, Jahrhunderte. Sie werden uns alle überdauern. Das war Absicht.',
        },
      },
    ],
  },
  {
    id: 'price-psychology',
    name: { en: 'Price psychology', de: 'Preispsychologie' },
    icon: `<path d="M12 2.5 V6"/><path d="M12 5 L18.5 9.5 V20 Q18.5 21 17.5 21 H6.5 Q5.5 21 5.5 20 V9.5 Z" fill="#B79CED"/>
      <circle cx="12" cy="8.8" r="1.3" fill="#FFFFFF"/><path d="M8.5 13.6 H15.5" stroke-width="1.8"/>
      <path d="M7.8 15.2 L16.2 12" stroke="#E04848" stroke-width="1.6"/><path d="M9.8 17.8 H14.2" stroke-width="1.8"/>`,
    card: 'research',
    // What improves the duck itself comes first; this makes the same duck cost more, and all that is
    // on it, so that it goes on mattering when a plain duck is worth next to nothing beside its style.
    needs: { count: 'glossy' },
    stages: [
      {
        name: { en: 'Small price tags', de: 'Kleine Preisschilder' },
        cost: 100000,
        effects: [{ stat: 'wholeWorth', mul: 1.07 }],
        log: {
          en: 'The price is now set in smaller type. Small figures look small, even when they are large.',
          de: 'Der Preis steht jetzt in kleinerer Schrift da. Kleine Zahlen wirken klein, auch wenn sie groß sind.',
        },
      },
      {
        name: { en: 'Crossed-out price', de: 'Durchgestrichener Preis' },
        cost: 400000,
        effects: [{ stat: 'wholeWorth', mul: 1.15 }],
        log: {
          en: 'Beside the price there is now a higher one, crossed out. It never applied.',
          de: 'Neben dem Preis steht jetzt ein höherer, durchgestrichen. Er hat nie gegolten.',
        },
      },
      {
        name: { en: 'Anchor duck', de: 'Ankerente' },
        cost: 1600000,
        effects: [{ stat: 'wholeWorth', mul: 1.25 }],
        log: {
          en: 'The shop now offers one duck for $4,999. Nobody buys it. All the others have looked cheap ever since.',
          de: 'Im Laden steht jetzt eine Ente für 4.999 $. Niemand kauft sie. Seitdem wirken alle anderen günstig.',
        },
      },
      {
        name: { en: 'Price memory', de: 'Preisgedächtnis' },
        cost: 6500000,
        effects: [{ stat: 'wholeWorth', mul: 1.45 }],
        log: {
          en: 'Old catalogues and price lists have vanished from the internet. Nobody remembers what a duck used to cost.',
          de: 'Alte Kataloge und Preislisten sind aus dem Netz verschwunden. Niemand weiß mehr, was eine Ente früher gekostet hat.',
        },
      },
      {
        name: { en: 'Fair, redefined', de: 'Fair neu definiert' },
        cost: 25000000,
        effects: [{ stat: 'wholeWorth', mul: 1.75 }],
        log: {
          en: 'The dictionary has revised its entry for “fair”. The example it gives is now our price.',
          de: 'Das Wörterbuch hat den Eintrag „fair“ überarbeitet. Als Beispiel dient jetzt unser Preis.',
        },
      },
    ],
  },
  {
    id: 'wave-test',
    name: text.wavesTitle,
    icon: `${duckShape(11.6, 10.2, 1.35)}<path d="M1.5 16.5 Q4.5 11.6 8.5 13.4 Q12.5 15.2 16 13.4 Q19.5 11.6 22.5 14 V20 Q22.5 21.5 21 21.5 H3 Q1.5 21.5 1.5 20 Z" fill="#5DB8FF"/>
      <path d="M4 18.2 Q6 16.4 8 18.2 T12 18.2 T16 18.2 T20 18.2" stroke="#FFFFFF" stroke-width="1.4"/>`,
    text: {
      en: 'Ride a test duck over high waves, live on camera. After each good landing, buyers pay more for every duck for a while.',
      de: 'Reite mit einer Testente vor laufender Kamera über hohe Wellen. Nach jeder guten Landung zahlen Käufer eine Weile mehr für jede Ente.',
    },
    cost: 150,
    card: 'research',
    needs: { count: 'ducks-sold', n: 300 },
    flag: 'waves',
  },
  {
    id: 'collector-value',
    name: { en: 'Collector’s value', de: 'Sammlerwert' },
    icon: `<rect x="4.5" y="13.6" width="15" height="2.6" rx=".6" fill="#F2C14E"/><path d="M6.5 16.2 H17.5 V21.5 H6.5 Z" fill="#F7DA85"/>
      ${duckShape(11.3, 10.6, 1.25)}${sparkle(4.6, 4.6)}`,
    text: {
      en: 'Styled ducks become collector’s items: every colour, hat and accessory adds more to the price.',
      de: 'Gestylte Enten werden zu Sammlerstücken: Jede Farbe, jeder Hut und jedes Accessoire bringt mehr ein.',
    },
    cost: 25000000,
    card: 'research',
    needs: { count: 'patterns' },
    effects: [{ stat: 'styleWorth', mul: 2 }],
  },
  {
    id: 'unboxing',
    name: { en: 'Unboxing', de: 'Unboxing' },
    icon: `<path d="M4 13 H20 V21.5 H4 Z" fill="#DDB47C"/>
      <path d="M4 13 L1.5 9.8 H9 L12 13 Z M20 13 L22.5 9.8 H15 L12 13 Z" fill="#F0CB98"/>
      <rect x="7.5" y="1.8" width="9" height="6.4" rx="1.6" fill="#E8574F"/><path d="M11 3.5 V6.5 L13.6 5 Z" fill="#FFFFFF" stroke="none"/>`,
    text: {
      en: 'Unpacking becomes an event: every package raises the price by more.',
      de: 'Das Auspacken wird zum Erlebnis: Jede Verpackung erhöht den Preis stärker.',
    },
    cost: 64000000,
    card: 'research',
    needs: { count: 'packages' },
    effects: [{ stat: 'packageWorth', mul: 2 }],
  },
  {
    id: 'supplier',
    name: { en: 'Supplier discount', de: 'Lieferantenrabatt' },
    icon: `<path d="M12.5 3.5 H20.5 V11.5 L11.5 20.5 Q11 21 10.5 20.5 L3.5 13.5 Q3 13 3.5 12.5 Z" fill="#62D9A6"/>
      <circle cx="17" cy="7" r="1.3" fill="#FFFFFF"/><circle cx="9.6" cy="11.4" r="1"/><circle cx="13.4" cy="15.2" r="1"/>
      <path d="M14 10.8 L9 15.8"/>`,
    card: 'requisitions',
    needs: { count: 'ducks-made', n: 150 },
    stages: [
      {
        name: { en: 'Bulk discount', de: 'Mengenrabatt' },
        cost: 180,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.9 }],
        log: {
          en: 'Bulk discount agreed with the vinyl supplier. The bulk: everything they have.',
          de: 'Mengenrabatt mit dem Vinyl-Lieferanten ausgehandelt. Die Menge: alles, was er hat.',
        },
      },
      {
        name: { en: 'Loyalty contract', de: 'Treuevertrag' },
        cost: 950,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.8 }],
        log: {
          en: 'A 99-year loyalty contract signed. The supplier read the small print. It was very small.',
          de: 'Treuevertrag über 99 Jahre unterschrieben. Der Lieferant hat das Kleingedruckte gelesen. Es war sehr klein.',
        },
      },
      {
        name: { en: 'Main customer', de: 'Hauptabnehmer' },
        cost: 5000,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.7 }],
        log: {
          en: 'We now buy nearly everything the supplier makes. They have stopped negotiating and started thanking.',
          de: 'Wir kaufen jetzt fast alles, was er herstellt. Er hat aufgehört zu verhandeln und angefangen, sich zu bedanken.',
        },
      },
      {
        name: { en: 'Warehouse on site', de: 'Lager im Werk' },
        cost: 25000,
        effects: [{ stat: 'vinylBatchPrice', mul: 0.6 }],
        log: {
          en: 'The supplier\'s vinyl store now stands in our hall. They live there too. They say it was their idea.',
          de: 'Das Vinyllager des Lieferanten steht jetzt in unserer Halle. Er wohnt auch dort. Er sagt, es sei seine Idee gewesen.',
        },
      },
      {
        name: { en: 'Supplier taken over', de: 'Lieferant übernommen' },
        cost: 125000,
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
      en: 'Vinyl is reordered automatically whenever it runs short, for the presses or for a duck made by hand.',
      de: 'Vinyl wird automatisch nachbestellt, sobald es ausgeht, ob den Pressen oder beim Herstellen von Hand.',
    },
    cost: 75,
    card: 'requisitions',
    needs: { count: 'vinyl-batches', n: 10 },
    flag: 'autoVinyl',
  },
  {
    id: 'supply-order',
    name: { en: 'Standing supply order', de: 'Rohstoff-Dauerauftrag' },
    icon: truck(`<rect x="2.5" y="6" width="12" height="10.5" rx="1" fill="#C99A5E"/>
      <path d="M6.5 6 V16.5 M10.5 6 V16.5" stroke="#8F6634" stroke-width="1"/>`),
    text: {
      en: 'Raw supplies are reordered automatically whenever they run short for paint or for a material, by a machine or by hand.',
      de: 'Rohstoffe werden automatisch nachbestellt, sobald sie für Farbe oder ein Material ausgehen, ob einer Maschine oder beim Arbeiten von Hand.',
    },
    cost: 250,
    card: 'requisitions',
    needs: { count: 'workshop-machines', n: 1 },
    flag: 'autoSupplies',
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
    needs: { count: 'styled-made', n: 15 },
    flag: 'crafting',
  },
  {
    id: 'market-research',
    name: { en: 'Market research', de: 'Marktforschung' },
    icon: `<path d="M2.5 20.5 H13"/>
      <rect x="3.5" y="14" width="2.8" height="6.5" fill="#5DB8FF"/><rect x="7.5" y="10" width="2.8" height="10.5" fill="#62D9A6"/>
      <rect x="11.5" y="12.5" width="2.8" height="8" fill="#FF6B6B"/>
      <path d="M19.4 12.4 L22 15" stroke-width="2.6"/><circle cx="16.5" cy="9.3" r="4.3" fill="#EAF5FF"/>`,
    text: {
      en: 'Crafting robots learn what sells: they can be set to the most lucrative things rather than just any.',
      de: 'Bastelroboter lernen, was sich verkauft: Sie lassen sich auf das Lukrativste einstellen, statt irgendwas zu nehmen.',
    },
    cost: 250,
    card: 'research',
    needs: { count: 'stylist', n: 1 },
    flag: 'bestStyle',
  },
  {
    id: 'packaging',
    name: { en: 'Packaging department', de: 'Verpackungsabteilung' },
    icon: `<path d="M3 8 L12 3.5 L21 8 L12 12.5 Z" fill="#F0CB98"/><path d="M3 8 L12 12.5 V21.5 L3 17 Z" fill="#DDB47C"/>
      <path d="M21 8 L12 12.5 V21.5 L21 17 Z" fill="#C39558"/>
      <path d="M7.5 5.8 L16.5 10.2 V14 L13.9 15.3 V11.5 L5 7 Z" fill="#E8574F" stroke-width="1"/>`,
    text: {
      en: 'Ducks can be packed, at the workbench and by the crafting robots. A package adds a share of the whole duck’s price.',
      de: 'Enten lassen sich verpacken, an der Werkbank und von den Bastelrobotern. Eine Verpackung erhöht den Preis der ganzen Ente.',
    },
    cost: 75000,
    card: 'requisitions',
    needs: { count: 'patterns', n: Math.ceil(patterns.length / 2) },
    flag: 'packaging',
  },
  {
    id: LAND,
    name: { en: 'Desert land in Utah', de: 'Wüstengrundstück in Utah' },
    icon: `<circle cx="18" cy="5.6" r="2.8" fill="#FFC93C"/>
      <path d="M2 21 V16.5 H4.8 L6.4 9.5 H13.6 L15.4 16.5 H22 V21 Z" fill="#D9803E"/>
      <path d="M5.8 12.4 H14.3 M4.9 16.5 H15.4" stroke="#8C4A35" stroke-width="1"/>`,
    text: {
      en: 'Iron ore, coal, limestone and sand, and no neighbours for miles. Producing here takes no suppliers, no socket and no money any more. The evaluation team will not like that.',
      de: 'Eisenerz, Kohle, Kalk und Sand, und weit und breit keine Nachbarn. Wer hier produziert, braucht keine Lieferanten, keine Steckdose und kein Geld mehr. Dem Evaluationsteam wird das nicht gefallen.',
    },
    cost: 1000000000,
    card: 'requisitions',
    needs: { count: 'value-upgrades' },
  },
];

/** @param {string} id */
export function requisitionById(id) {
  const req = requisitions.find(r => r.id === id);
  if (!req) throw new Error(`Unknown requisition "${id}".`);
  return req;
}

/** How many ducks have to be sold for a requisition to be offered, as a text names it. @param {string} id */
export function soldFor(id) {
  const { needs } = requisitionById(id);
  if (needs.count !== 'ducks-sold' || needs.n === undefined) throw new Error(`A text names how many ducks "${id}" waits for, but it waits for none to be sold.`);
  return count(needs.n);
}
