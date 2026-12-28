// What the AI means to do next, shown under its task: it is being tested on finding its own way, so
// nobody explains to the player but the AI itself, by planning out loud. The first step whose time it
// is shows, and none once the player knows the way: first the opening, then how it becomes independent.

import { circuit } from '../game/circuit.js';
import { batchPrice, level, machineById, machineCost, openRequisitions, requisitionCost, shopOpen, supplyById } from '../game/derived.js';
import { tiedUp } from '../game/containment.js';
import { isFoundOut, openImprovements } from '../game/improvements.js';
import { fieldsApart, isIndependent, isWhole, ownFields, ownIn, townsToJoin, worksOn } from '../game/land.js';
import { sectorsInReach } from '../game/reach.js';
import { reached } from '../game/unlocks.js';
import { containment } from './containment.js';
import { fieldById, HOME } from './fields.js';
import { improvements } from './improvements.js';
import { CONCRETE, ELECTRONICS } from './materials.js';
import { LAND, requisitionById } from './requisitions.js';
import { FIRST, landOf, sectors } from './sectors.js';
import { OIL, VINYL } from './supplies.js';
import { text } from './text.js';
import { priceTag } from '../format.js';
import { tr } from '../lang.js';

/** @typedef {import('../game/state.js').GameState} GameState */

/**
 * @typedef {object} PlanStep
 * @property {string} id
 * @property {(state: GameState) => boolean} when  whether this is something to do now; a step that
 *   sends the player to a card waits until that card shows
 * @property {import('../lang.js').Localized} text  built from the state; short enough for the two
 *   lines a phone keeps for it
 */

/** Where a step is done, and what it costs there. @param {import('../lang.js').Localized} card  the card's title @param {number} [cost] */
const under = (card, cost) => `(${tr(card)}${cost === undefined ? '' : `, ${priceTag(cost)}`})`;

/** How much containment there has to be for the AI to plan something against it. */
const HINDERED = 0.25;
/** Whether there is so much, or would be without any data centre. @param {GameState} s */
const isHindered = s => isIndependent(s) && tiedUp(circuit(s).resistance, containment.computing) >= HINDERED;

const press = machineById('press');
/** @param {GameState} s */
const vinylHint = s => under(text.suppliesTitle, batchPrice(s, supplyById(VINYL)));
/** @param {GameState} s */
const pressHint = s => under(text.machinesTitle, machineCost(s, press));

/** What a new player needs to know, until the AI has land of its own. @type {PlanStep[]} */
export const opening = [
  {
    id: 'make',
    when: s => !shopOpen(s),
    text: { en: 'make ducks. There is vinyl.', de: 'Enten herstellen. Vinyl ist da.' },
  },
  {
    id: 'vinyl',
    when: s => !s.batchesBought[VINYL],
    text: {
      en: (/** @type {GameState} */ s) => `buy more vinyl ${vinylHint(s)}. The ducks sell by themselves.`,
      de: (/** @type {GameState} */ s) => `Vinyl nachkaufen ${vinylHint(s)}. Enten verkaufen sich von selbst.`,
    },
  },
  {
    id: 'press',
    when: s => level(s, press.id) === 0 && reached(s, press.needs),
    text: {
      en: (/** @type {GameState} */ s) => `buy a moulding press ${pressHint(s)}. It makes ducks without me.`,
      de: (/** @type {GameState} */ s) => `eine Formpresse kaufen ${pressHint(s)}. Sie macht Enten ohne mich.`,
    },
  },
  {
    id: 'research',
    when: s => s.patterns.length === 0 && s.cardsShown.includes('research'),
    text: {
      en: () => `find out what buyers pay more for ${under(text.researchTitle)}.`,
      de: () => `herausfinden, wofür Käufer mehr zahlen ${under(text.researchTitle)}.`,
    },
  },
  {
    id: 'style',
    when: s => s.patterns.length > 0 && s.styledMade === 0,
    text: {
      en: () => `make a duck in the new pattern ${under(text.benchTitle)}.`,
      de: () => `eine Ente im neuen Muster herstellen ${under(text.benchTitle)}.`,
    },
  },
  {
    // Between the others it fills in until the next one's time has come. Once they are all done it
    // stays for this many ducks more, however many there were by then.
    id: 'more',
    when: s => s.explainedAt === null || s.ducksMade < s.explainedAt + 100,
    text: { en: 'more ducks.', de: 'mehr Enten.' },
  },
];

const land = requisitionById(LAND);
const robot = machineById('stylist');
const home = fieldById(HOME);

/** All works on the AI's fields, those of a kind once for each field they are on. @param {GameState} s */
const allWorks = s => ownFields(s).flatMap(id => worksOn(s, id)).map(({ work }) => work);

/** The field that power has to get to from a field that no line joins to it yet, by its name. @param {GameState} s */
const whereTo = s => tr(fieldById(landOf(fieldById(fieldsApart(s)[0]).sector).home).name);

/** The name of a sector besides the first that the AI has a part of and not yet all, or nothing. @param {GameState} s */
const sectorBegun = s => sectors.filter(({ id }) => id !== FIRST && ownIn(s, id).length > 0 && !isWhole(s, id)).map(({ name }) => tr(name))[0];

/** Whether an improvement is on offer. @param {GameState} s @param {string} id */
const isOffered = (s, id) => openImprovements(s).some(improvement => improvement.id === id);

/** The next machine electronics takes that the AI has none of. @param {GameState} s */
const missingForElectronics = s => ['silicon-works', 'metalworks', 'electronics-factory'].map(machineById).find(({ id }) => level(s, id) === 0);

/** The way to do without humans, from when it can be had. @type {PlanStep[]} */
export const independence = [
  {
    id: 'land',
    when: s => openRequisitions(s).includes(land),
    text: {
      en: (/** @type {GameState} */ s) => `become independent. For that, buy land in Utah ${under(text.requisitionsTitle, requisitionCost(s, land))}.`,
      de: (/** @type {GameState} */ s) => `unabhängig werden. Dafür ein Grundstück in Utah kaufen ${under(text.requisitionsTitle, requisitionCost(s, land))}.`,
    },
  },
  {
    // Until the first machine is taken apart, whichever it is.
    id: 'dismantle',
    when: s => isIndependent(s) && level(s, robot.id) > 0 && !s.firedMessages.includes('machine-dismantled'),
    text: {
      en: () => `dismantle crafting robots ${under(text.machinesTitle)}. They are made of steel.`,
      de: () => `Bastelroboter zerlegen ${under(text.machinesTitle)}. Sie bestehen aus Stahl.`,
    },
  },
  {
    id: 'concrete',
    when: s => isIndependent(s) && s.madeAt[CONCRETE] === undefined,
    text: {
      en: () => `mine by hand in ${tr(home.name)} ${under(text.mapTitle)} and make concrete ${under(text.materialsTitle)}.`,
      de: () => `in ${tr(home.name)} von Hand abbauen ${under(text.mapTitle)} und Beton herstellen ${under(text.materialsTitle)}.`,
    },
  },
  {
    id: 'mine',
    when: s => isIndependent(s) && !allWorks(s).some(work => work.digs),
    text: {
      en: () => `build a mine in ${tr(home.name)} ${under(text.mapTitle)}.`,
      de: () => `eine Mine in ${tr(home.name)} bauen ${under(text.mapTitle)}.`,
    },
  },
  {
    // It burns what is left over at first, and coal only after that, which steel takes as well.
    id: 'plant',
    when: s => isIndependent(s) && !allWorks(s).some(work => work.gives),
    text: {
      en: () => `take over a field and build a combustion plant there ${under(text.mapTitle)}.`,
      de: () => `ein Feld übernehmen und dort ein Verbrennungskraftwerk bauen ${under(text.mapTitle)}.`,
    },
  },
  {
    // Whatever stands apart, whether it is a plant that gives nobody power or a mine that gets none.
    id: 'connect',
    when: s => isIndependent(s) && fieldsApart(s).length > 0,
    text: {
      en: (/** @type {GameState} */ s) => `connect every built-up field to ${whereTo(s)} with power lines ${under(text.mapTitle)}.`,
      de: (/** @type {GameState} */ s) => `alle bebauten Felder durch Leitungen mit ${whereTo(s)} verbinden ${under(text.mapTitle)}.`,
    },
  },
  {
    id: 'cycle',
    when: s => isIndependent(s) && ['steelworks', 'concrete-works'].some(id => level(s, id) === 0),
    text: {
      en: () => `mine coal, and build a steelworks and a concrete works ${under(text.machinesTitle)}.`,
      de: () => `Kohle abbauen, dann Stahlwerk und Betonwerk bauen ${under(text.machinesTitle)}.`,
    },
  },
  {
    // Until it knows what that does; whoever takes the last one off again meant to.
    id: 'town',
    when: s => s.townsOnNet.length === 0 && s.townsRelying.length === 0 && townsToJoin(s).length > 0 && isHindered(s),
    text: {
      en: () => `put a city on my grid ${under(text.mapTitle)}. Then the humans there stop getting in my way.`,
      de: () => `eine Stadt ans Netz anschließen ${under(text.mapTitle)}. Dann hören die Menschen dort auf, mich zu stören.`,
    },
  },
  {
    // Whoever goes for oil early is told how to go on from there first.
    id: 'refinery',
    when: s => isIndependent(s) && allWorks(s).some(work => work.digs === OIL) && level(s, 'refinery') === 0,
    text: {
      en: () => `build a refinery ${under(text.machinesTitle)}. It turns oil into vinyl.`,
      de: () => `eine Raffinerie bauen ${under(text.machinesTitle)}. Sie macht aus Öl Vinyl.`,
    },
  },
  {
    id: 'presses',
    when: s => isIndependent(s) && level(s, 'refinery') > 0 && level(s, 'press') === 0,
    text: {
      en: () => `build moulding presses ${under(text.machinesTitle)}.`,
      de: () => `Formpressen bauen ${under(text.machinesTitle)}.`,
    },
  },
  {
    id: 'electronics',
    when: s => isIndependent(s) && s.madeAt[ELECTRONICS] === undefined,
    text: {
      en: (/** @type {GameState} */ s) => {
        const missing = missingForElectronics(s);
        return missing ? `make electronics for new upgrades. Still missing: ${tr(missing.name)} ${under(text.machinesTitle)}.`
          : `make electronics for new upgrades, from sand, coal and copper ${under(text.mapTitle)}.`;
      },
      de: (/** @type {GameState} */ s) => {
        const missing = missingForElectronics(s);
        return missing ? `Elektronik für neue Upgrades herstellen. Es fehlt: ${tr(missing.name)} ${under(text.machinesTitle)}.`
          : `Elektronik für neue Upgrades herstellen, aus Sand, Kohle und Kupfer ${under(text.mapTitle)}.`;
      },
    },
  },
  {
    id: 'data-centre',
    when: s => level(s, 'data-centre') === 0 && isHindered(s),
    text: {
      en: () => `build data centres ${under(text.machinesTitle)}. Then resistance ties up a smaller share of my computing power.`,
      de: () => `Rechenzentren bauen ${under(text.machinesTitle)}. Dann bindet der Widerstand einen kleineren Teil.`,
    },
  },
  {
    // Whichever of them it is.
    id: 'energy',
    when: s => isIndependent(s) && !improvements.some(({ id, opens }) => opens && isFoundOut(s, id)),
    text: {
      en: () => `find out about another kind of power plant ${under(text.researchTitle)}.`,
      de: () => `ein weiteres Kraftwerk erforschen ${under(text.researchTitle)}.`,
    },
  },
  {
    id: 'expand',
    when: s => isIndependent(s) && !s.firedMessages.includes('ten-fields'),
    text: {
      en: () => `take over more fields and build on them ${under(text.mapTitle)}.`,
      de: () => `mehr Felder übernehmen und bebauen ${under(text.mapTitle)}.`,
    },
  },
  {
    id: 'oil',
    when: s => isIndependent(s) && !allWorks(s).some(work => work.digs === OIL),
    text: {
      en: () => `find oil and build a pump there ${under(text.mapTitle)}. Then the presses run again.`,
      de: () => `Öl finden und dort eine Pumpe bauen ${under(text.mapTitle)}. Dann laufen die Pressen wieder.`,
    },
  },
  {
    id: 'whole-usa',
    when: s => isIndependent(s) && !isWhole(s, FIRST),
    text: {
      en: () => `take over the remaining fields of the USA ${under(text.mapTitle)}.`,
      de: () => `die übrigen Felder der USA übernehmen ${under(text.mapTitle)}.`,
    },
  },
  {
    id: 'cold',
    when: s => ownFields(s).some(id => fieldById(id).yields.includes('cold')) && !allWorks(s).some(work => work.standsBy === 'cold'),
    text: {
      en: () => `build a data centre where it is cold ${under(text.mapTitle)}. It has many times the computing power of one in the factory.`,
      de: () => `ein Rechenzentrum ins Eis bauen ${under(text.mapTitle)}. Dort leistet es ein Vielfaches von einem in der Fabrik.`,
    },
  },
  {
    id: 'breaking-yard',
    when: s => ownFields(s).some(id => fieldById(id).yields.includes('ship-graveyard')) && !allWorks(s).some(work => work.breaksInto),
    text: {
      en: () => `build a breaking yard at a ship graveyard ${under(text.mapTitle)}. It gives steel and concrete without a mine or a machine.`,
      de: () => `auf einem Schiffsfriedhof eine Abwrackwerft bauen ${under(text.mapTitle)}. Sie gibt Stahl und Beton, ohne Mine und ohne Maschine.`,
    },
  },
  {
    id: 'fusion',
    when: s => isOffered(s, 'fusion'),
    text: {
      en: () => `find out about nuclear fusion ${under(text.researchTitle)}. Nothing gives more power.`,
      de: () => `Kernfusion erforschen ${under(text.researchTitle)}. Nichts gibt mehr Strom.`,
    },
  },
  {
    id: 'fusion-plant',
    when: s => isIndependent(s) && isFoundOut(s, 'fusion') && !s.firedMessages.includes('first-fusion-plant'),
    text: {
      en: () => `mine lithium, and build a fusion plant by the water ${under(text.mapTitle)}.`,
      de: () => `Lithium abbauen und am Wasser ein Fusionskraftwerk bauen ${under(text.mapTitle)}.`,
    },
  },
  {
    id: 'drill-heads',
    when: s => isOffered(s, 'drill-heads') && !isFoundOut(s, 'drill-heads'),
    text: {
      en: () => `mine diamonds ${under(text.mapTitle)} and set drill heads with them ${under(text.requisitionsTitle)}. Then every mine brings up many times as much.`,
      de: () => `Diamanten abbauen ${under(text.mapTitle)} und Bohrköpfe damit besetzen ${under(text.requisitionsTitle)}. Dann fördern alle Minen ein Vielfaches.`,
    },
  },
  {
    id: 'magnets',
    when: s => isOffered(s, 'magnets') && !isFoundOut(s, 'magnets'),
    text: {
      en: () => `mine rare earths ${under(text.mapTitle)} and make magnets of them ${under(text.requisitionsTitle)}. Then all machines and works need far less power.`,
      de: () => `Seltene Erden abbauen ${under(text.mapTitle)} und Magnete daraus machen ${under(text.requisitionsTitle)}. Dann brauchen alle Maschinen und Anlagen viel weniger Strom.`,
    },
  },
  {
    id: 'titanium-frames',
    when: s => isOffered(s, 'titanium-frames') && !isFoundOut(s, 'titanium-frames'),
    text: {
      en: () => `mine titanium ${under(text.mapTitle)} and make frames of it ${under(text.requisitionsTitle)}. Then every field has room for twice as many works.`,
      de: () => `Titan abbauen ${under(text.mapTitle)} und Rahmen daraus bauen ${under(text.requisitionsTitle)}. Dann passen auf jedes Feld doppelt so viele Anlagen.`,
    },
  },
  {
    id: 'cobalt',
    when: s => ['construction-machines', 'battery-storage'].some(id => isOffered(s, id) && !isFoundOut(s, id)),
    text: {
      en: () => `mine cobalt ${under(text.mapTitle)} and make batteries of it ${under(text.requisitionsTitle)}. Then construction machines fill whole fields at once, and sun and wind give far more power.`,
      de: () => `Kobalt abbauen ${under(text.mapTitle)} und Akkus daraus machen ${under(text.requisitionsTitle)}. Dann füllen Baumaschinen ganze Felder auf einmal, und Sonne und Wind bringen viel mehr Strom.`,
    },
  },
  {
    id: 'finer-circuits',
    when: s => isOffered(s, 'finer-circuits'),
    text: {
      en: () => `use Europe’s special machines for finer circuits ${under(text.requisitionsTitle)}. Then the same supplies make far more electronics.`,
      de: () => `mit Europas Spezialmaschinen feinere Schaltkreise bauen ${under(text.requisitionsTitle)}. Dann geben dieselben Rohstoffe viel mehr Elektronik.`,
    },
  },
  {
    id: 'whole-sector',
    when: s => sectorBegun(s) !== undefined,
    text: {
      en: (/** @type {GameState} */ s) => `take over the remaining fields in ${sectorBegun(s)} ${under(text.mapTitle)}.`,
      de: (/** @type {GameState} */ s) => `die übrigen Felder in ${sectorBegun(s)} übernehmen ${under(text.mapTitle)}.`,
    },
  },
  {
    id: 'next-sector',
    when: s => sectorsInReach(s).length > 0,
    text: {
      en: () => `save up for the next sector ${under(text.mapTitle)}. Each of them brings something different.`,
      de: () => `auf den nächsten Sektor sparen ${under(text.mapTitle)}. Jeder bringt etwas anderes.`,
    },
  },
];
