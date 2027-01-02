// The sectors the world is divided into, along coasts and borders. Each has a map of its own in hexagons.
// Once the first is the factory's as a whole, the player is free to choose which to go on with (see js/game/reach.js).

import { africa } from './lands/africa.js';
import { antarctica } from './lands/antarctica.js';
import { asia } from './lands/asia.js';
import { australia } from './lands/australia.js';
import { europe } from './lands/europe.js';
import { northAmerica } from './lands/north-america.js';
import { russia } from './lands/russia.js';
import { southAmerica } from './lands/south-america.js';
import { CONCRETE, ELECTRONICS, STEEL } from './materials.js';

/**
 * @typedef {object} Sector
 * @property {string} id
 * @property {import('../lang.js').Localized} name
 * @property {Record<string, import('../lang.js').Localized>} [brings]  what is to be had there and nowhere else, and what that is good for, by the id of the yield (see yields.js)
 * @property {boolean} [isByLand]  whether its power gets to the factory without crossing the sea
 * @property {number} column  where its button stands among those side by side under the map of the world, counted from the west
 * @property {import('./fields.js').Land} land
 */

/** The sector the AI begins in, and where its factory stands. */
export const FIRST = 'north-america';

/** As they lie on the map of the world: row by row from the north, and each row from the west. @type {Sector[]} */
export const sectors = [
  { id: FIRST, name: { en: 'North America', de: 'Nordamerika' }, column: 1, land: northAmerica },
  {
    id: 'europe', name: { en: 'Europe', de: 'Europa' }, column: 2, land: europe,
    brings: { 'special-machines': { en: 'Special machines: far more electronics from the same supplies.', de: 'Spezialmaschinen: viel mehr Elektronik aus denselben Rohstoffen.' } },
  },
  {
    id: 'russia', name: { en: 'Russia', de: 'Russland' }, column: 3, land: russia,
    brings: { diamonds: { en: 'Diamonds: with them all mines bring up much more.', de: 'Diamanten: Damit fördern alle Minen deutlich mehr.' } },
  },
  {
    id: 'south-america', name: { en: 'South America', de: 'Südamerika' }, isByLand: true, column: 1, land: southAmerica,
    brings: { lithium: { en: 'Lithium: nuclear fusion is found out about with it, and runs on it.', de: 'Lithium: Damit wird die Kernfusion erforscht, und damit läuft sie.' } },
  },
  {
    id: 'africa', name: { en: 'Africa', de: 'Afrika' }, column: 2, land: africa,
    brings: { cobalt: { en: 'Cobalt: with batteries, sun and wind give far more power.', de: 'Kobalt: Mit Akkus bringen Sonne und Wind viel mehr Strom.' } },
  },
  {
    id: 'asia', name: { en: 'Asia', de: 'Asien' }, column: 3, land: asia,
    brings: {
      shipwrecks: { en: 'Shipwrecks: ships, cars and houses from all fields become steel and concrete, without a mine or a steelworks.', de: 'Schiffswracks: Schiffe, Autos und Häuser von allen Feldern werden zu Stahl und Beton, ohne Mine und Stahlwerk.' },
    },
  },
  {
    id: 'antarctica', name: { en: 'Antarctica', de: 'Antarktis' }, column: 2, land: antarctica,
    brings: { cold: { en: 'Cold: data centres on the ice have many times the computing power.', de: 'Kälte: Rechenzentren im Eis leisten ein Vielfaches.' } },
  },
  {
    id: 'australia', name: { en: 'Australia', de: 'Australien' }, column: 3, land: australia,
    brings: { titanium: { en: 'Titanium: with cargo planes made of it, every field makes all machines faster.', de: 'Titan: Mit Frachtflugzeugen daraus macht jedes Feld alle Maschinen schneller.' } },
  },
];
for (const { id, brings } of sectors) if (id !== FIRST && !brings) throw new Error(`Nobody could tell what sector "${id}" is good for.`);

/** From how many fields on all land gets dearer more slowly. */
const many = 60;

/**
 * What land costs. Every field the AI has makes the next one dearer, wherever that lies. The way into a sector
 * is an investment to save up for, and the same for all of them, so that where to go next is a free choice. The first
 * fields are cheap beside it, for the land to get going, and catch up with it until there are many. From then on it is the
 * way in that gets dearer faster, so that it stays an investment.
 */
export const landPrice = {
  /** What the first field costs of steel, and as much again of concrete, where hardly anybody lives. */
  first: 40,
  /** How much more the next one costs for each that was taken over. @type {import('../game/dearer.js').Dearer} */
  dearer: { growth: 1.084, until: many, after: 1.037 },
  /** The first field of a sector: what it would cost if it were the first of all, materials by id, and how much more for each that was taken over. */
  entry: {
    /** @type {Record<string, number>} */
    cost: { [STEEL]: 350, [CONCRETE]: 350, [ELECTRONICS]: 35 },
    /** @type {import('../game/dearer.js').Dearer} */
    dearer: { growth: 1.08, until: many, after: 1.04 },
  },
};

/** @param {string} id */
export function sectorById(id) {
  const sector = sectors.find(s => s.id === id);
  if (!sector) throw new Error(`Unknown sector "${id}".`);
  return sector;
}

/** The land of a sector. @param {string} id */
export const landOf = id => sectorById(id).land;
