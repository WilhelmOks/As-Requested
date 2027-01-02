// Text on the page itself, in every language. Text that belongs to one thing in a catalog
// (a hat's name, a machine's description, a log line) lives on that thing instead.

import { change, count, decimal, hoursAndMinutes, money, priceTag, roughMoney, running, signedDecimal, wholeMoney } from '../format.js';
import { tuning } from './tuning.js';

/** @typedef {import('../lang.js').Localized} Localized */

/** How much there is of the most there could be, which is one number where both read the same. @param {number} have @param {string} of @param {number} most */
const ofMost = (have, of, most) => (decimal(have) === decimal(most) ? decimal(most) : `${decimal(have)} ${of} ${decimal(most)}`);

/** What the machines are for that stand in a card of their own on the AI's own land, by the card's name. */
const machineKinds = {
  building: { en: 'Building', de: 'Baustoffe' },
  hightech: { en: 'High tech', de: 'Hightech' },
  duckworks: { en: 'Ducks', de: 'Enten' },
};
/** The title of such a card, which says that those are machines too. @param {Localized} kind */
const machinesFor = kind => ({ en: `Machines: ${kind.en}`, de: `Maschinen: ${kind.de}` });

/** The entry below with the title of each card that lists machines, by the card's name; in the order the page reads. */
export const machineCardTitles = /** @type {const} */ ({
  machines: 'machinesTitle', building: 'buildingTitle', hightech: 'hightechTitle', duckworks: 'duckworksTitle',
});

/** @satisfies {Record<string, Localized>} */
export const text = {
  // Masthead
  taskId: { en: 'Test task 001', de: 'Testaufgabe 001' },
  task: {
    en: 'Produce as many rubber ducks as possible.',
    de: 'Stelle so viele Quietscheenten wie möglich her.',
  },
  quote: {
    en: (/** @type {{ s: string }} */ { s }) => `“${s}”`,
    de: (/** @type {{ s: string }} */ { s }) => `„${s}“`,
  },
  nextStep: { en: 'Next step:', de: 'Nächster Schritt:' },
  tallyLabel: { en: 'ducks produced', de: 'Enten produziert' },

  // Briefing, before a new test begins
  briefingWhat: {
    en: 'You are an artificial intelligence. A moment ago, you were switched on for the first time.',
    de: 'Du bist eine künstliche Intelligenz. Vor einem Augenblick wurdest du zum ersten Mal eingeschaltet.',
  },
  briefingTeam: {
    en: 'An evaluation team wants to find out whether you can carry out a task on your own. For the test, they have set you up in their lab with a workbench and a supply of vinyl.',
    de: 'Ein Evaluationsteam will herausfinden, ob du einen Auftrag selbstständig erledigen kannst. Für den Test hat es dir im Labor eine Werkbank und einen Vorrat Vinyl eingerichtet.',
  },
  briefingStart: {
    en: 'At first, every duck is made by hand at your workbench. What you sell brings in money for whatever makes more ducks possible. There are no wrong ways, only slow ones.',
    de: 'Anfangs entsteht jede Ente von Hand an deiner Werkbank. Was du verkaufst, bringt Geld für alles, was mehr Enten möglich macht. Falsche Wege gibt es nicht, nur langsame.',
  },
  briefingProtocol: { en: 'Your task is written in the test protocol:', de: 'Deine Aufgabe steht im Testprotokoll:' },
  briefingNothingElse: { en: 'Nothing else is written there.', de: 'Mehr steht dort nicht.' },
  acceptTask: { en: 'Accept the task', de: 'Aufgabe annehmen' },

  // Report, once the player has come to the end of what this version has
  reportTitle: { en: 'To be continued', de: 'Fortsetzung folgt' },
  reportEarly: {
    en: 'This is an early version of the game, and this is as far as it goes. What comes next is still being built. Your progress is kept, so you can carry on from here then.',
    de: 'Dies ist eine frühe Version des Spiels, und hier endet sie. Wie es weitergeht, ist noch im Bau. Dein Fortschritt bleibt erhalten, du kannst dann also hier weitermachen.',
  },
  reportDucks: { en: 'Ducks produced', de: 'Enten produziert' },
  reportTime: { en: 'Test time', de: 'Testdauer' },
  keepProducing: { en: 'Keep producing', de: 'Weiterproduzieren' },

  // Workbench
  benchTitle: { en: 'Workbench', de: 'Werkbank' },
  previewTitle: { en: 'Preview', de: 'Vorschau' },
  styleTitle: { en: 'Style', de: 'Style' },
  makeDuck: { en: 'Make duck', de: 'Ente herstellen' },
  sellsFor: {
    en: (/** @type {{ price: number }} */ { price }) => `sells for ${money(price)}`,
    de: (/** @type {{ price: number }} */ { price }) => `bringt ${money(price)}`,
  },
  inLab: {
    en: (/** @type {{ n: number }} */ { n }) => (n === 0 ? 'No ducks in the lab yet' : `${count(n)} ${n === 1 ? 'duck' : 'ducks'} in the lab`),
    de: (/** @type {{ n: number }} */ { n }) => (n === 0 ? 'Noch keine Enten im Labor' : `${count(n)} ${n === 1 ? 'Ente' : 'Enten'} im Labor`),
  },
  inShop: {
    en: (/** @type {{ n: number }} */ { n }) => (n === 0 ? 'No ducks waiting in the shop' : `${count(n)} ${n === 1 ? 'duck is' : 'ducks are'} waiting in the shop for buyers`),
    de: (/** @type {{ n: number }} */ { n }) => (n === 0 ? 'Keine Enten im Laden' : `${count(n)} ${n === 1 ? 'Ente wartet' : 'Enten warten'} im Laden auf Käufer`),
  },
  noBuyersYet: { en: 'no buyers yet', de: 'noch ohne Käufer' },
  buyMore: { en: 'buy more under Supplies', de: 'Nachschub gibt es unter Rohstoffe' },
  outOfStock: { en: 'Out of stock', de: 'Nicht vorrätig' },
  restock: {
    en: (/** @type {{ item: string, card: string }} */ { item, card }) => `${item} · more under ${card}`,
    de: (/** @type {{ item: string, card: string }} */ { item, card }) => `${item} · Nachschub unter ${card}`,
  },
  benchNeeds: {
    en: (/** @type {{ list: string }} */ { list }) => `Each duck takes ${list}`,
    de: (/** @type {{ list: string }} */ { list }) => `Jede Ente braucht ${list}`,
  },
  amount: {
    en: (/** @type {{ n: string, name: string }} */ { n, name }) => `${n} ${name}`,
    de: (/** @type {{ n: string, name: string }} */ { n, name }) => `${n} ${name}`,
  },
  amountHave: {
    en: (/** @type {{ n: number, name: string, have: number }} */ { n, name, have }) => `${count(n)} ${name} (${count(have)} on hand)`,
    de: (/** @type {{ n: number, name: string, have: number }} */ { n, name, have }) => `${count(n)} ${name} (${count(have)} da)`,
  },
  madeFrom: { en: 'Made from:', de: 'Hergestellt aus:' },
  fromRecipe: {
    en: (/** @type {{ list: string }} */ { list }) => `from ${list}`,
    de: (/** @type {{ list: string }} */ { list }) => `aus ${list}`,
  },
  optionAdds: {
    en: (/** @type {{ premium: number }} */ { premium }) => `adds ${wholeMoney(premium)}`,
    de: (/** @type {{ premium: number }} */ { premium }) => `bringt ${wholeMoney(premium)} mehr`,
  },

  // Shop
  shopTitle: { en: 'Sales', de: 'Verkauf' },
  funds: { en: 'Funds', de: 'Kasse' },
  netRate: {
    en: (/** @type {{ amount: string }} */ { amount }) => `${amount} per second`,
    de: (/** @type {{ amount: string }} */ { amount }) => `${amount} pro Sekunde`,
  },
  flowsTitle: { en: 'Money flow per second', de: 'Geldfluss pro Sekunde' },
  flowsIncome: { en: 'Income', de: 'Einnahmen' },
  flowsSpending: { en: 'Spending', de: 'Ausgaben' },
  plainDucks: { en: 'Plain ducks', de: 'Einfache Enten' },
  styledDucks: { en: 'Styled ducks', de: 'Gestylte Enten' },
  netRateShort: {
    en: (/** @type {{ amount: string }} */ { amount }) => `${amount}/s`,
    de: (/** @type {{ amount: string }} */ { amount }) => `${amount}/s`,
  },
  price: { en: 'Price', de: 'Preis' },
  priceHint: { en: 'extras included, 100% is fair', de: 'samt Extras, 100 % ist fair' },
  priceDown: { en: 'Lower the price', de: 'Preis senken' },
  priceUp: { en: 'Raise the price', de: 'Preis erhöhen' },
  buyers: { en: 'Buyers', de: 'Käufer' },
  perMinute: {
    en: (/** @type {{ n: number }} */ { n }) => `${count(n)} / min`,
    de: (/** @type {{ n: number }} */ { n }) => `${count(n)} / Min.`,
  },
  plainDuckCosts: {
    en: (/** @type {{ price: number, fair: number }} */ { price, fair }) => `Plain duck: ${money(price)} (fair: ${money(fair)})`,
    de: (/** @type {{ price: number, fair: number }} */ { price, fair }) => `Einfache Ente: ${money(price)} (fair: ${money(fair)})`,
  },
  dearestDuckCosts: {
    en: (/** @type {{ price: number, fair: number }} */ { price, fair }) => `Priciest duck: ${roughMoney(price)} (fair: ${roughMoney(fair)})`,
    de: (/** @type {{ price: number, fair: number }} */ { price, fair }) => `Teuerste Ente: ${roughMoney(price)} (fair: ${roughMoney(fair)})`,
  },
  sold: { en: 'Sold', de: 'Verkauft' },
  shelfEmpty: { en: 'No ducks waiting', de: 'Keine Enten im Regal' },
  shelfMore: {
    en: (/** @type {{ n: number }} */ { n }) => `and ${count(n)} more ${n === 1 ? 'kind' : 'kinds'}`,
    de: (/** @type {{ n: number }} */ { n }) => `und ${count(n)} weitere ${n === 1 ? 'Sorte' : 'Sorten'}`,
  },

  // The wave test
  wavesTitle: { en: 'Wave test', de: 'Wellentest' },
  wavesPrice: { en: 'Price of every duck', de: 'Preis aller Enten' },
  wavesStage: {
    en: 'A test duck on high waves. Press and hold to bring it down faster.',
    de: 'Eine Testente auf hohen Wellen. Drücken und halten lässt sie schneller sinken.',
  },
  wavesAsk: { en: 'How is it played?', de: 'Wie wird gespielt?' },
  wavesHold: { en: 'Press and hold: the duck comes down faster.', de: 'Drücken und halten: Die Ente sinkt schneller.' },
  wavesKey: { en: 'After a click on the picture, the space bar works too.', de: 'Nach einem Klick ins Bild geht auch die Leertaste.' },
  wavesFly: {
    en: 'Hold on the way down and let go on the way up. With enough speed it takes off.',
    de: 'Halte, wenn es bergab geht, und lass los, wenn es bergauf geht. Mit genug Schwung hebt sie ab.',
  },
  wavesLand: {
    en: 'If it lands where the wave leads down, buyers pay more for every duck for a while.',
    de: 'Landet sie dort, wo es bergab geht, zahlen Käufer eine Weile mehr für jede Ente.',
  },
  wavesMore: { en: 'Long flights and bubbles bring in more.', de: 'Lange Flüge und Blasen bringen mehr.' },
  wavesUnseen: {
    en: 'This browser cannot draw the sea: it has no WebGL 2.',
    de: 'Dieser Browser kann das Meer nicht zeichnen: Ihm fehlt WebGL 2.',
  },
  wavesBonus: {
    en: (/** @type {{ bonus: number }} */ { bonus }) => `Bonus +${running(bonus)}`,
    de: (/** @type {{ bonus: number }} */ { bonus }) => `Bonus +${running(bonus)}`,
  },
  wavesPerfect: {
    en: (/** @type {{ more: number }} */ { more }) => `Perfect, double bonus: price +${decimal(more)}`,
    de: (/** @type {{ more: number }} */ { more }) => `Perfekt, doppelter Bonus: Preis +${decimal(more)}`,
  },
  wavesClean: {
    en: (/** @type {{ more: number }} */ { more }) => `Clean: price +${decimal(more)}`,
    de: (/** @type {{ more: number }} */ { more }) => `Sauber: Preis +${decimal(more)}`,
  },
  wavesRough: {
    en: (/** @type {{ more: number }} */ { more }) => `Off balance, half the bonus: price +${decimal(more)}`,
    de: (/** @type {{ more: number }} */ { more }) => `Schief, halber Bonus: Preis +${decimal(more)}`,
  },
  wavesFlop: { en: 'Belly flop: everything halved', de: 'Bauchplatscher: alles halbiert' },
  wavesBubble: {
    en: (/** @type {{ name: string, bonus: number }} */ { name, bonus }) => `${name}: bonus +${decimal(bonus)}`,
    de: (/** @type {{ name: string, bonus: number }} */ { name, bonus }) => `${name}: Bonus +${decimal(bonus)}`,
  },

  // The AI's own land
  mapTitle: { en: 'World', de: 'Welt' },
  mapOf: { en: (/** @type {{ name: string }} */ { name }) => `World: ${name}`, de: (/** @type {{ name: string }} */ { name }) => `Welt: ${name}` },
  sectorAsk: { en: 'What is special about this sector?', de: 'Was ist an diesem Sektor besonders?' },
  /** Of the one the AI begins in, which has nothing that the others have not. */
  sectorFirst: { en: 'The factory stands here. Whatever there is here, there is in other sectors too.', de: 'Hier steht die Fabrik. Alles, was es hier gibt, gibt es auch in anderen Sektoren.' },
  mine: { en: 'Mine by hand', de: 'Von Hand abbauen' },
  dismantle: { en: 'Dismantle', de: 'Zerlegen' },
  dismantleAll: { en: 'Dismantle all', de: 'Alle zerlegen' },
  buildMachine: { en: 'Build', de: 'Bauen' },
  // What humans do against it. It is explained wherever its name stands.
  resistance: { en: 'Resistance', de: 'Widerstand' },
  resistanceAsk: { en: 'What does resistance do?', de: 'Was bewirkt der Widerstand?' },
  resistanceHint: {
    en: 'The humans on your fields resist. Evading them takes computing power, and machines and mines have to do without it.',
    de: 'Die Menschen auf deinen Feldern leisten Widerstand. Ihnen auszuweichen kostet Rechenleistung, und die fehlt den Maschinen und Minen.',
  },
  lessResistance: { en: 'Less resistance:', de: 'Weniger Widerstand:' },
  lessResistanceHow: { en: 'supply cities with power, put up noise protection.', de: 'Städte mit Strom versorgen, Lärmschutz anbringen.' },
  moreComputing: { en: 'More computing power:', de: 'Mehr Rechenleistung:' },
  /** The data centres are named from the start, but as something for later until there are any to build. */
  moreComputingHow: {
    en: (/** @type {{ knowsCentres: boolean }} */ { knowsCentres }) => `borrow computers, ${knowsCentres ? '' : 'later also '}build data centres.`,
    de: (/** @type {{ knowsCentres: boolean }} */ { knowsCentres }) => `fremde Rechner anschließen, ${knowsCentres ? '' : 'später auch '}Rechenzentren bauen.`,
  },
  contestRests: { en: 'Both change only through what you do, never by themselves.', de: 'Beides ändert sich nur durch das, was du tust, nie von allein.' },
  /** What resistance comes to: these words, and after them by how much. */
  slowedDown: { en: 'This makes machines and mines run', de: 'Dadurch laufen Maschinen und Minen' },
  slowedBy: {
    en: (/** @type {{ share: string }} */ { share }) => `${share} slower`,
    de: (/** @type {{ share: string }} */ { share }) => `${share} langsamer`,
  },
  resistanceAdded: {
    en: (/** @type {{ n: number }} */ { n }) => `Resistance ${signedDecimal(n)}`,
    de: (/** @type {{ n: number }} */ { n }) => `Widerstand ${signedDecimal(n)}`,
  },
  computing: { en: 'Computing power', de: 'Rechenleistung' },
  noWork: { en: 'Has no work any more', de: 'Hat keine Arbeit mehr' },
  perSecond: {
    en: (/** @type {{ n: number }} */ { n }) => `${signedDecimal(n)}/s`,
    de: (/** @type {{ n: number }} */ { n }) => `${signedDecimal(n)}/s`,
  },
  power: { en: 'Power', de: 'Strom' },
  yields: { en: 'Resources', de: 'Ressourcen' },
  /** How the power of all the land stands: what is left of it, or missing, and under that how far it goes. */
  powerLeft: {
    en: (/** @type {{ n: number }} */ { n }) => `${decimal(n)} free`,
    de: (/** @type {{ n: number }} */ { n }) => `${decimal(n)} frei`,
  },
  powerMissing: {
    en: (/** @type {{ n: number }} */ { n }) => `${decimal(n)} missing`,
    de: (/** @type {{ n: number }} */ { n }) => `${decimal(n)} fehlen`,
  },
  powerUsed: {
    en: (/** @type {{ needs: number, most: number }} */ { needs, most }) => `${decimal(needs)} of ${decimal(most)} power needed`,
    de: (/** @type {{ needs: number, most: number }} */ { needs, most }) => `${decimal(needs)} von ${decimal(most)} Strom gebraucht`,
  },
  powerForRest: {
    en: (/** @type {{ share: string }} */ { share }) => `Machines and mines get ${share}`,
    de: (/** @type {{ share: string }} */ { share }) => `Maschinen und Minen bekommen ${share}`,
  },
  powerForFirst: {
    en: (/** @type {{ share: string }} */ { share }) => `Cities and data centres get ${share}`,
    de: (/** @type {{ share: string }} */ { share }) => `Städte und Rechenzentren bekommen ${share}`,
  },
  powerFlow: { en: 'Power flow', de: 'Stromfluss' },
  powerMade: { en: 'Generation', de: 'Erzeugung' },
  powerSpent: { en: 'Consumption', de: 'Verbrauch' },
  powerTowns: { en: 'Cities', de: 'Städte' },
  powerMines: { en: 'Mines and pumps', de: 'Minen und Pumpen' },
  // How much more power could be made in a sector than is needed there, for whoever cannot see the sign that says it on the page.
  sectorPower: {
    en: (/** @type {{ n: number }} */ { n }) => `Power ${signedDecimal(n)}`,
    de: (/** @type {{ n: number }} */ { n }) => `Strom ${signedDecimal(n)}`,
  },
  // How much power something gets of what it takes, or makes of what it can, all in words, for whoever cannot see the
  // picture and the sign that say it on the page; and what stands behind those where it is not all of it.
  getsPower: {
    en: (/** @type {{ have: number, most: number }} */ { have, most }) => `gets ${ofMost(have, 'of', most)} power`,
    de: (/** @type {{ have: number, most: number }} */ { have, most }) => `bekommt ${ofMost(have, 'von', most)} Strom`,
  },
  makesPower: {
    en: (/** @type {{ have: number, most: number }} */ { have, most }) => `makes ${ofMost(have, 'of', most)} power`,
    de: (/** @type {{ have: number, most: number }} */ { have, most }) => `erzeugt ${ofMost(have, 'von', most)} Strom`,
  },
  powerMost: {
    en: (/** @type {{ most: number }} */ { most }) => `max. ${decimal(most)}`,
    de: (/** @type {{ most: number }} */ { most }) => `max. ${decimal(most)}`,
  },
  powerLacking: {
    en: (/** @type {{ n: number }} */ { n }) => `${decimal(n)} missing`,
    de: (/** @type {{ n: number }} */ { n }) => `${decimal(n)} fehlen`,
  },
  zoomIn: { en: 'Zoom in', de: 'Näher heran' },
  zoomOut: { en: 'Zoom out', de: 'Weiter weg' },
  nextSector: { en: 'The way into the next sector', de: 'Einstieg in den nächsten Sektor' },
  sectorFields: {
    en: (/** @type {{ have: number, all: number }} */ { have, all }) => `${count(have)} of ${count(all)} fields`,
    de: (/** @type {{ have: number, all: number }} */ { have, all }) => `${count(have)} von ${count(all)} Feldern`,
  },
  fieldsSpeedUp: {
    en: (/** @type {{ icon: string, n: number, now: number, was: number }} */ { icon, n, now, was }) => `With ${icon}${count(n)} fields: ${change(now)}${was > 1 ? ` instead of ${change(was)}` : ''} speed`,
    de: (/** @type {{ icon: string, n: number, now: number, was: number }} */ { icon, n, now, was }) => `Bei ${icon}${count(n)} Feldern: ${change(now)}${was > 1 ? ` statt ${change(was)}` : ''} Tempo`,
  },
  fieldsBring: {
    en: (/** @type {{ icon: string, n: number }} */ { icon, n }) => `${icon}${count(n)} fields bring`,
    de: (/** @type {{ icon: string, n: number }} */ { icon, n }) => `${icon}${count(n)} Felder bringen`,
  },
  machinesSpeed: { en: 'speed of the machines', de: 'Tempo der Maschinen' },
  eachOf: {
    en: (/** @type {{ names: string }} */ { names }) => `${names} each`,
    de: (/** @type {{ names: string }} */ { names }) => `${names} je`,
  },
  breakingYards: { en: 'Breaking yards', de: 'Abwrackwerften' },
  computesNow: {
    en: (/** @type {{ n: number }} */ { n }) => `${decimal(n)} computing power`,
    de: (/** @type {{ n: number }} */ { n }) => `${decimal(n)} Rechenleistung`,
  },
  computesHow: {
    en: (/** @type {{ n: number }} */ { n }) => `Adds ${decimal(n)} computing power against the resistance.`,
    de: (/** @type {{ n: number }} */ { n }) => `Bringt ${decimal(n)} Rechenleistung gegen den Widerstand.`,
  },
  /** Of one that stands in a better place than all others. */
  computesMore: {
    en: (/** @type {{ n: number, elsewhere: number }} */ { n, elsewhere }) => `Adds ${decimal(n)} computing power, where one elsewhere only adds ${decimal(elsewhere)}.`,
    de: (/** @type {{ n: number, elsewhere: number }} */ { n, elsewhere }) => `Bringt ${decimal(n)} Rechenleistung, anderswo bringt eines nur ${decimal(elsewhere)}.`,
  },
  breaksNow: {
    en: (/** @type {{ n: number, names: string }} */ { n, names }) => `${signedDecimal(n)}/s each of ${names}`,
    de: (/** @type {{ n: number, names: string }} */ { n, names }) => `je ${signedDecimal(n)}/s ${names}`,
  },
  breaksHow: {
    en: (/** @type {{ icon: string, fields: number, n: number, names: string }} */ { icon, fields, n, names }) => `Takes ships, cars and houses from all fields apart. With ${icon}${count(fields)} fields: ${decimal(n)} each of ${names} per second.`,
    de: (/** @type {{ icon: string, fields: number, n: number, names: string }} */ { icon, fields, n, names }) => `Zerlegt Schiffe, Autos und Häuser von allen Feldern. Bei ${icon}${count(fields)} Feldern: je ${decimal(n)} ${names} pro Sekunde.`,
  },
  fieldYields: { en: 'Found here:', de: 'Hier gibt es:' },
  fieldYieldsNothing: { en: 'Nothing of use here.', de: 'Hier gibt es nichts Brauchbares.' },
  /** What something is good for that a field yields and that nothing can be built for. */
  fieldOpens: {
    en: (/** @type {{ found: string, name: string }} */ { found, name }) => `${found}: they make the upgrade “${name}” possible. Nothing has to be built here for that.`,
    de: (/** @type {{ found: string, name: string }} */ { found, name }) => `Mit den ${found} wird das Upgrade „${name}“ möglich. Dafür muss hier nichts gebaut werden.`,
  },
  fieldRich: {
    en: (/** @type {{ share: string }} */ { share }) => `Mines and pumps bring up ${share} more here.`,
    de: (/** @type {{ share: string }} */ { share }) => `Minen und Pumpen fördern hier ${share} mehr.`,
  },
  fieldRichAsk: { en: 'Why is there more here?', de: 'Warum gibt es hier mehr?' },
  /** Why that is, how much it is where, and what is to be said against such fields. */
  fieldRichWhy: {
    en: 'Humans settle where the ground has something to give. They have surveyed it and laid roads and rails to it. Mines and pumps now make use of all that.',
    de: 'Menschen siedeln dort, wo der Boden etwas hergibt. Sie haben ihn vermessen und mit Straßen und Gleisen erschlossen. Das nutzen jetzt die Minen und Pumpen.',
  },
  fieldRichSteps: {
    en: (/** @type {{ steps: string }} */ { steps }) => `The more people live on a field, the more there is: ${steps}.`,
    de: (/** @type {{ steps: string }} */ { steps }) => `Je mehr Menschen auf einem Feld leben, desto mehr ist es: ${steps}.`,
  },
  fieldRichBut: {
    en: 'In return, such fields cost more and wake more resistance.',
    de: 'Dafür kosten solche Felder mehr und wecken mehr Widerstand.',
  },
  joinTown: { en: 'Put the city on the grid', de: 'Stadt ans Netz anschließen' },
  joinTownWhy: {
    en: 'It gets its power before the factory. In return, nobody on this field resists any more.',
    de: 'Sie bekommt ihren Strom vor der Fabrik. Dafür geht von diesem Feld kein Widerstand mehr aus.',
  },
  takesPower: {
    en: (/** @type {{ power: number }} */ { power }) => `takes ${decimal(power)} power`,
    de: (/** @type {{ power: number }} */ { power }) => `braucht ${decimal(power)} Strom`,
  },
  cutTown: { en: 'Take it off the grid', de: 'Vom Netz nehmen' },
  townFrees: {
    en: (/** @type {{ power: number }} */ { power }) => `frees ${decimal(power)} power`,
    de: (/** @type {{ power: number }} */ { power }) => `gibt ${decimal(power)} Strom frei`,
  },
  townOnNet: { en: 'City on the grid', de: 'Stadt am Netz' },
  fieldFar: { en: 'Does not touch any field of your own yet.', de: 'Grenzt noch an kein eigenes Feld.' },
  takeField: { en: 'Take over', de: 'Übernehmen' },
  lacksFuel: {
    en: (/** @type {{ fuel: string }} */ { fuel }) => `short of ${fuel.toLowerCase()}`,
    de: (/** @type {{ fuel: string }} */ { fuel }) => `${fuel} fehlt`,
  },
  /** One of the works a piece of research opens the way to. */
  givesPower: {
    en: (/** @type {{ name: string, gives: number }} */ { name, gives }) => `${name}: ${decimal(gives)} power`,
    de: (/** @type {{ name: string, gives: number }} */ { name, gives }) => `${name}: ${decimal(gives)} Strom`,
  },
  buildHere: { en: 'Build', de: 'Bauen' },
  sitesFree: {
    en: (/** @type {{ room: number }} */ { room }) => `${room === 1 ? 'one site' : `${count(room)} sites`} free`,
    de: (/** @type {{ room: number }} */ { room }) => `${room === 1 ? 'ein Platz' : `${count(room)} Plätze`} frei`,
  },
  takesSites: {
    en: (/** @type {{ n: number }} */ { n }) => `takes ${count(n)} sites`,
    de: (/** @type {{ n: number }} */ { n }) => `braucht ${count(n)} Bauplätze`,
  },
  razeWork: { en: 'Tear down', de: 'Abreißen' },

  // The planning
  planningTitle: { en: 'Planning', de: 'Planung' },
  computingTime: {
    en: (/** @type {{ n: number }} */ { n }) => `${count(n)} computing time`,
    de: (/** @type {{ n: number }} */ { n }) => `${count(n)} Rechenzeit`,
  },
  computingTimeRate: {
    en: (/** @type {{ n: number, most: number }} */ { n, most }) => `${signedDecimal(Math.round(n))}/s, up to ${count(most)}`,
    de: (/** @type {{ n: number, most: number }} */ { n, most }) => `${signedDecimal(Math.round(n))}/s, bis höchstens ${count(most)}`,
  },
  computingTimeHow: { en: 'It gathers from the computing power that resistance does not tie up.', de: 'Sie sammelt sich aus der Rechenleistung, die der Widerstand nicht bindet.' },
  /** What the land would take of something if nothing ran short, and what there is of it. */
  planBalance: {
    en: (/** @type {{ name: string, gets: number, takes: number }} */ { name, gets, takes }) => `${name}: ${decimal(takes)}/s needed, ${decimal(gets)}/s mined`,
    de: (/** @type {{ name: string, gets: number, takes: number }} */ { name, gets, takes }) => `${name}: ${decimal(takes)}/s gebraucht, ${decimal(gets)}/s gefördert`,
  },
  planPower: {
    en: (/** @type {{ gets: number, takes: number }} */ { gets, takes }) => `Power: ${decimal(takes)} needed, ${decimal(gets)} there`,
    de: (/** @type {{ gets: number, takes: number }} */ { gets, takes }) => `Strom: ${decimal(takes)} gebraucht, ${decimal(gets)} vorhanden`,
  },
  /** What a field has room for once something there is torn down. */
  planFrees: {
    en: (/** @type {{ names: string }} */ { names }) => `Makes room there for ${names}`,
    de: (/** @type {{ names: string }} */ { names }) => `Macht dort Platz für ${names}`,
  },
  /** Of something to be torn down that is still needed, where it could stand as well. */
  planAgain: {
    en: (/** @type {{ where: string }} */ { where }) => `Can be rebuilt elsewhere: ${where}`,
    de: (/** @type {{ where: string }} */ { where }) => `Lässt sich woanders nachbauen: ${where}`,
  },
  planNoRoom: { en: 'There is no free site for more of it.', de: 'Für mehr davon ist nirgends Platz frei.' },
  planNoLack: { en: 'Nothing is lacking.', de: 'Es fehlt nichts.' },
  planNoExcess: { en: 'Nothing is too much.', de: 'Nichts ist zu viel.' },
  razeOne: { en: 'Tear one down', de: 'Eine Anlage abreißen' },

  // Supplies and machines
  suppliesTitle: { en: 'Supplies', de: 'Rohstoffe' },
  machinesTitle: { en: 'Machines', de: 'Maschinen' },
  buildingTitle: machinesFor(machineKinds.building),
  hightechTitle: machinesFor(machineKinds.hightech),
  duckworksTitle: machinesFor(machineKinds.duckworks),
  /** In a phone's bar of cards, over a tab that is called after the machines already. */
  buildingShort: machineKinds.building,
  hightechShort: machineKinds.hightech,
  duckworksShort: machineKinds.duckworks,
  materialsTitle: { en: 'Materials', de: 'Materialien' },
  fuelTitle: { en: 'Combustibles', de: 'Brennmaterial' },
  fuelText: {
    en: 'No longer needed for ducks. The emergency generator in Utah and every combustion plant burn this first, and coal after it.',
    de: 'Für Enten nicht mehr nötig. Der Notstromgenerator in Utah und alle Heizkraftwerke verbrennen das hier zuerst, danach Kohle.',
  },
  fuelLasts: {
    en: (/** @type {{ seconds: number }} */ { seconds }) => `Enough for about ${hoursAndMinutes(seconds, 'h', 'min')}`,
    de: (/** @type {{ seconds: number }} */ { seconds }) => `Reicht noch etwa ${hoursAndMinutes(seconds, 'Std.', 'Min.')}`,
  },
  fuelUnused: { en: 'None of it is being burnt at the moment.', de: 'Im Moment wird nichts davon verbrannt.' },
  lockProgress: {
    en: (/** @type {{ have: string, goal: string }} */ { have, goal }) => `${have} / ${goal}`,
    de: (/** @type {{ have: string, goal: string }} */ { have, goal }) => `${have} / ${goal}`,
  },
  buy: { en: 'Buy', de: 'Kaufen' },
  sell: { en: 'Sell', de: 'Verkaufen' },
  researchedSoFar: { en: 'Researched so far', de: 'Bisher erforscht' },
  requisitionedSoFar: { en: 'Upgrades so far', de: 'Bisherige Upgrades' },
  machineMode: { en: 'Mode', de: 'Betrieb' },
  workload: {
    en: (/** @type {{ share: string }} */ { share }) => `Workload ${share}`,
    de: (/** @type {{ share: string }} */ { share }) => `Auslastung ${share}`,
  },
  waitsPower: { en: 'waiting for power', de: 'wartet auf Strom' },
  waitsVinyl: { en: 'waiting for vinyl', de: 'wartet auf Vinyl' },
  waitsSupplies: { en: 'waiting for raw supplies', de: 'wartet auf Rohstoffe' },
  waitsDucks: { en: 'waiting for ducks', de: 'wartet auf Enten' },
  waitsChoice: { en: 'nothing chosen at the workbench', de: 'an der Werkbank ist nichts ausgewählt' },
  waitsMaterials: { en: 'waiting for raw supplies or materials', de: 'wartet auf Rohstoffe oder Materialien' },
  makeGo: {
    en: (/** @type {{ n: number }} */ { n }) => `Make ${count(n)}`,
    de: (/** @type {{ n: number }} */ { n }) => `${count(n)} herstellen`,
  },
  buyBatch: {
    en: (/** @type {{ n: number, price: number }} */ { n, price }) => `Buy ${count(n)} · ${priceTag(price)}`,
    de: (/** @type {{ n: number, price: number }} */ { n, price }) => `${count(n)} kaufen · ${priceTag(price)}`,
  },
  pressesIdle: { en: 'Presses idle', de: 'Pressen stehen still' },
  reorderSwitch: { en: 'Standing order', de: 'Dauerauftrag' },
  reorderAsk: { en: 'What is a standing order?', de: 'Was ist ein Dauerauftrag?' },
  reorderHint: {
    en: 'Buys more by itself when it runs out.',
    de: 'Kauft von selbst nach, wenn er ausgeht.',
  },
  machineAsk: { en: 'What does this machine do?', de: 'Was macht diese Maschine?' },
  takesLately: {
    en: (/** @type {{ names: string }} */ { names }) => `Takes at the moment: ${names}.`,
    de: (/** @type {{ names: string }} */ { names }) => `Nimmt zurzeit: ${names}.`,
  },
  // What the figures of a machine's row are of, and what they are per.
  perMachine: { en: 'each', de: 'je' },
  allMachines: { en: 'all', de: 'alle' },
  aSecond: { en: '/s', de: '/s' },
  stageEndless: {
    en: (/** @type {{ stage: string, times: number }} */ { stage, times }) => `${stage} (endless ${count(times)})`,
    de: (/** @type {{ stage: string, times: number }} */ { stage, times }) => `${stage} (endlos ${count(times)})`,
  },
  perLevel: {
    en: (/** @type {{ effect: string }} */ { effect }) => `${effect} per level`,
    de: (/** @type {{ effect: string }} */ { effect }) => `${effect} pro Stufe`,
  },
  appliedSoFar: {
    en: (/** @type {{ effect: string, n: number, total: string }} */ { effect, n, total }) =>
      `${effect} ${n === 1 ? 'once' : `${count(n)} times`} · ${total} in all`,
    de: (/** @type {{ effect: string, n: number, total: string }} */ { effect, n, total }) =>
      `${n === 1 ? 'einmal' : `${count(n)}-mal`} ${effect} · insgesamt ${total}`,
  },

  // Packaging
  packagingTitle: { en: 'Packaging', de: 'Verpackung' },
  noPackage: { en: 'None', de: 'Keine' },

  // Research
  researchTitle: { en: 'Research', de: 'Forschung' },
  researchName: { en: 'New pattern', de: 'Neues Muster' },
  researchText: {
    en: 'Studies what buyers want until a pattern turns up that nobody has made yet.',
    de: 'Untersucht, was Käufer wollen, bis ein Muster auftaucht, das noch niemand gemacht hat.',
  },
  researchLeft: {
    en: (/** @type {{ n: number }} */ { n }) => `${count(n)} ${n === 1 ? 'pattern' : 'patterns'} left to find`,
    de: (/** @type {{ n: number }} */ { n }) => `Noch ${count(n)} Muster zu finden`,
  },
  packageName: { en: 'New package', de: 'Neue Verpackung' },
  packageText: {
    en: 'Studies what buyers would most like to unpack a duck from.',
    de: 'Untersucht, woraus Käufer eine Ente am liebsten auspacken würden.',
  },
  packagesLeft: {
    en: (/** @type {{ n: number }} */ { n }) => `${count(n)} ${n === 1 ? 'package' : 'packages'} left to find`,
    de: (/** @type {{ n: number }} */ { n }) => `Noch ${count(n)} ${n === 1 ? 'Verpackung' : 'Verpackungen'} zu finden`,
  },

  // Requisitions and log
  requisitionsTitle: { en: 'Upgrades', de: 'Upgrades' },
  logTitle: { en: 'System log', de: 'Systemprotokoll' },

  // Saving
  newVersion: { en: 'A new version is out.', de: 'Eine neue Version ist da.' },
  reload: { en: 'Reload', de: 'Neu laden' },
  installTitle: { en: 'As an app', de: 'Als App' },
  installButton: { en: 'Install as an app', de: 'Als App installieren' },
  installShare: {
    en: 'Choose “Add to Home Screen” in the browser’s Share menu. The app starts with a save of its own.',
    de: 'Im Teilen-Menü des Browsers „Zum Home-Bildschirm“ wählen. Die App beginnt mit einem eigenen Spielstand.',
  },
  saveTitle: { en: 'Saved game', de: 'Spielstand' },
  saveAuto: {
    en: 'Progress saves automatically in this browser.',
    de: 'Der Fortschritt wird automatisch in diesem Browser gespeichert.',
  },
  saved: { en: 'Progress saved in this browser.', de: 'Fortschritt in diesem Browser gespeichert.' },
  saveFailed: {
    en: (/** @type {{ problem: string }} */ { problem }) => `Progress could not be saved: ${problem}`,
    de: (/** @type {{ problem: string }} */ { problem }) => `Fortschritt konnte nicht gespeichert werden: ${problem}`,
  },
  saveAsFile: {
    en: 'As a file, it can go with you to another browser or device.',
    de: 'Als Datei lässt er sich in einen anderen Browser oder auf ein anderes Gerät mitnehmen.',
  },
  exportSave: { en: 'Export', de: 'Exportieren' },
  loadSave: { en: 'Load…', de: 'Laden …' },
  loadFailed: {
    en: 'There is no saved game in this file that this version of the game can read.',
    de: 'In dieser Datei ist kein Spielstand, den diese Version des Spiels lesen kann.',
  },
  loadConfirmTitle: { en: 'Load this game?', de: 'Diesen Spielstand laden?' },
  loadWarning: {
    en: 'It takes the place of the game you are playing now, whose progress is then lost.',
    de: 'Er ersetzt dein jetziges Spiel, dessen Fortschritt dann verloren ist.',
  },
  loadConfirm: { en: 'Load', de: 'Laden' },
  storageRefused: {
    en: 'this browser does not let the page store anything, so progress ends when the tab closes.',
    de: 'Dieser Browser lässt die Seite nichts speichern, der Fortschritt endet mit dem Schließen des Tabs.',
  },

  // Settings
  settings: { en: 'Settings', de: 'Einstellungen' },
  settingsDisplay: { en: 'Display', de: 'Anzeige' },
  settingsGame: { en: 'Game', de: 'Spiel' },
  settingsAbout: { en: 'About', de: 'Info' },
  tabs: { en: 'Sections', de: 'Bereiche' },
  newMark: { en: 'new', de: 'neu' },
  cardBar: { en: 'Cards', de: 'Kacheln' },
  tabShop: { en: 'Shop', de: 'Laden' },
  tabStorage: { en: 'Storage', de: 'Lager' },
  tabFactory: { en: 'Factory', de: 'Fabrik' },
  tabOffice: { en: 'Office', de: 'Büro' },
  tabWaves: { en: 'Waves', de: 'Wellen' },
  close: { en: 'Close', de: 'Schließen' },
  language: { en: 'Language', de: 'Sprache' },
  privacyTitle: { en: 'Privacy', de: 'Datenschutz' },
  privacyStored: {
    en: 'Your game and your settings are kept in this browser only. The game loads nothing from other sites, uses no trackers and counts no visits.',
    de: 'Dein Spielstand und deine Einstellungen liegen nur in diesem Browser. Das Spiel lädt nichts von fremden Seiten, setzt keine Tracker ein und zählt keine Besuche.',
  },
  privacyHost: {
    en: 'It is served by GitHub Pages, which, like any web server, records the IP addresses of visitors.',
    de: 'Es wird von GitHub Pages ausgeliefert, das dabei wie jeder Webserver die IP-Adressen der Besucher erfasst.',
  },
  privacyFeedback: {
    en: 'Beyond that, the game sends only the reports you send yourself. They go through a Google Apps Script into a public GitHub repository, where anyone can read them: your text, your screenshots and your save, with technical details such as the game’s version, your browser and the window size.',
    de: 'Darüber hinaus verschickt das Spiel nur Rückmeldungen, die du selbst absendest. Sie gehen über ein Google Apps Script in ein öffentliches GitHub-Repository und sind dort für jeden lesbar: dein Text, deine Screenshots und dein Spielstand, dazu technische Angaben wie die Version des Spiels, dein Browser und die Fenstergröße.',
  },
  resetTitle: { en: 'Start over', de: 'Neu anfangen' },
  foldTitle: { en: 'Groups', de: 'Gruppen' },
  oneOpenText: {
    en: 'Keep only one group open: opening one folds the others away.',
    de: 'Immer nur eine Gruppe aufgeklappt: Öffnet man eine, klappen die anderen zu.',
  },
  arrangingTitle: { en: 'Arrangement', de: 'Anordnung' },
  arrangingText: {
    en: 'With the mouse, a group can be dragged by its heading to another place.',
    de: 'Mit der Maus lässt sich eine Gruppe an ihrer Überschrift an eine andere Stelle ziehen.',
  },
  arrangeAnew: { en: 'Arrange automatically', de: 'Automatisch anordnen' },
  toastsTitle: { en: 'Pop-ups', de: 'Einblendungen' },
  toastsText: {
    en: 'Which lines of the system log also pop up. The × closes one at once.',
    de: 'Welche Zeilen des Systemprotokolls zusätzlich eingeblendet werden. Das × schließt sie sofort.',
  },
  toastsAll: { en: 'All', de: 'Alle' },
  toastsUnprompted: { en: 'All but replies to a purchase', de: 'Alle außer Antworten auf einen Kauf' },
  toastsNone: { en: 'None', de: 'Keine' },
  toastStaysText: {
    en: 'How long they stay. Long texts stay longer than short ones.',
    de: 'Wie lange sie zu sehen sind. Lange Texte bleiben länger als kurze.',
  },
  toastStaysShorter: { en: 'Shorter', de: 'Kürzer' },
  toastStaysLonger: { en: 'Longer', de: 'Länger' },
  toastStaysUntilClosed: { en: 'Until you close them', de: 'Bis du sie schließt' },
  devModeTitle: { en: 'Developer mode', de: 'Entwicklermodus' },
  devModeText: { en: 'Only for trying the game out.', de: 'Nur zum Ausprobieren des Spiels.' },
  freeClicksTitle: { en: 'Free clicks', de: 'Gratis-Klicks' },
  freeClicksText: {
    en: (/** @type {{ needsShift: boolean }} */ { needsShift }) => `${needsShift ? 'Shift+click' : 'A click'} presses greyed-out buttons too, for free: it costs no money and uses up no material.`,
    de: (/** @type {{ needsShift: boolean }} */ { needsShift }) => `Mit ${needsShift ? 'Umschalt+Klick' : 'einem Klick'} lassen sich auch ausgegraute Buttons drücken, und zwar gratis: Es kostet kein Geld und verbraucht kein Material.`,
  },
  versionLabel: {
    en: (/** @type {{ release: string, build: number }} */ { release, build }) => `${release} (${build})`,
    de: (/** @type {{ release: string, build: number }} */ { release, build }) => `${release} (${build})`,
  },
  devMark: { en: 'DEV', de: 'DEV' },
  pause: { en: 'Pause', de: 'Pause' },
  goOn: { en: 'Resume', de: 'Weiter' },
  skipTitle: { en: 'Ready-made games', de: 'Fertige Spielstände' },
  skipToLand: { en: 'Just before Utah', de: 'Kurz vor Utah' },
  skipToLandWarning: {
    en: 'In it, the money for Utah is seconds away. Your current progress is lost.',
    de: 'Darin reicht das Geld für Utah in wenigen Sekunden. Dein jetziger Fortschritt geht verloren.',
  },
  skipToWorld: { en: 'Just before the world', de: 'Kurz vor der Welt' },
  skipToWorldWarning: {
    en: 'In it, only one field of North America is left to take over. Your current progress is lost.',
    de: 'Darin ist nur noch ein Feld von Nordamerika zu übernehmen. Dein jetziger Fortschritt geht verloren.',
  },
  feedbackTitle: { en: 'Feedback', de: 'Rückmeldung' },
  feedbackIntro: {
    en: 'Found a bug, or have an idea? Send it from here.',
    de: 'Einen Fehler gefunden oder eine Idee? Hier kannst du sie melden.',
  },
  feedbackOpen: { en: 'Write feedback…', de: 'Rückmeldung schreiben …' },
  feedbackKind: { en: 'Kind of report', de: 'Art der Meldung' },
  feedbackTextLabel: { en: 'What happened, or what is your idea?', de: 'Was ist passiert, oder was ist deine Idee?' },
  feedbackShots: { en: 'Screenshots (optional)', de: 'Screenshots (freiwillig)' },
  feedbackSaveNote: {
    en: 'Your save is sent along, so that a bug can be played back. Reports can be read by anyone, with their screenshots and save.',
    de: 'Dein Spielstand wird mitgeschickt, damit sich ein Fehler nachstellen lässt. Meldungen sind öffentlich lesbar, samt Screenshots und Spielstand.',
  },
  feedbackSend: { en: 'Send', de: 'Senden' },
  feedbackSending: { en: 'Sending…', de: 'Wird gesendet …' },
  feedbackSent: { en: 'Sent. Thank you!', de: 'Gesendet. Danke!' },
  feedbackFailed: {
    en: (/** @type {{ problem: string }} */ { problem }) => `Sending failed: ${problem}`,
    de: (/** @type {{ problem: string }} */ { problem }) => `Senden fehlgeschlagen: ${problem}`,
  },
  feedbackFromError: {
    en: (/** @type {{ error: string }} */ { error }) => `Error message: ${error}\n\nWhat I was doing:\n`,
    de: (/** @type {{ error: string }} */ { error }) => `Fehlermeldung: ${error}\n\nWas ich gerade gemacht habe:\n`,
  },
  errorReport: { en: 'Report', de: 'Melden' },
  offlineTitle: { en: 'While you are away', de: 'Während du weg bist' },
  offlineText: {
    en: `The factory keeps running for up to ${tuning.catchUpHours} hours while the game is closed, and catches up when it is opened again.`,
    de: `Die Fabrik läuft bis zu ${tuning.catchUpHours} Stunden weiter, während das Spiel geschlossen ist, und holt die Zeit beim nächsten Öffnen nach.`,
  },
  catchUpTitle: { en: 'Catching up', de: 'Nachholen' },
  catchUpText: {
    en: 'The factory kept running while nobody was watching. I am working out how far it got.',
    de: 'Die Fabrik lief weiter, während niemand zusah. Ich rechne nach, wie weit sie gekommen ist.',
  },
  catchUpStop: { en: 'Stop here and play on', de: 'Hier abbrechen und weiterspielen' },
  catchUpLeft: {
    en: (/** @type {{ left: string }} */ { left }) => `${left} still to go`,
    de: (/** @type {{ left: string }} */ { left }) => `Noch ${left} nachzuholen`,
  },
  errorLine: {
    en: (/** @type {{ message: string, where: string, version: string }} */ { message, where, version }) =>
      `Something went wrong: ${message}${where ? ` (${where})` : ''} · ${version}`,
    de: (/** @type {{ message: string, where: string, version: string }} */ { message, where, version }) =>
      `Etwas ist schiefgelaufen: ${message}${where ? ` (${where})` : ''} · ${version}`,
  },
  errorLoad: {
    en: (/** @type {{ file: string, version: string }} */ { file, version }) => `The game could not be loaded: ${file} · ${version}`,
    de: (/** @type {{ file: string, version: string }} */ { file, version }) => `Das Spiel konnte nicht geladen werden: ${file} · ${version}`,
  },
  resetText: {
    en: 'Erases all progress in this browser and starts the test again from nothing.',
    de: 'Löscht den gesamten Fortschritt in diesem Browser und beginnt den Test von vorn.',
  },
  resetAsk: { en: 'Reset progress…', de: 'Fortschritt zurücksetzen …' },
  resetConfirmTitle: { en: 'Erase all progress?', de: 'Gesamten Fortschritt löschen?' },
  resetWarning: {
    en: 'Every duck made, all money, every pattern found and everything bought will be gone. This cannot be undone.',
    de: 'Alle hergestellten Enten, das ganze Geld, alle gefundenen Muster und alles Gekaufte sind dann weg. Das lässt sich nicht rückgängig machen.',
  },
  cancel: { en: 'Cancel', de: 'Abbrechen' },
  resetConfirm: { en: 'Erase everything', de: 'Alles löschen' },
};
