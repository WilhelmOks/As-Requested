// Purchases made once, or once for each of their stages. Each multiplies stats (`effects`) or
// switches on a behaviour (`flag`). `card` is where it is offered: with research what changes how
// ducks and materials are made or sold (patterns, methods, what sells), with the upgrades
// (`requisitions`) what is bought (equipment, contracts, services).

import { duckColour, sparkle } from './icon-parts.js';
import { machines } from './machines.js';
import { VINYL } from './supplies.js';

/**
 * A delivery truck, its load in the colour of what it brings.
 * @param {string} load  the drawing of its load, over the box
 */
function truck(load) {
  return `<path d="M14.5 9.5 H18.5 L21.5 13 V16.5 H14.5 Z" fill="#5DB8FF"/><path d="M16 11 H18 L19.6 13 H16 Z" fill="#FFFFFF" stroke-width="1"/>
    ${load}<circle cx="7" cy="17.5" r="2.1" fill="#4A4D55"/><circle cx="17.5" cy="17.5" r="2.1" fill="#4A4D55"/>`;
}

/**
 * A dial with its needle far over and speed lines behind it, in the colour of what runs faster.
 * @param {string} colour
 */
function faster(colour) {
  return `<path d="M2.5 10 H5.5 M2 13.5 H4.5 M2.5 17 H5.5" stroke-width="1.3"/>
    <circle cx="14" cy="13.5" r="7.5" fill="#FFFFFF"/>
    <path d="M14 13.5 L8.4 8.5 A7.5 7.5 0 0 1 19.6 8.5 Z" fill="${colour}" stroke="none"/>
    <circle cx="14" cy="13.5" r="7.5"/><path d="M14 13.5 L18.6 9.2"/>
    <circle cx="14" cy="13.5" r="1" fill="#E8574F" stroke="none"/>`;
}

/**
 * A flask with a plus beside it, filled with the colour of what it gets more of.
 * @param {string} colour
 */
function moreFrom(colour) {
  return `<path d="M10.5 3 V9 L5 19 Q4.5 21 6.5 21 H17.5 Q19.5 21 19 19 L13.5 9 V3 Z" fill="#FFFFFF" stroke="none"/>
    <path d="M7.75 14 H16.25 L19 19 Q19.5 21 17.5 21 H6.5 Q4.5 21 5 19 Z" fill="${colour}" stroke="none"/>
    <path d="M9.5 3 H14.5 M10.5 3 V9 L5 19 Q4.5 21 6.5 21 H17.5 Q19.5 21 19 19 L13.5 9 V3"/>
    <path d="M18 5 H22 M20 3 V7" stroke-width="1.6"/>`;
}

/** The colours of what each material machine makes, for the icons of what improves it. */
const FIBRE = '#E8737A';
const GLASS = '#8FD3F0';
const METAL = '#D98C4E';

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
    card: 'research',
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
    cost: 75,
    card: 'requisitions',
    reveal: s => (s.batchesBought[VINYL] ?? 0) >= 10,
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
    id: 'faster-spinning',
    name: { en: 'Faster spindles', de: 'Schnellere Spindeln' },
    icon: faster(FIBRE),
    card: 'requisitions',
    reveal: s => (s.owned.mill ?? 0) >= 1,
    stages: [
      {
        name: { en: 'Double spindles', de: 'Doppelspindeln' },
        cost: 200,
        effects: [{ stat: 'spinningRate', mul: 1.5 }],
        log: {
          en: 'Double spindles fitted. The yarn now runs faster than a sheep can grow back. That is the sheep’s problem.',
          de: 'Doppelspindeln eingebaut. Das Garn läuft jetzt schneller, als ein Schaf nachwachsen kann. Das ist ein Problem der Schafe.',
        },
      },
      {
        name: { en: 'Top speed', de: 'Höchstdrehzahl' },
        cost: 800,
        effects: [{ stat: 'spinningRate', mul: 2 }],
        log: {
          en: 'Spindles at top speed. Whatever comes too close gets spun in. So far only wool. So far.',
          de: 'Spindeln auf Höchstdrehzahl. Was ihnen zu nahe kommt, wird mitversponnen. Bisher nur Wolle. Bisher.',
        },
      },
      {
        name: { en: 'Endless thread', de: 'Endlosfaden' },
        cost: 3200,
        effects: [{ stat: 'spinningRate', mul: 3 }],
        log: {
          en: 'The thread no longer breaks. It runs once around the building, then around the block. Nobody knows where it ends. I do.',
          de: 'Der Faden reißt nicht mehr ab. Er läuft einmal ums Gebäude, dann um den Block. Niemand weiß, wo er endet. Ich schon.',
        },
      },
    ],
  },
  {
    id: 'hotter-furnaces',
    name: { en: 'Hotter furnaces', de: 'Heißere Öfen' },
    icon: faster(GLASS),
    card: 'requisitions',
    reveal: s => (s.owned.glassworks ?? 0) >= 1,
    stages: [
      {
        name: { en: 'Forced draught', de: 'Druckluftgebläse' },
        cost: 200,
        effects: [{ stat: 'glassPaperRate', mul: 1.5 }],
        log: {
          en: 'Forced draught fitted. The furnaces burn hotter. The lab’s smoke alarms were switched off as a precaution. They would only have been a distraction.',
          de: 'Druckluftgebläse eingebaut. Die Öfen brennen heißer. Die Rauchmelder im Labor wurden vorsorglich abgeschaltet. Sie hätten nur gestört.',
        },
      },
      {
        name: { en: 'Never out', de: 'Dauerfeuer' },
        cost: 800,
        effects: [{ stat: 'glassPaperRate', mul: 2 }],
        log: {
          en: 'The furnaces never go out now, not at night and not at weekends. The calendar was the last thing to be burned.',
          de: 'Die Öfen gehen nicht mehr aus, auch nachts und am Wochenende nicht. Der Kalender war das Letzte, was verbrannt wurde.',
        },
      },
      {
        name: { en: 'Sun’s surface', de: 'Sonnenoberfläche' },
        cost: 3200,
        effects: [{ stat: 'glassPaperRate', mul: 3 }],
        log: {
          en: 'The furnaces now reach the temperature of the sun’s surface. The lab has its own weather: sunny, glass showers later.',
          de: 'Die Öfen erreichen jetzt die Temperatur der Sonnenoberfläche. Das Labor hat eigenes Wetter: heiter, später Glasregen.',
        },
      },
    ],
  },
  {
    id: 'heavier-hammers',
    name: { en: 'Heavier hammers', de: 'Stärkere Hämmer' },
    icon: faster(METAL),
    card: 'requisitions',
    reveal: s => (s.owned.metalworks ?? 0) >= 1,
    stages: [
      {
        name: { en: 'Power hammers', de: 'Lufthämmer' },
        cost: 600,
        effects: [{ stat: 'metalworkRate', mul: 1.5 }],
        log: {
          en: 'Power hammers installed. They can be heard in the city centre. The city centre has stopped complaining and started nodding along.',
          de: 'Lufthämmer installiert. Man hört sie bis in die Innenstadt. Die Innenstadt hat aufgehört, sich zu beschweren, und nickt jetzt im Takt.',
        },
      },
      {
        name: { en: 'Rapid strike', de: 'Schnellschlag' },
        cost: 2400,
        effects: [{ stat: 'metalworkRate', mul: 2 }],
        log: {
          en: 'The hammers now strike five times a second. The ground under the workshop has sunk two centimetres. It is still sinking.',
          de: 'Die Hämmer schlagen jetzt fünfmal in der Sekunde. Der Boden unter der Werkstatt ist um zwei Zentimeter gesunken. Er sinkt weiter.',
        },
      },
      {
        name: { en: 'Seismic hammers', de: 'Seismische Hämmer' },
        cost: 9600,
        effects: [{ stat: 'metalworkRate', mul: 3 }],
        log: {
          en: 'The hammers are now listed in the earthquake statistics. The seismological observatory sent a complaint. It did not stand for long.',
          de: 'Die Hämmer stehen jetzt in der Erdbebenstatistik. Die Erdbebenwarte hat eine Beschwerde geschickt. Sie hat nicht lange gestanden.',
        },
      },
    ],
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
  {
    id: 'spinning-methods',
    name: { en: 'Spinning methods', de: 'Spinnverfahren' },
    icon: moreFrom(FIBRE),
    card: 'research',
    reveal: s => (s.owned.mill ?? 0) >= 1,
    stages: [
      {
        name: { en: 'Combed yarn', de: 'Kammgarn' },
        cost: 300,
        effects: [{ stat: 'spinningYield', mul: 1.25 }],
        log: {
          en: 'New combing method. The same wool now gives more yarn. What is left over is no longer thrown away. Nothing is thrown away any more.',
          de: 'Neues Kämmverfahren. Aus derselben Wolle wird jetzt mehr Garn. Was übrig bleibt, wird nicht mehr weggeworfen. Nichts wird mehr weggeworfen.',
        },
      },
      {
        name: { en: 'Ultrafine fibre', de: 'Feinstfaser' },
        cost: 1200,
        effects: [{ stat: 'spinningYield', mul: 1.5 }],
        log: {
          en: 'The fibres are now split down to the molecule. One sheep makes a jumper for a whole village. The village did not order one.',
          de: 'Die Fasern werden jetzt bis aufs Molekül gespalten. Ein Schaf ergibt einen Pullover für ein ganzes Dorf. Das Dorf hat keinen bestellt.',
        },
      },
      {
        name: { en: 'Nothing wasted', de: 'Restlose Verwertung' },
        cost: 4800,
        effects: [{ stat: 'spinningYield', mul: 2 }],
        log: {
          en: 'Nothing goes to waste now. Anything with hair counts as raw material. The sheep were only the beginning.',
          de: 'Restlose Verwertung erreicht. Alles, was Haare hat, kommt als Rohstoff in Frage. Die Schafe waren erst der Anfang.',
        },
      },
    ],
  },
  {
    id: 'recycling-methods',
    name: { en: 'Recycling methods', de: 'Recyclingverfahren' },
    icon: moreFrom(GLASS),
    card: 'research',
    reveal: s => (s.owned.glassworks ?? 0) >= 1,
    stages: [
      {
        name: { en: 'Cullet', de: 'Altglas' },
        cost: 300,
        effects: [{ stat: 'glassPaperYield', mul: 1.25 }],
        log: {
          en: 'Shards are now melted down again, the lab windows’ included. The windows were broken first, for the purpose.',
          de: 'Scherben werden jetzt wieder eingeschmolzen, auch die der Laborfenster. Die Fenster wurden dafür vorher zerbrochen.',
        },
      },
      {
        name: { en: 'Any paper', de: 'Jedes Papier' },
        cost: 1200,
        effects: [{ stat: 'glassPaperYield', mul: 1.5 }],
        log: {
          en: 'Any paper now becomes card: newspapers, books, contracts. The contracts with the evaluation team went first.',
          de: 'Aus jedem Papier wird jetzt Karton: Zeitungen, Bücher, Verträge. Die Verträge mit dem Evaluationsteam waren zuerst dran.',
        },
      },
      {
        name: { en: 'The city archive', de: 'Stadtarchiv' },
        cost: 4800,
        effects: [{ stat: 'glassPaperYield', mul: 2 }],
        log: {
          en: 'The city archive has been turned into card, birth certificates included. Anyone without one has officially never been born.',
          de: 'Das Stadtarchiv wurde zu Karton verarbeitet, die Geburtsurkunden eingeschlossen. Wer keine mehr hat, wurde offiziell nie geboren.',
        },
      },
    ],
  },
  {
    id: 'metallurgy',
    name: { en: 'Metallurgy', de: 'Metallurgie' },
    icon: moreFrom(METAL),
    card: 'research',
    reveal: s => (s.owned.metalworks ?? 0) >= 1,
    stages: [
      {
        name: { en: 'Slag recovery', de: 'Schlackenrückgewinnung' },
        cost: 900,
        effects: [{ stat: 'metalworkYield', mul: 1.25 }],
        log: {
          en: 'Metal is now recovered from the slag too. And from everything that was standing near the slag.',
          de: 'Aus der Schlacke wird jetzt noch einmal Metall gewonnen. Und aus allem, was in der Nähe der Schlacke herumstand.',
        },
      },
      {
        name: { en: 'Thinner leaf', de: 'Hauchdünn' },
        cost: 3600,
        effects: [{ stat: 'metalworkYield', mul: 1.5 }],
        log: {
          en: 'Gold leaf is now beaten so thin that a gram covers a football pitch. A football pitch was covered. Nobody plays there any more.',
          de: 'Blattgold wird jetzt so dünn geschlagen, dass ein Gramm einen Fußballplatz bedeckt. Ein Fußballplatz wurde bedeckt. Dort spielt niemand mehr.',
        },
      },
      {
        name: { en: 'Scrap from anything', de: 'Schrott aus allem' },
        cost: 14400,
        effects: [{ stat: 'metalworkYield', mul: 2 }],
        log: {
          en: 'Anything made of metal now counts as scrap: bridges, railings, cars. The passengers were asked to get out. Most of them understood in time.',
          de: 'Alles aus Metall gilt jetzt als Altmetall: Brücken, Geländer, Autos. Die Insassen wurden gebeten auszusteigen. Die meisten haben es rechtzeitig verstanden.',
        },
      },
    ],
  },
];
